import { DEFAULT_OPTIONS, PLUGIN_ID } from '../domain/constants';
import { normalizeGeneratorPreferences, resolveGeneratorOptions } from '../domain/options';
import type { GeneratorOptions, GeneratorPreferences } from '../domain/types';
import { currentMeshModeGate } from '../blockbench/compatibility';
import { t } from '../i18n';

const STORAGE_KEY = `${PLUGIN_ID}.options`;

export function loadOptions(): GeneratorOptions {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) {
      return { ...DEFAULT_OPTIONS };
    }
    return resolveGeneratorOptions(JSON.parse(stored));
  } catch {
    return { ...DEFAULT_OPTIONS };
  }
}

export function persistOptions(options: GeneratorOptions | GeneratorPreferences): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(normalizeGeneratorPreferences(options)));
  } catch {
    // 持久化尽力而为；失败时选项仍在本次会话内可用
    // persistence is best-effort; in-memory options still work for this session
  }
}

export interface GenerationSummary {
  layerCount: number;
  voxelCount: number;
  /** 网格模式预览：合并后的四边形总数 / Mesh-mode preview: total merged quad count. */
  quadCount?: number;
  warnings: readonly string[];
}

/**
 * Preflight dialog: shows what the run will do and lets the user adjust the
 * generation options before anything is modified.
 *
 * 网格模式开关只在当前格式的 `meshes` 门控可用时出现；开启后其下方显示
 * 风险提示。Java 版、基岩版等不支持网格元素的格式下，开关隐藏并改为显示
 * 一条不可用说明。
 * The mesh-mode toggle only appears when the current format's `meshes` gate is
 * available, with the risk note right below it once enabled. In Java Edition,
 * Bedrock Edition and other formats without mesh support the toggle is hidden
 * and an unavailable note is shown instead.
 */
export function showGenerationDialog(
  summary: GenerationSummary,
  options: GeneratorOptions,
  onConfirm: (options: GeneratorOptions) => void,
  onCancel: () => void,
): void {
  const gate = currentMeshModeGate();
  const meshModeRequested = gate.available && options.outputGeometry === 'mesh';
  // 有警告时在简介下方附上前 5 条 / Append up to five warnings below the intro
  const warningText = summary.warnings.length
    ? `\n\n${t('m3sl.dialog.warnings_header')}\n- ${summary.warnings.slice(0, 5).join('\n- ')}` +
      (summary.warnings.length > 5 ? `\n- ${t('m3sl.dialog.warnings_more', [summary.warnings.length - 5])}` : '')
    : '';
  const introText =
    (meshModeRequested && summary.quadCount !== undefined
      ? t('m3sl.dialog.intro_mesh', [summary.layerCount, summary.voxelCount, summary.quadCount])
      : t('m3sl.dialog.intro', [summary.layerCount, summary.voxelCount])) + warningText;

  new Dialog({
    id: `${PLUGIN_ID}.generate_dialog`,
    title: t('m3sl.dialog.title'),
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
        // 勾选网格模式时在其下方显示风险提示 / risk note below the toggle once enabled
        condition: (result: { meshMode?: boolean } | undefined) =>
          gate.available && result?.meshMode === true,
      },
      meshModeUnavailable: {
        type: 'info',
        text: t('m3sl.form.mesh_mode_unavailable'),
        condition: () => !gate.available,
      },
      preserveOriginal: {
        label: t('m3sl.form.preserve_original'),
        type: 'checkbox',
        value: options.preserveOriginal,
      },
      replaceEmptyLayer: {
        label: t('m3sl.form.replace_empty'),
        type: 'checkbox',
        value: options.replaceEmptyLayer,
      },
      processSelectedOnly: {
        label: t('m3sl.form.selected_only'),
        type: 'checkbox',
        value: options.processSelectedOnly,
      },
      autoApplyOnLoad: {
        label: t('m3sl.form.auto_apply'),
        type: 'checkbox',
        value: options.autoApplyOnLoad,
      },
      useNewProject: {
        label: t('m3sl.form.use_new_project'),
        type: 'checkbox',
        value: options.targetModel === 'copy',
      },
    },
    onConfirm(formResult: unknown) {
      const raw = { ...options, ...(formResult as Record<string, unknown>) };
      // 底部勾选框：勾选 = 复制为新模型项目并在副本上修改
      // bottom checkbox: checked = duplicate into a new project and edit the copy
      raw.targetModel = (formResult as Record<string, unknown>).useNewProject === true
        ? 'copy'
        : 'current';
      // 网格模式仅在门控可用时生效；网格模式跳过透明像素（透明像素清理
      // 流程依赖逐像素方块）
      // Mesh mode only applies when the gate is available; it skips transparent
      // pixels (their cleanup workflow relies on per-pixel cubes)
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
