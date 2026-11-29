import type { GeneratorOptions, GenerationResult, LayerPlan, LayerSnapshot } from './domain/types';
import { buildVoxelPlans, countPlanVoxels } from './geometry/voxelPlanner';
import { buildMeshPlans, countPlanQuads } from './geometry/meshPlanner';
import { buildTextureMap, collectLayerSnapshots } from './blockbench/compatibility';
import { applyPlans } from './blockbench/modelWriter';
import type { WriterHost } from './blockbench/modelWriter';
import { blockbenchHost } from './blockbench/blockbenchHost';

export interface ScanOutcome {
  snapshots: LayerSnapshot[];
  plans: LayerPlan[];
  warnings: string[];
  /** 体素模式的方块数；网格模式下为可见像素数 / Cube count in voxel mode; visible texel count in mesh mode. */
  voxelCount: number;
  /** 网格模式：合并后的四边形总数 / Mesh mode: total merged quad count. */
  quadCount: number;
}

/** 纯预检：解码纹理并按给定快照规划几何，不触碰模型 / Pure preflight: decode textures and plan geometry from the given snapshots. No mutation. */
export function planFromSnapshots(snapshots: readonly LayerSnapshot[], options: GeneratorOptions): ScanOutcome {
  const { textures, warnings: textureWarnings } = buildTextureMap(snapshots);
  const meshMode = options.outputGeometry === 'mesh';
  const built = (meshMode ? buildMeshPlans : buildVoxelPlans)([...snapshots], textures, options);
  const warnings = [...textureWarnings, ...built.warnings];
  return {
    snapshots: [...snapshots],
    plans: built.plans,
    warnings,
    voxelCount: meshMode
      ? built.plans.reduce((sum, plan) => sum + plan.visiblePixelCount, 0)
      : countPlanVoxels(built.plans),
    quadCount: countPlanQuads(built.plans),
  };
}

/** 纯预检：快照层立方体、解码纹理、规划几何，不触碰模型 / Pure preflight: snapshot layers, decode textures, plan geometry. No mutation. */
export function scanAndPlan(options: GeneratorOptions): ScanOutcome {
  return planFromSnapshots(collectLayerSnapshots(options), options);
}

function resolveCubeByKey(key: string): Cube | undefined {
  return Cube.all.find(cube => cube.uuid === key);
}

/** 在当前活动项目上应用计划 / Applies the plans against the active project. */
export async function applyOutcome(
  outcome: ScanOutcome,
  options: GeneratorOptions,
  host: WriterHost = blockbenchHost,
  resolveSource: (key: string) => unknown | undefined = resolveCubeByKey,
): Promise<GenerationResult> {
  const started = performance.now();
  const summary = await applyPlans(
    outcome.plans,
    {
      maxVoxels: options.maxVoxels,
      batchSize: options.batchSize,
      preserveOriginal: options.preserveOriginal,
    },
    host,
    resolveSource,
  );
  return {
    createdCubes: summary.createdCubes,
    createdMeshes: summary.createdMeshes,
    createdGroups: summary.createdGroups,
    durationMs: performance.now() - started,
  };
}
