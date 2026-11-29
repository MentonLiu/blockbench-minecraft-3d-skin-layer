import { describe, expect, it } from 'vitest';
import { JAVA_AND_BEDROCK_FORMAT_IDS, meshModeGate } from '../../src/domain/formatGates';

describe('meshModeGate', () => {
  it('enables mesh mode when the format supports mesh elements', () => {
    expect(meshModeGate(true)).toEqual({ available: true });
    expect(meshModeGate(undefined)).toEqual({ available: false, reason: 'format-no-mesh' });
    expect(meshModeGate(false)).toEqual({ available: false, reason: 'format-no-mesh' });
  });

  it('keeps Java Edition and Bedrock Edition formats on the reference list', () => {
    // 这些格式的导出目标（Minecraft 渲染管线）只支持方块，网格模式必须停用；
    // 运行时统一按 meshes 开关判定，此清单用于回归保护
    // their export target (the Minecraft rendering pipeline) only supports
    // cuboids; the runtime decides via the meshes flag, this list guards it
    for (const id of JAVA_AND_BEDROCK_FORMAT_IDS) {
      expect(id, id).toMatch(/java|bedrock|optifine|modded/i);
    }
  });
});
