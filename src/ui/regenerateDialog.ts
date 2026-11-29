import { PLUGIN_ID } from '../domain/constants';
import { resolveGeneratorOptions } from '../domain/options';
import type { GeneratorOptions } from '../domain/types';
import { currentMeshModeGate } from '../blockbench/compatibility';
import { t } from '../i18n';

export interface RegenerateSummaryInfo {
  groupCount: number;
  voxelCount: number;
  /** 网格模式预览：合并后的四边形总数 / Mesh-mode preview: total merged quad count. */
  quadCount?: number;
}

/**
 * 重新生成预检弹窗：显示将重建的分组与方块数量，并让用户选择是否包含
 * 透明像素（默认跟随当前持久化选项）。网格模式开关与生成对话框一致：
 * 仅在格式门控可用时出现，开启后显示风险提示。
 * Regenerate preflight dialog: shows how many groups and cubes the
 * regeneration will produce and lets the user include transparent pixels
 * (defaulting to the persisted option). The mesh-mode toggle mirrors the
 * generate dialog: only when the format gate allows, with the risk note below.
 */
export function showRegenerateDialog(
  summary: RegenerateSummaryInfo,
  options: GeneratorOptions,
  onConfirm: (options: GeneratorOptions) => void,
  onCancel: () => void,
): void {
  const gate = currentMeshModeGate();
  const meshModeRequested = gate.available && options.outputGeometry === 'mesh';
  const introText =
    meshModeRequested && summary.quadCount !== undefined
      ? t('m3sl.regenerate_dialog.intro_mesh', [summary.groupCount, summary.quadCount])
      : t('m3sl.regenerate_dialog.intro', [summary.groupCount, summary.voxelCount]);

  new Dialog({
    id: `${PLUGIN_ID}.regenerate_dialog`,
    title: t('m3sl.regenerate_dialog.title'),
    width: 512,
    form: {
      intro: {
        type: 'info',
        text: introText,
      },
      meshMode: {
        label: t('m3sl.form.mesh_mode'),
        type: 'checkbox',
        style: 'toggle_switch',
        value: meshModeRequested,
        condition: () => gate.available,
      },
      meshModeWarning: {
        type: 'info',
        text: t('m3sl.form.mesh_mode_warning'),
        condition: (result: { meshMode?: boolean } | undefined) =>
          gate.available && result?.meshMode === true,
      },
      meshModeUnavailable: {
        type: 'info',
        text: t('m3sl.form.mesh_mode_unavailable'),
        condition: () => !gate.available,
      },
      includeTransparent: {
        label: t('m3sl.form.include_transparent'),
        type: 'checkbox',
        value: options.includeTransparent,
        // 网格模式不支持透明像素流程 / the transparent-pixel workflow has no mesh variant
        condition: (result: { meshMode?: boolean } | undefined) =>
          !(gate.available && result?.meshMode === true),
      },
    },
    onConfirm(formResult: unknown) {
      const raw = { ...options, ...(formResult as Record<string, unknown>) };
      raw.outputGeometry =
        gate.available && (formResult as Record<string, unknown>).meshMode === true
          ? 'mesh'
          : 'cubes';
      if (raw.outputGeometry === 'mesh') {
        raw.includeTransparent = false;
      }
      onConfirm(resolveGeneratorOptions(raw));
    },
    onClose() {
      onCancel();
    },
  }).show();
}
