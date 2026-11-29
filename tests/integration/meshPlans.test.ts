import { describe, expect, it } from 'vitest';
import { DEFAULT_OPTIONS } from '../../src/domain/constants';
import { buildMeshPlans, countPlanQuads } from '../../src/geometry/meshPlanner';
import { applyPlans } from '../../src/blockbench/modelWriter';
import {
  applyRegenerations,
  planRegenerations,
} from '../../src/blockbench/modelRegenerator';
import type { GeneratedLayerMetadata, LayerPlan, LayerSnapshot } from '../../src/domain/types';
import { GENERATED_SOURCE_PROPERTY } from '../../src/domain/constants';
import { loadFixtureModel } from '../helpers/referenceModel';
import { MockRuntime } from '../helpers/mockRuntime';
import { addSourceCube } from '../helpers/mockRuntime';
import { vi } from 'vitest';
import { afterEach } from 'vitest';

// 黄金数字来自 skins_model_root.bbmodel 的网格模式规划（alpha 阈值 0）。
// 合并把 618 个可见像素压缩为 636 个四边形；体素模式同数据是
// 618 方块 × 6 面 = 3708 个渲染面。
// Golden numbers from the mesh-mode plan of skins_model_root.bbmodel
// (alpha threshold 0). Merging compresses 618 visible texels into 636
// quads; voxel mode renders 618 cubes x 6 faces = 3708 faces for the same data.
const EXPECTED_QUADS_PER_LAYER: Record<string, number> = {
  'Hat Layer': 194,
  'Body Layer': 182,
  'Right Arm Layer': 94,
  'Left Arm Layer': 94,
  'Right Leg Layer': 36,
  'Left Leg Layer': 36,
};
const EXPECTED_QUAD_TOTAL = 636;
const JOINT_QUAD_TOTAL = 726;

afterEach(() => {
  vi.unstubAllGlobals();
});

function meshOptions() {
  return { ...DEFAULT_OPTIONS, outputGeometry: 'mesh' as const };
}

describe('mesh plans on the golden fixture (skins_model_root.bbmodel)', () => {
  const model = loadFixtureModel('skins_model_root.bbmodel');
  const { plans, warnings } = buildMeshPlans(model.snapshots, model.textures, meshOptions());

  it('plans every layer without warnings', () => {
    expect(warnings).toEqual([]);
    expect(plans).toHaveLength(6);
    for (const plan of plans) {
      expect(plan.voxels).toEqual([]);
      expect(plan.mesh).toBeDefined();
    }
  });

  it('matches the expected merged quad count per layer', () => {
    for (const plan of plans) {
      expect(plan.mesh?.quads.length, `${plan.sourceName} quads`).toBe(
        EXPECTED_QUADS_PER_LAYER[plan.sourceName],
      );
    }
    expect(countPlanQuads(plans)).toBe(EXPECTED_QUAD_TOTAL);
    // 可见像素统计与体素模式的黄金数字一致 / texel stats match the voxel golden numbers
    expect(plans.reduce((sum, plan) => sum + plan.visiblePixelCount, 0)).toBe(618);
  });

  it('compresses the joint fixture into 726 quads', () => {
    const joint = loadFixtureModel('skins_model_root_joint.bbmodel');
    const jointPlans = buildMeshPlans(joint.snapshots, joint.textures, meshOptions());
    expect(jointPlans.warnings).toEqual([]);
    expect(countPlanQuads(jointPlans.plans)).toBe(JOINT_QUAD_TOTAL);
  });
});

describe('applyPlans in mesh mode', () => {
  it('writes one mesh child per layer group inside a single undo transaction', async () => {
    const model = loadFixtureModel('skins_model_root.bbmodel');
    const built = buildMeshPlans(model.snapshots, model.textures, meshOptions());
    const runtime = new MockRuntime();
    for (const snapshot of built.plans.map(plan => plan.source)) {
      addSourceCube(runtime, { uuid: snapshot.key, name: snapshot.name, from: snapshot.from, to: snapshot.to });
    }
    const resolveSource = (key: string) =>
      runtime.registry.get(key);

    const summary = await applyPlans(
      built.plans as LayerPlan[],
      { maxVoxels: 10_000, batchSize: 200, preserveOriginal: false },
      runtime,
      resolveSource,
    );

    expect(summary.createdMeshes).toBe(6);
    expect(summary.createdCubes).toBe(0);
    expect(summary.createdGroups).toBe(6);
    expect(runtime.meshes()).toHaveLength(6);
    expect(runtime.cubes()).toHaveLength(0);
    for (const mesh of runtime.meshes()) {
      expect(mesh.name).toBe('px_mesh');
      expect(mesh.parent?.restoreData).toBeDefined();
    }
    // 撤销事务完成，源层立方体被移除 / undo committed, source cubes removed
    expect(runtime.finishCount).toBe(1);
    expect(runtime.find('Hat Layer')?.children).toHaveLength(1);
  });
});

function makeSnapshot(key: string, name: string): LayerSnapshot {
  return {
    key,
    name,
    from: [-4, 24, -4],
    to: [4, 32, 4],
    inflate: 0.5,
    stretch: [1, 1, 1],
    origin: [0, 0, 0],
    rotation: [0, 0, 0],
    visibility: false,
    faces: [
      { direction: 'north', enabled: true, textureKey: 'tex', uv: [8, 8, 16, 16], rotation: 0 },
    ],
  };
}

function stubTexture(): void {
  const data = new Uint8ClampedArray(64 * 64 * 4);
  for (let i = 3; i < data.length; i += 4) {
    data[i] = 255;
  }
  vi.stubGlobal('Texture', {
    all: [
      {
        uuid: 'tex',
        name: 'tex',
        width: 64,
        height: 64,
        canvas: {},
        ctx: { getImageData: vi.fn(() => ({ data })) },
      },
    ],
  });
}

describe('mesh regeneration', () => {
  it('replaces voxel children with one merged mesh per group', async () => {
    stubTexture();
    const runtime = new MockRuntime();
    const snapshot = makeSnapshot('cube-a', 'Hat Layer');
    const group = runtime.createGroup({ name: snapshot.name, origin: [3, 2, 1], visibility: true });
    runtime.initElement(group);
    const metadata: GeneratedLayerMetadata = { schema: 1, source: snapshot };
    (group as unknown as Record<string, unknown>)[GENERATED_SOURCE_PROPERTY] = metadata;
    const oldChild = runtime.createCube({
      name: 'px_north_0_0',
      from: [0, 0, 0],
      to: [1, 1, 1],
      origin: [0, 0, 0],
      rotation: [0, 0, 0],
      textureKey: 'tex',
      pixelUV: [8, 8, 9, 9],
      face: 'north',
    });
    runtime.initElement(oldChild);
    runtime.adopt(oldChild, group);

    const sources = [{ group, snapshot }];
    const outcome = planRegenerations(sources, meshOptions());
    // 单面 8×8 全可见 → 一个外表面 + 一个内表面 + 四条侧壁
    // one 8x8 fully visible face -> outer + inner + four walls
    expect(outcome.quadCount).toBe(6);
    expect(outcome.voxelCount).toBe(64);

    const summary = await applyRegenerations(
      sources,
      outcome.plans,
      { maxVoxels: 10_000, batchSize: 200 },
      runtime,
    );
    expect(summary).toEqual({
      replacedGroups: 1,
      removedCubes: 1,
      createdCubes: 0,
      createdMeshes: 1,
    });
    expect(runtime.meshes()).toHaveLength(1);
    expect(runtime.cubes()).toHaveLength(0);
    expect(group.children).toHaveLength(1);
    expect((group.children[0] as { name: string }).name).toBe('px_mesh');
  });
});
