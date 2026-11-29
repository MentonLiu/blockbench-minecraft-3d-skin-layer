/**
 * 网格模式的格式门控（纯函数，便于测试）。
 * Format gate for mesh mode (pure, testable).
 *
 * 网格模式只在支持网格元素的模型格式下可用。Blockbench 的内置 Java 版
 * （java_block / modded_entity / optifine_entity / optifine_part）与基岩版
 * （bedrock / bedrock_old）格式都没有开启 `meshes` 开关——这些格式的导出
 * 目标（Minecraft 渲染管线）也只支持方块，因此网格模式对它们一律停用。
 * 内置皮肤格式同样没有该开关（网格元素在编辑器里不可编辑、转换格式时会被
 * 移除），一并停用。
 * Mesh mode is only offered in formats whose `meshes` flag is on. Blockbench's
 * built-in Java Edition (java_block / modded_entity / optifine_entity /
 * optifine_part) and Bedrock Edition (bedrock / bedrock_old) formats all ship
 * with `meshes` off - their export targets (the Minecraft rendering pipeline)
 * only support cuboids, so mesh mode is disabled for them. The built-in skin
 * format also lacks the flag (mesh elements would be uneditable there and get
 * dropped on format conversion), so it is disabled too.
 */

export interface MeshModeGate {
  available: boolean;
  /** 停用原因；仅 available=false 时有意义 / Why it is disabled; only set when unavailable. */
  reason?: 'format-no-mesh';
}

/**
 * 依据格式是否带 `meshes` 开关判定网格模式可用性。
 * Decides mesh mode availability from the format's `meshes` flag.
 */
export function meshModeGate(formatSupportsMeshes: boolean | undefined): MeshModeGate {
  return formatSupportsMeshes === true ? { available: true } : { available: false, reason: 'format-no-mesh' };
}

/**
 * 供测试/文档说明的 Java 版与基岩版格式 id 列表；运行时判定统一走
 * `meshModeGate`（以 `meshes` 开关为准，未来新格式自动跟随）。
 * Reference list of Java/Bedrock format ids for tests and docs; the runtime
 * check always goes through `meshModeGate` (driven by the `meshes` flag, so
 * future formats are picked up automatically).
 */
export const JAVA_AND_BEDROCK_FORMAT_IDS: readonly string[] = [
  'java_block',
  'modded_entity',
  'optifine_entity',
  'optifine_part',
  'bedrock',
  'bedrock_old',
];
