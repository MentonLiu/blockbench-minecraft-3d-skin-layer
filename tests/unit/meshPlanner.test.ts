import { describe, expect, it } from 'vitest';
import { VOXEL_STANDOFF } from '../../src/domain/constants';
import type { FaceDirection, FaceSnapshot, LayerSnapshot, PixelSource, UVRect, Vec3 } from '../../src/domain/types';
import { voxelBounds, adjustedBox } from '../../src/geometry/faceMapper';
import {
  buildMeshPlans,
  countPlanQuads,
  cornerUV,
  greedyRects,
  slabPlanes,
} from '../../src/geometry/meshPlanner';
import { DEFAULT_OPTIONS, FACE_DIRECTIONS } from '../../src/domain/constants';
import type { GeneratorOptions } from '../../src/domain/types';

const CUBE_FROM: Vec3 = [0, 0, 0];
const CUBE_TO: Vec3 = [8, 8, 8];
const INFLATE = 0.5;

function solidTexture(width = 8, height = 8, alpha = 255): PixelSource {
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let i = 3; i < rgba.length; i += 4) {
    rgba[i] = alpha;
  }
  return { width, height, uvWidth: width, uvHeight: height, rgba };
}

function pixelTexture(width: number, height: number, opaque: (x: number, y: number) => boolean): PixelSource {
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      rgba[(y * width + x) * 4 + 3] = opaque(x, y) ? 255 : 0;
    }
  }
  return { width, height, uvWidth: width, uvHeight: height, rgba };
}

function face(direction: FaceDirection, uv: UVRect, rotation: 0 | 90 | 180 | 270 = 0): FaceSnapshot {
  return { direction, enabled: true, textureKey: 'tex', uv, rotation };
}

function layer(directions: FaceDirection[], uv: UVRect, inflate = INFLATE, rotation: 0 | 90 | 180 | 270 = 0): LayerSnapshot {
  return {
    key: 'layer',
    name: 'Test Layer',
    from: [...CUBE_FROM] as Vec3,
    to: [...CUBE_TO] as Vec3,
    inflate,
    stretch: [1, 1, 1],
    origin: [0, 0, 0],
    rotation: [0, 0, 0],
    visibility: false,
    faces: directions.map(direction => face(direction, uv, rotation)),
  };
}

function meshOptions(extra: Partial<GeneratorOptions> = {}): GeneratorOptions {
  return { ...DEFAULT_OPTIONS, outputGeometry: 'mesh', ...extra };
}

const MESH_OPTIONS = meshOptions();

describe('greedyRects', () => {
  it('merges a fully solid grid into one rectangle', () => {
    expect(greedyRects(3, 3, () => true)).toEqual([{ c0: 0, c1: 3, r0: 0, r1: 3 }]);
  });

  it('merges a single row into one rectangle', () => {
    expect(greedyRects(5, 1, col => col < 5)).toEqual([{ c0: 0, c1: 5, r0: 0, r1: 1 }]);
  });

  it('splits an L-shaped region into two rectangles', () => {
    const solid = (col: number, row: number) => (col === 0 && row === 1) || row === 0;
    expect(greedyRects(2, 2, solid)).toEqual([
      { c0: 0, c1: 2, r0: 0, r1: 1 },
      { c0: 0, c1: 1, r0: 1, r1: 2 },
    ]);
  });

  it('keeps isolated cells separate on a checkerboard', () => {
    const solid = (col: number, row: number) => col === row;
    expect(greedyRects(2, 2, solid)).toEqual([
      { c0: 0, c1: 1, r0: 0, r1: 1 },
      { c0: 1, c1: 2, r0: 1, r1: 2 },
    ]);
  });
});

describe('slabPlanes', () => {
  it('produces the same planes as voxelBounds for every direction', () => {
    for (const direction of FACE_DIRECTIONS) {
      const inflated = adjustedBox(CUBE_FROM, CUBE_TO, INFLATE, [1, 1, 1]);
      const epsilon = 0.0015 * FACE_DIRECTIONS.indexOf(direction);
      const faceBox = {
        from: inflated.from.map(v => v + epsilon) as Vec3,
        to: inflated.to.map(v => v + epsilon) as Vec3,
      };
      const depth = INFLATE + epsilon;
      const slab = voxelBounds(direction, faceBox, CUBE_FROM, CUBE_TO, 0, 1, 0, 1, VOXEL_STANDOFF, depth);
      const planes = slabPlanes(direction, CUBE_FROM, CUBE_TO, VOXEL_STANDOFF, depth);
      if (planes.sign === 1) {
        expect(slab.from[planes.axis], `${direction} inner`).toBeCloseTo(planes.inner, 9);
        expect(slab.to[planes.axis], `${direction} outer`).toBeCloseTo(planes.outer, 9);
      } else {
        expect(slab.from[planes.axis], `${direction} outer`).toBeCloseTo(planes.outer, 9);
        expect(slab.to[planes.axis], `${direction} inner`).toBeCloseTo(planes.inner, 9);
      }
    }
  });
});

describe('cornerUV', () => {
  it('maps rect corners through the identity for rotation 0', () => {
    const faceSnapshot = face('north', [2, 3, 6, 7], 0);
    expect(cornerUV(faceSnapshot, faceSnapshot.uv, 0, 0)).toEqual([2, 3]);
    expect(cornerUV(faceSnapshot, faceSnapshot.uv, 1, 0)).toEqual([6, 3]);
    expect(cornerUV(faceSnapshot, faceSnapshot.uv, 1, 1)).toEqual([6, 7]);
    expect(cornerUV(faceSnapshot, faceSnapshot.uv, 0, 1)).toEqual([2, 7]);
  });

  it('swaps the axes for rotation 90 like sampleCell', () => {
    const faceSnapshot = face('north', [0, 0, 2, 2], 90);
    expect(cornerUV(faceSnapshot, faceSnapshot.uv, 0, 0)).toEqual([0, 2]);
    expect(cornerUV(faceSnapshot, faceSnapshot.uv, 1, 0)).toEqual([0, 0]);
    expect(cornerUV(faceSnapshot, faceSnapshot.uv, 1, 1)).toEqual([2, 0]);
    expect(cornerUV(faceSnapshot, faceSnapshot.uv, 0, 1)).toEqual([2, 2]);
  });

  it('keeps reversed UV rects mirrored', () => {
    const faceSnapshot = face('north', [6, 3, 2, 3 + 4], 0);
    expect(cornerUV(faceSnapshot, faceSnapshot.uv, 0, 0)).toEqual([6, 3]);
    expect(cornerUV(faceSnapshot, faceSnapshot.uv, 1, 0)).toEqual([2, 3]);
  });
});

describe('buildMeshPlans', () => {
  it('reduces a fully solid face to the six-quad slab shell', () => {
    const textures = new Map([['tex', solidTexture(8, 8)]]);
    const { plans, warnings } = buildMeshPlans(
      [layer(['north'], [0, 0, 8, 8])],
      textures,
      MESH_OPTIONS,
    );
    expect(warnings).toEqual([]);
    expect(plans).toHaveLength(1);
    expect(plans[0].mesh?.quads).toHaveLength(6);
    expect(plans[0].visiblePixelCount).toBe(64);
    expect(plans[0].voxels).toEqual([]);
  });

  it('reduces every solid direction of one layer to 36 quads', () => {
    const textures = new Map([['tex', solidTexture(8, 8)]]);
    const { plans } = buildMeshPlans(
      [layer([...FACE_DIRECTIONS], [0, 0, 8, 8])],
      textures,
      MESH_OPTIONS,
    );
    expect(plans[0].mesh?.quads).toHaveLength(36);
    expect(plans[0].visiblePixelCount).toBe(64 * 6);
    expect(countPlanQuads(plans)).toBe(36);
  });

  it('keeps one six-quad shell per isolated texel', () => {
    const textures = new Map([
      ['tex', pixelTexture(8, 8, (x, y) => (x === 0 && y === 0) || (x === 1 && y === 1))],
    ]);
    const { plans } = buildMeshPlans([layer(['north'], [0, 0, 8, 8])], textures, MESH_OPTIONS);
    // 2 个独立像素：各自的外/内面与四条侧壁 = 2 * 6
    // 2 isolated texels: outer + inner + four walls each = 2 * 6
    expect(plans[0].mesh?.quads).toHaveLength(12);
    expect(plans[0].visiblePixelCount).toBe(2);
  });

  it('places the outer surface on the slab outer plane with outward winding', () => {
    const textures = new Map([['tex', solidTexture(8, 8)]]);
    const { plans } = buildMeshPlans([layer(['north'], [0, 0, 8, 8])], textures, MESH_OPTIONS);
    const quads = plans[0].mesh!.quads;
    const planes = slabPlanes('north', CUBE_FROM, CUBE_TO, VOXEL_STANDOFF, INFLATE);

    const outerQuad = quads.find(quad => quad.corners.every(c => Math.abs(c[2] - planes.outer) < 1e-9));
    const innerQuad = quads.find(quad => quad.corners.every(c => Math.abs(c[2] - planes.inner) < 1e-9));
    expect(outerQuad).toBeDefined();
    expect(innerQuad).toBeDefined();

    const ringNormal = (quad: (typeof quads)[number]): Vec3 => {
      const [p0, p1, p3] = [quad.corners[0], quad.corners[1], quad.corners[3]];
      const a: Vec3 = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
      const b: Vec3 = [p3[0] - p0[0], p3[1] - p0[1], p3[2] - p0[2]];
      return [
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0],
      ];
    };
    // north 外表面朝 -z，内表面朝 +z
    // north outer surface faces -z, inner surface faces +z
    expect(ringNormal(outerQuad!)[2]).toBeLessThan(0);
    expect(ringNormal(innerQuad!)[2]).toBeGreaterThan(0);
    // 其余四条侧壁都横跨内/外平面
    // the remaining four walls all span between the inner and outer planes
    for (const wall of quads) {
      if (wall === outerQuad || wall === innerQuad) continue;
      const zs = wall.corners.map(c => c[2]);
      expect(Math.min(...zs)).toBeCloseTo(planes.outer, 6);
      expect(Math.max(...zs)).toBeCloseTo(planes.inner, 6);
    }
  });

  it('keeps vertex UVs pixel-aligned for a two-texel face', () => {
    const textures = new Map([['tex', solidTexture(8, 8)]]);
    const { plans } = buildMeshPlans([layer(['north'], [3, 2, 5, 4])], textures, MESH_OPTIONS);
    const outer = plans[0].mesh!.quads.find(quad => quad.corners.every(c => Math.abs(c[2] - (CUBE_FROM[2] - VOXEL_STANDOFF - INFLATE)) < 1e-9));
    expect(outer).toBeDefined();
    // 完整矩形按绕向翻转后：UV 仿射映射，角点落在像素边界，
    // 每一点采样覆盖它的像素（与逐像素方块的渲染一致）
    // after winding, the affine UV corners sit on texel borders so every point
    // samples its covering texel (matching the per-pixel cube rendering)
    expect(outer!.corners).toEqual([
      [8.5, 8.5, CUBE_FROM[2] - VOXEL_STANDOFF - INFLATE],
      [8.5, -0.5, CUBE_FROM[2] - VOXEL_STANDOFF - INFLATE],
      [-0.5, -0.5, CUBE_FROM[2] - VOXEL_STANDOFF - INFLATE],
      [-0.5, 8.5, CUBE_FROM[2] - VOXEL_STANDOFF - INFLATE],
    ]);
    expect(outer!.uv).toEqual([[3, 2], [3, 4], [5, 4], [5, 2]]);
  });

  it('emits only the outer surface for zero-depth slabs', () => {
    const textures = new Map([['tex', solidTexture(8, 8)]]);
    const { plans } = buildMeshPlans([layer(['north'], [0, 0, 8, 8], 0)], textures, MESH_OPTIONS);
    expect(plans[0].mesh?.quads).toHaveLength(1);
  });

  it('skips layers without visible texels unless replaceEmptyLayer is set', () => {
    const textures = new Map([['tex', solidTexture(8, 8, 0)]]);
    const skipped = buildMeshPlans([layer(['north'], [0, 0, 8, 8])], textures, MESH_OPTIONS);
    expect(skipped.plans).toEqual([]);
    const kept = buildMeshPlans([layer(['north'], [0, 0, 8, 8])], textures, {
      ...MESH_OPTIONS,
      replaceEmptyLayer: true,
    });
    expect(kept.plans).toHaveLength(1);
    expect(kept.plans[0].mesh?.quads).toHaveLength(0);
  });
});
