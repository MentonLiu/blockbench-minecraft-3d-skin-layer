import { FACE_DIRECTIONS, VOXEL_STANDOFF } from '../domain/constants';
import type {
  FaceDirection,
  FaceSnapshot,
  GeneratorOptions,
  LayerPlan,
  LayerSnapshot,
  MeshQuadSpec,
  PixelSource,
  UVRect,
  Vec2,
  Vec3,
} from '../domain/types';
import { adjustedBox, facePoint } from './faceMapper';
import type { Box } from './faceMapper';
import { enumerateVisibleTexels } from '../texture/pixelReader';
import { directionEpsilon } from './voxelPlanner';
import type { PlannerResult } from './voxelPlanner';

/**
 * 网格模式规划器：把每个皮肤层的可见像素薄壳合并为单个网格（MeshPlan）。
 * Mesh-mode planner: merges each layer's visible texel shell into a single
 * mesh plan.
 *
 * 体素方块全部轴对齐且贴在整数像素网格上，因此"布尔并集"严格等价于：
 * 剔除相邻体素之间的内部面，再把共面相邻像素合并为大四边形（贪心矩形
 * 分解）。每个面方向输出三类四边形：
 * - 外表面：合并矩形落在薄片外平面上，法线朝外；
 * - 内表面：同一批矩形落在锚定平面上，法线朝内（与体素模式的底面一致，
 *   保证从模型内侧看形状不变）；
 * - 侧壁：可见区域边界的 1 像素宽墙面，沿边界方向合并。
 * UV 采用与 CubeFace.UVToLocal / sampleCell 相同的仿射映射逐顶点求解，
 * 面旋转 0/90/180/270 与反向 UV 矩形都保持像素对齐；外/内面每一点映射到
 * 覆盖它的像素，侧壁展开到相邻实心像素的整列 UV。
 *
 * The voxels are axis-aligned on an integer texel grid, so the boolean union
 * is exactly: cull interior faces between adjacent voxels, then merge coplanar
 * adjacent texels into larger quads (greedy rectangle decomposition). Each
 * face direction contributes three kinds of quads: outer surface rects on the
 * slab's outer plane (normal outward), the same rects on the anchor plane with
 * the normal flipped (matching the voxel bottom faces), and one-texel-wide
 * walls along the region boundary. Vertex UVs use the same affine mapping as
 * `CubeFace.UVToLocal` / `sampleCell` (with face rotation and reversed UV
 * rects preserved), so every surface point samples exactly the texel that
 * covers it and walls expand to the full texel column of the adjacent cell.
 */

/** 薄片厚度平面的几何 / Geometry of the slab depth planes. */
interface SlabPlanes {
  /** 厚度方向的轴 / Axis of the slab thickness. */
  axis: 0 | 1 | 2;
  /** 外表面的朝向符号 / Outward sign of the outer surface. */
  sign: 1 | -1;
  /** 内平面（贴近基础方块）坐标 / Coordinate of the inner (anchor) plane. */
  inner: number;
  /** 外平面坐标 / Coordinate of the outer plane. */
  outer: number;
}

/** 与 voxelBounds 的平面完全一致 / Identical planes to `voxelBounds`. */
export function slabPlanes(
  direction: FaceDirection,
  rawFrom: Vec3,
  rawTo: Vec3,
  standoff: number,
  depth: number,
): SlabPlanes {
  switch (direction) {
    case 'north':
      return { axis: 2, sign: -1, inner: rawFrom[2] - standoff, outer: rawFrom[2] - standoff - depth };
    case 'south':
      return { axis: 2, sign: 1, inner: rawTo[2] + standoff, outer: rawTo[2] + standoff + depth };
    case 'east':
      return { axis: 0, sign: 1, inner: rawTo[0] + standoff, outer: rawTo[0] + standoff + depth };
    case 'west':
      return { axis: 0, sign: -1, inner: rawFrom[0] - standoff, outer: rawFrom[0] - standoff - depth };
    case 'up':
      return { axis: 1, sign: 1, inner: rawTo[1] + standoff, outer: rawTo[1] + standoff + depth };
    case 'down':
      return { axis: 1, sign: -1, inner: rawFrom[1] - standoff, outer: rawFrom[1] - standoff - depth };
  }
}

/**
 * 角点仿射 UV：与 sampleCell 的旋转映射一致，但作用于矩形的角点分数，
 * 而不是单元格中心。sampleCell 兼容：T((col+0.5)/cols, (row+0.5)/rows)
 * 落在该像素的 UV 矩形内。
 * Affine corner UV: same rotation mapping as `sampleCell`, applied to rect
 * corner fractions instead of cell centers. `sampleCell` consistency: the
 * cell center's T lands inside that pixel's UV rect.
 */
export function cornerUV(face: FaceSnapshot, uv: UVRect, mx: number, my: number): Vec2 {
  let pu: number;
  let pv: number;
  switch (face.rotation) {
    case 90:
      pu = my;
      pv = 1 - mx;
      break;
    case 180:
      pu = 1 - mx;
      pv = 1 - my;
      break;
    case 270:
      pu = 1 - my;
      pv = mx;
      break;
    default:
      pu = mx;
      pv = my;
  }
  return [uv[0] + (uv[2] - uv[0]) * pu, uv[1] + (uv[3] - uv[1]) * pv];
}

interface Rect {
  /** [c0, c1) × [r0, r1)，半开区间 / half-open cell ranges */
  c0: number;
  c1: number;
  r0: number;
  r1: number;
}

/**
 * 贪心矩形分解：从第一个未覆盖的实心单元格向右、向下扩展为最大矩形。
 * 输出恰好平铺整个实心区域（无重叠、无缝隙）。
 * Greedy rectangle decomposition: from the first uncovered solid cell, grow
 * right then down into a maximal rectangle. The output tiles the solid region
 * exactly (no overlap, no gap).
 */
export function greedyRects(
  cols: number,
  rows: number,
  solid: (col: number, row: number) => boolean,
): Rect[] {
  const covered: boolean[][] = Array.from({ length: rows }, () => new Array<boolean>(cols).fill(false));
  const rects: Rect[] = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      if (covered[row][col] || !solid(col, row)) {
        continue;
      }
      let c1 = col + 1;
      while (c1 < cols && !covered[row][c1] && solid(c1, row)) {
        c1++;
      }
      let r1 = row + 1;
      grow: while (r1 < rows) {
        for (let cc = col; cc < c1; cc++) {
          if (covered[r1][cc] || !solid(cc, r1)) {
            break grow;
          }
        }
        r1++;
      }
      for (let rr = row; rr < r1; rr++) {
        for (let cc = col; cc < c1; cc++) {
          covered[rr][cc] = true;
        }
      }
      rects.push({ c0: col, c1, r0: row, r1 });
    }
  }
  return rects;
}

function axesNormal(axis: 0 | 1 | 2, sign: 1 | -1): Vec3 {
  const normal: Vec3 = [0, 0, 0];
  normal[axis] = sign;
  return normal;
}

/** 把点的一个坐标替换为薄片平面坐标 / Replaces one coordinate with a slab plane coordinate. */
function atPlane(point: Vec3, planes: SlabPlanes, coord: number): Vec3 {
  const moved = [...point] as Vec3;
  moved[planes.axis] = coord;
  return moved;
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function subtract(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

/**
 * 按 法线-to-世界 的点积决定四边形绕向：环序 [0,1,2,3] 的法线与目标相反时
 * 反转为 [0,3,2,1]。UV 与角点一起重排，保持逐点配对。
 * Winds the quad ring so its geometric normal matches the desired one: when
 * the ring [0,1,2,3] normal opposes the target the ring is reversed to
 * [0,3,2,1]. UVs reorder with the corners, keeping the per-corner pairing.
 */
function woundQuad(
  corners: [Vec3, Vec3, Vec3, Vec3],
  uvs: [Vec2, Vec2, Vec2, Vec2],
  desiredNormal: Vec3,
): { corners: [Vec3, Vec3, Vec3, Vec3]; uv: [Vec2, Vec2, Vec2, Vec2] } {
  const ringNormal = cross(subtract(corners[1], corners[0]), subtract(corners[3], corners[0]));
  if (dot(ringNormal, desiredNormal) >= 0) {
    return { corners, uv: uvs };
  }
  return {
    corners: [corners[0], corners[3], corners[2], corners[1]],
    uv: [uvs[0], uvs[3], uvs[2], uvs[1]],
  };
}

/** 面内 U/V 轴的世界方向（由 facePoint 差分数值求得）/ World directions of the face's U/V axes. */
function faceAxes(direction: FaceDirection, box: Box): { uDir: Vec3; vDir: Vec3 } {
  const uDir = subtract(facePoint(direction, box, 1, 0), facePoint(direction, box, 0, 0));
  const vDir = subtract(facePoint(direction, box, 0, 1), facePoint(direction, box, 0, 0));
  return { uDir, vDir };
}

interface PlaneContext {
  direction: FaceDirection;
  faceBox: Box;
  planes: SlabPlanes;
  axes: { uDir: Vec3; vDir: Vec3 };
  face: FaceSnapshot;
  textureKey: string;
}

/** 矩形四边形（外/内表面）/ Rect quad (outer or inner surface). */
function rectQuad(
  ctx: PlaneContext,
  rect: Rect,
  cols: number,
  rows: number,
  atOuter: boolean,
): MeshQuadSpec | null {
  // 零厚度薄片（如 inflate=0 的 north 面）只保留外表面，避免共面重叠闪烁
  // zero-thickness slabs (e.g. north with inflate=0) keep only the outer
  // surface to avoid coplanar z-fighting
  if (!atOuter && Math.abs(ctx.planes.outer - ctx.planes.inner) < 1e-9) {
    return null;
  }
  const mx0 = rect.c0 / cols;
  const mx1 = rect.c1 / cols;
  const my0 = rect.r0 / rows;
  const my1 = rect.r1 / rows;
  const coord = atOuter ? ctx.planes.outer : ctx.planes.inner;
  const corners: [Vec3, Vec3, Vec3, Vec3] = [
    atPlane(facePoint(ctx.direction, ctx.faceBox, mx0, my0), ctx.planes, coord),
    atPlane(facePoint(ctx.direction, ctx.faceBox, mx1, my0), ctx.planes, coord),
    atPlane(facePoint(ctx.direction, ctx.faceBox, mx1, my1), ctx.planes, coord),
    atPlane(facePoint(ctx.direction, ctx.faceBox, mx0, my1), ctx.planes, coord),
  ];
  const uvs: [Vec2, Vec2, Vec2, Vec2] = [
    cornerUV(ctx.face, ctx.face.uv, mx0, my0),
    cornerUV(ctx.face, ctx.face.uv, mx1, my0),
    cornerUV(ctx.face, ctx.face.uv, mx1, my1),
    cornerUV(ctx.face, ctx.face.uv, mx0, my1),
  ];
  const outward = axesNormal(ctx.planes.axis, ctx.planes.sign);
  const desired = atOuter ? outward : axesNormal(ctx.planes.axis, (ctx.planes.sign === 1 ? -1 : 1) as 1 | -1);
  const wound = woundQuad(corners, uvs, desired);
  return { corners: wound.corners, uv: wound.uv, textureKey: ctx.textureKey };
}

type WallSide = 'plusU' | 'minusU' | 'plusV' | 'minusV';

/**
 * 侧壁四边形。墙面固定在两像素之间的边界平面上；UV 在边界轴上展开到相邻
 * 实心像素的整格范围，运行轴保持合并范围，保证墙面逐点采样到覆盖它的像素。
 * 环序：inner@run0、inner@run1、outer@run1、outer@run0，其中 inner 一侧的
 * UV 边取实心像素那一侧。
 * Wall quad. The wall sits on the boundary plane between two texels; UV
 * expands to the adjacent solid cell's full range along the boundary axis
 * while the run axis keeps the merged span, so every wall point samples the
 * covering texel. Ring order: inner@run0, inner@run1, outer@run1, outer@run0,
 * with the inner UV edge taken on the solid-cell side.
 */
function wallQuad(
  ctx: PlaneContext,
  side: WallSide,
  col: number,
  row: number,
  runEnd: number, // inclusive along the run axis
  cols: number,
  rows: number,
): MeshQuadSpec {
  const signFlip = (value: Vec3): Vec3 => [-value[0], -value[1], -value[2]] as Vec3;
  const at = (which: 'inner' | 'outer', mx: number, my: number): Vec3 =>
    atPlane(
      facePoint(ctx.direction, ctx.faceBox, mx, my),
      ctx.planes,
      which === 'inner' ? ctx.planes.inner : ctx.planes.outer,
    );

  let corners: [Vec3, Vec3, Vec3, Vec3];
  let uvs: [Vec2, Vec2, Vec2, Vec2];
  let desired: Vec3;
  const uv = (mx: number, my: number): Vec2 => cornerUV(ctx.face, ctx.face.uv, mx, my);

  switch (side) {
    case 'plusU': {
      // 平面 mx=(col+1)/cols，沿行合并；inner UV 边 = 实心像素内侧 (col/cols)
      // plane mx=(col+1)/cols, merged along rows; inner UV edge = solid cell side
      const plane = (col + 1) / cols;
      const my0 = row / rows;
      const my1 = (runEnd + 1) / rows;
      corners = [at('inner', plane, my0), at('inner', plane, my1), at('outer', plane, my1), at('outer', plane, my0)];
      uvs = [uv(col / cols, my0), uv(col / cols, my1), uv(plane, my1), uv(plane, my0)];
      desired = ctx.axes.uDir;
      break;
    }
    case 'minusU': {
      // 平面 mx=col/cols；inner UV 边 = 实心像素内侧 ((col+1)/cols)
      const plane = col / cols;
      const my0 = row / rows;
      const my1 = (runEnd + 1) / rows;
      corners = [at('inner', plane, my0), at('inner', plane, my1), at('outer', plane, my1), at('outer', plane, my0)];
      uvs = [uv((col + 1) / cols, my0), uv((col + 1) / cols, my1), uv(plane, my1), uv(plane, my0)];
      desired = signFlip(ctx.axes.uDir);
      break;
    }
    case 'plusV': {
      // 平面 my=(row+1)/rows，沿列合并；inner UV 边 = 实心像素内侧 (row/rows)
      const plane = (row + 1) / rows;
      const mx0 = col / cols;
      const mx1 = (runEnd + 1) / cols;
      corners = [at('inner', mx0, plane), at('inner', mx1, plane), at('outer', mx1, plane), at('outer', mx0, plane)];
      uvs = [uv(mx0, row / rows), uv(mx1, row / rows), uv(mx1, plane), uv(mx0, plane)];
      desired = ctx.axes.vDir;
      break;
    }
    case 'minusV': {
      // 平面 my=row/rows；inner UV 边 = 实心像素内侧 ((row+1)/rows)
      const plane = row / rows;
      const mx0 = col / cols;
      const mx1 = (runEnd + 1) / cols;
      corners = [at('inner', mx0, plane), at('inner', mx1, plane), at('outer', mx1, plane), at('outer', mx0, plane)];
      uvs = [uv(mx0, (row + 1) / rows), uv(mx1, (row + 1) / rows), uv(mx1, plane), uv(mx0, plane)];
      desired = signFlip(ctx.axes.vDir);
      break;
    }
  }

  const wound = woundQuad(corners, uvs, desired);
  return { corners: wound.corners, uv: wound.uv, textureKey: ctx.textureKey };
}

interface WallRun {
  side: WallSide;
  col: number;
  row: number;
  end: number; // inclusive
}

/**
 * 收集一个方向全部暴露墙面并沿垂直于朝向的轴合并。
 * 收集规则：实心像素的 +U/-U 邻居为空时产生该列的墙，按行合并；
 * +V/-V 同理按列合并。
 * Collects every exposed wall of one direction, merged along the axis
 * perpendicular to the facing. A solid cell with an empty +U/-U neighbour
 * yields a wall of its column, merged along rows; +V/-V merge along columns.
 */
function wallRuns(cols: number, rows: number, solid: (col: number, row: number) => boolean): WallRun[] {
  const runs: WallRun[] = [];
  const at = (col: number, row: number): boolean =>
    col >= 0 && col < cols && row >= 0 && row < rows && solid(col, row);

  for (let col = 0; col < cols; col++) {
    for (const side of ['plusU', 'minusU'] as const) {
      let row = 0;
      while (row < rows) {
        const hasWall = at(col, row) && !at(side === 'plusU' ? col + 1 : col - 1, row);
        if (!hasWall) {
          row++;
          continue;
        }
        let end = row;
        while (end + 1 < rows && at(col, end + 1) && !at(side === 'plusU' ? col + 1 : col - 1, end + 1)) {
          end++;
        }
        runs.push({ side, col, row, end });
        row = end + 1;
      }
    }
  }
  for (let row = 0; row < rows; row++) {
    for (const side of ['plusV', 'minusV'] as const) {
      let col = 0;
      while (col < cols) {
        const hasWall = at(col, row) && !at(col, side === 'plusV' ? row + 1 : row - 1);
        if (!hasWall) {
          col++;
          continue;
        }
        let end = col;
        while (end + 1 < cols && at(end + 1, row) && !at(end + 1, side === 'plusV' ? row + 1 : row - 1)) {
          end++;
        }
        runs.push({ side, col, row, end });
        col = end + 1;
      }
    }
  }
  return runs;
}

function snapshotFace(layer: LayerSnapshot, direction: string): FaceSnapshot | undefined {
  return layer.faces.find(face => face.direction === direction);
}

/** 汇总所有网格计划中的四边形总数 / Total quad count across all mesh plans. */
export function countPlanQuads(plans: readonly LayerPlan[]): number {
  return plans.reduce((sum, plan) => sum + (plan.mesh?.quads.length ?? 0), 0);
}

/**
 * 网格模式的纯规划阶段：与 buildVoxelPlans 相同的扫描与跳过规则，但每个
 * 皮肤层只输出一个 MeshPlan（布尔并集壳）。voxels 保持为空；可见像素数
 * 仍然统计，供预检与结果展示使用。
 * Pure mesh-mode planning pass: same scanning and skip rules as
 * `buildVoxelPlans`, but each layer outputs a single MeshPlan (the boolean
 * union shell). `voxels` stays empty; the visible texel count is still
 * tracked for preflight and reporting.
 */
export function buildMeshPlans(
  layers: readonly LayerSnapshot[],
  textures: ReadonlyMap<string, PixelSource>,
  options: GeneratorOptions,
): PlannerResult {
  const warnings: string[] = [];
  const plans: LayerPlan[] = [];

  layers.forEach(layer => {
    if (layer.to[0] <= layer.from[0] || layer.to[1] <= layer.from[1] || layer.to[2] <= layer.from[2]) {
      warnings.push(`${layer.name}: cube has non-positive size, skipped`);
      return;
    }
    const inflated = adjustedBox(layer.from, layer.to, layer.inflate, layer.stretch);
    const quads: MeshQuadSpec[] = [];
    let visiblePixels = 0;

    for (const direction of FACE_DIRECTIONS) {
      const face = snapshotFace(layer, direction);
      if (!face || !face.enabled) {
        continue;
      }
      const texture = face.textureKey !== null ? textures.get(face.textureKey) : undefined;
      if (!texture) {
        warnings.push(`${layer.name}/${direction}: face has no usable texture, face skipped`);
        continue;
      }

      const epsilon = directionEpsilon(direction);
      const faceBox: Box = {
        from: [inflated.from[0] + epsilon, inflated.from[1] + epsilon, inflated.from[2] + epsilon],
        to: [inflated.to[0] + epsilon, inflated.to[1] + epsilon, inflated.to[2] + epsilon],
      };
      const scan = enumerateVisibleTexels(
        face,
        texture,
        options.alphaThreshold,
        options.includeTransparent,
      );
      warnings.push(...scan.warnings.map(warning => `${layer.name}/${warning}`));
      if (scan.cells.length === 0) {
        continue;
      }
      visiblePixels += scan.cells.length;

      const cols = scan.cells[0].cols;
      const rows = scan.cells[0].rows;
      const mask = new Set<string>();
      for (const cell of scan.cells) {
        mask.add(`${cell.col},${cell.row}`);
      }
      const solid = (col: number, row: number): boolean => mask.has(`${col},${row}`);
      const depth = layer.inflate + epsilon;
      const planes = slabPlanes(direction, layer.from, layer.to, VOXEL_STANDOFF, depth);
      const ctx: PlaneContext = {
        direction,
        faceBox,
        planes,
        axes: faceAxes(direction, faceBox),
        face,
        textureKey: face.textureKey as string,
      };

      for (const rect of greedyRects(cols, rows, solid)) {
        const outer = rectQuad(ctx, rect, cols, rows, true);
        if (outer) {
          quads.push(outer);
        }
        const inner = rectQuad(ctx, rect, cols, rows, false);
        if (inner) {
          quads.push(inner);
        }
      }
      // 零厚度薄片没有侧壁 / zero-thickness slabs have no walls
      if (depth > 1e-9) {
        for (const run of wallRuns(cols, rows, solid)) {
          quads.push(wallQuad(ctx, run.side, run.col, run.row, run.end, cols, rows));
        }
      }
    }

    const isEmpty = quads.length === 0;
    if (isEmpty && !options.replaceEmptyLayer) {
      return;
    }

    plans.push({
      sourceKey: layer.key,
      sourceName: layer.name,
      origin: [...layer.origin],
      voxels: [],
      visiblePixelCount: visiblePixels,
      visibility: layer.visibility,
      source: layer,
      mesh: { quads },
    });
  });

  return { plans, warnings };
}
