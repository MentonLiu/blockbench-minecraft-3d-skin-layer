/**
 * UI string catalog. The English dictionary doubles as the fallback for
 * `tl()` lookups; other languages only need the keys they translate.
 * Placeholders use Blockbench's `%0`, `%1`, ... anchors.
 */
export const en = {
  'm3sl.action.name': 'Generate 3D Skin Layers',
  'm3sl.action.description': 'Replace "* Layer" cubes with per-pixel voxel cubes',
  'm3sl.restore_action.name': 'Restore 3D Skin Layers',
  'm3sl.restore_action.description': 'Convert generated 3D skin layer groups back to single cubes',

  'm3sl.format.name': '3D Skin Model',
  'm3sl.format.description':
    'Create a Steve or Alex Minecraft skin model: choose a template and a 64/128 texture; every pixel, including transparent pixels, becomes a cube',
  'm3sl.menu.name': '3D Skin Model',

  'm3sl.wizard.title': 'New 3D Skin Model',
  'm3sl.wizard.intro':
    'Choose Steve or Alex, a template model and a skin texture size. The template loads the matching texture and every pixel - transparent ones included - becomes a cube. Paint the skin, then use **3D Skin Model > Clear Transparent Cubes** to remove cubes at transparent pixels.',
  'm3sl.wizard.skin_type': 'Skin type',
  'm3sl.wizard.skin_type.steve': 'Steve',
  'm3sl.wizard.skin_type.alex': 'Alex',
  'm3sl.wizard.template': 'Template model',
  'm3sl.wizard.template.root': 'Default model',
  'm3sl.wizard.template.classic': 'Blockbench classic',
  'm3sl.wizard.template.joint': 'Joint model',
  'm3sl.wizard.size': 'Skin texture size',
  'm3sl.wizard.name': 'Model name (optional)',
  'm3sl.wizard.name.placeholder': 'My Skin Model',
  'm3sl.wizard.identifier': 'Model identifier (optional)',
  'm3sl.wizard.identifier.placeholder': 'e.g. my_skin_model',

  'm3sl.clear_action.name': 'Clear Transparent Cubes',
  'm3sl.clear_action.description': 'Remove voxel cubes whose sampled pixel is transparent',

  'm3sl.regenerate_action.name': 'Regenerate Cubes',
  'm3sl.regenerate_action.description': 'Rebuild generated voxel cubes from the current texture',
  'm3sl.regenerate_dialog.title': 'Regenerate Cubes',
  'm3sl.regenerate_dialog.intro':
    'Found **%0** generated layer group(s). Regenerating from the **current texture** creates **%1** voxel cube(s) and replaces the existing cubes; group poses are kept.',
  'm3sl.form.include_transparent': 'Include transparent pixels (voxelize every grid cell)',

  'm3sl.dialog.title': 'Generate 3D Skin Layers',
  'm3sl.dialog.intro':
    'Found **%0** layer cube(s) with **%1** visible texel(s). Each texel becomes one cube with all six faces mapped to that pixel (thickness matches the original layer).',
  'm3sl.dialog.warnings_header': 'Warnings:',
  'm3sl.dialog.warnings_more': '... %0 more',

  'm3sl.restore_dialog.title': 'Restore 3D Skin Layers',
  'm3sl.restore_dialog.intro':
    'Found **%0** generated layer group(s) with **%1** voxel cube(s). Restoring recreates the original layer cubes and removes the generated groups.',

  'm3sl.form.use_new_project':
    'Use a new model project (copy the current model and modify the copy; the original stays untouched)',

  'm3sl.form.preserve_original': 'Keep original layer cubes (hide instead of delete)',
  'm3sl.form.replace_empty': 'Replace fully transparent layers with empty groups',
  'm3sl.form.selected_only': 'Only process selected layer cubes',
  'm3sl.form.auto_apply': 'Generate automatically when a project loads',

  'm3sl.form.mesh_mode': 'Merge each skin layer into a single mesh (experimental)',
  'm3sl.form.mesh_mode_warning':
    '⚠️ Mesh mode notes: meshes cannot be exported back to Minecraft (Java Edition and Bedrock Edition models only support cuboids) - they are meant for editing, rendering and generic exports (obj/gltf) inside Blockbench. The transparent-pixel workflows ("include transparent pixels" / "Clear Transparent Cubes") do not apply to meshes, and converting the project to another format removes mesh elements.',
  'm3sl.form.mesh_mode_unavailable':
    'Mesh mode is unavailable in the current model format (Java Edition and Bedrock Edition formats, among others, do not support mesh elements).',

  'm3sl.dialog.intro_mesh':
    'Found **%0** layer cube(s) with **%1** visible texel(s). Mesh mode merges them into **%2** quad(s) in one mesh per layer - the equivalent of a boolean union of the per-pixel cubes, with pixel-exact UVs.',
  'm3sl.regenerate_dialog.intro_mesh':
    'Found **%0** generated layer group(s). Regenerating from the **current texture** creates **%1** quad(s) in merged mesh(es) and replaces the existing geometry; group poses are kept.',

  'm3sl.toast.generated': 'Generated %0 cubes in %1 layer group(s) (%2s)',
  'm3sl.toast.generated_mesh': 'Generated %0 merged mesh(es) in %1 layer group(s) (%2s)',
  'm3sl.toast.warnings': '- %0 warning(s), see console',
  'm3sl.toast.no_layers': 'No "* Layer" cubes found - model left unchanged',
  'm3sl.toast.no_restorable_groups': 'No generated 3D skin layer groups found - model left unchanged',
  'm3sl.toast.busy': 'A generation run is already in progress',
  'm3sl.toast.operation_stopped': 'Operation stopped because the active project changed or the plugin was disabled',
  'm3sl.toast.template_retained': 'The new template project was created and kept without voxel generation.',
  'm3sl.toast.limit':
    'Aborted: run needs %0 cubes, exceeding the fixed maximum of %1.',
  'm3sl.toast.edit_mode': 'Switch to Edit mode to generate 3D skin layers',
  'm3sl.toast.open_project': 'Open a project first',
  'm3sl.toast.failed': 'Generation failed: %0',
  'm3sl.toast.restored': 'Restored %0 layer cube(s) and removed %1 voxel cube(s)',
  'm3sl.toast.restore_failed': 'Restore failed: %0',
  'm3sl.toast.edit_mode_restore': 'Switch to Edit mode to restore 3D skin layers',
  'm3sl.toast.copied_note': 'Changes were applied to a copied model; the original is untouched.',
  'm3sl.toast.cleared': 'Removed %0 transparent voxel cube(s)',
  'm3sl.toast.no_transparent': 'No transparent voxel cubes found',
  'm3sl.toast.wizard_created': 'Created 3D skin model with %0 voxel cube(s) (%1s)',
  'm3sl.toast.regenerated': 'Regenerated %0 voxel cube(s) in %1 group(s) (%2s)',
  'm3sl.toast.regenerated_mesh': 'Regenerated %0 merged mesh(es) in %1 group(s) (%2s)',
  'm3sl.toast.no_regeneratable': 'No generated 3D skin layer groups found - model left unchanged',

  'm3sl.status.detected':
    '%0 skin layer cube(s) with %1 texels detected - use "Generate 3D Skin Layers" to voxelize',
};

export type TranslationKey = keyof typeof en;

export const zh: Partial<Record<TranslationKey, string>> = {
  'm3sl.action.name': '生成 3D 皮肤层',
  'm3sl.action.description': '将 "* Layer" 立方体替换为逐像素体素方块',
  'm3sl.restore_action.name': '还原 3D 皮肤层',
  'm3sl.restore_action.description': '将已生成的 3D 皮肤层组还原为单个立方体',

  'm3sl.format.name': '3D 皮肤模型',
  'm3sl.format.description': '创建 Steve 或 Alex Minecraft 皮肤模型：选择模板与 64/128 纹理，所有像素（包括透明像素）都会生成方块',
  'm3sl.menu.name': '3D 皮肤模型',

  'm3sl.wizard.title': '新建 3D 皮肤模型',
  'm3sl.wizard.intro': '选择 Steve 或 Alex、模板模型与皮肤纹理尺寸。模板会加载对应的纹理，所有像素——包括透明像素——都会生成方块。绘制皮肤后，使用 **3D 皮肤模型 > 清除透明方块** 移除透明像素处的方块。',
  'm3sl.wizard.skin_type': '皮肤类型',
  'm3sl.wizard.skin_type.steve': 'Steve',
  'm3sl.wizard.skin_type.alex': 'Alex',
  'm3sl.wizard.template': '模板模型',
  'm3sl.wizard.template.root': '默认模型',
  'm3sl.wizard.template.classic': 'Blockbench 经典',
  'm3sl.wizard.template.joint': '关节模型',
  'm3sl.wizard.size': '皮肤纹理尺寸',
  'm3sl.wizard.name': '模型名称（可选）',
  'm3sl.wizard.name.placeholder': '我的皮肤模型',
  'm3sl.wizard.identifier': '模型标识符（可选）',
  'm3sl.wizard.identifier.placeholder': '例如 my_skin_model',

  'm3sl.clear_action.name': '清除透明方块',
  'm3sl.clear_action.description': '删除采样像素已透明的体素方块',

  'm3sl.regenerate_action.name': '重新生成方块',
  'm3sl.regenerate_action.description': '按当前纹理重建已生成的体素方块',
  'm3sl.regenerate_dialog.title': '重新生成方块',
  'm3sl.regenerate_dialog.intro': '找到 **%0** 个已生成的皮肤层分组。按**当前纹理**重新生成 **%1** 个体素方块并替换现有方块；分组上的姿态会保留。',
  'm3sl.form.include_transparent': '包含透明像素（每个网格单元都生成方块）',

  'm3sl.dialog.title': '生成 3D 皮肤层',
  'm3sl.dialog.intro': '找到 **%0** 个皮肤层立方体，共 **%1** 个可见像素。每个像素会生成一个体素方块，六个面都映射到该像素（厚度与原膨胀层一致）。',
  'm3sl.dialog.warnings_header': '警告：',
  'm3sl.dialog.warnings_more': '……另有 %0 条',

  'm3sl.restore_dialog.title': '还原 3D 皮肤层',
  'm3sl.restore_dialog.intro': '找到 **%0** 个已生成的皮肤层分组（共 **%1** 个体素方块）。还原会重建原始皮肤层立方体，并删除生成的分组。',

  'm3sl.form.use_new_project': '使用新模型项目',

  'm3sl.form.preserve_original': '保留原始皮肤层立方体（隐藏而非删除）',
  'm3sl.form.replace_empty': '用空组替换完全透明的皮肤层',
  'm3sl.form.selected_only': '仅处理选中的皮肤层立方体',
  'm3sl.form.auto_apply': '打开项目时自动生成',

  'm3sl.form.mesh_mode': '将每个皮肤层合并为单个网格（实验性）',
  'm3sl.form.mesh_mode_warning':
    '⚠️ 网格模式提示：网格无法导出回 Minecraft（Java 版与基岩版模型只支持方块），仅适合在 Blockbench 内编辑、渲染或导出通用格式（obj/gltf 等）。透明像素相关流程（"包含透明像素"/"清除透明方块"）不适用于网格；将项目转换为其他模型格式时，网格元素会被移除。',
  'm3sl.form.mesh_mode_unavailable':
    '网格模式在当前模型格式下不可用（Java 版、基岩版等内置格式不支持网格元素）。',

  'm3sl.dialog.intro_mesh':
    '找到 **%0** 个皮肤层立方体，共 **%1** 个可见像素。网格模式会把它们合并为 **%2** 个四边形（每层一个网格），效果等价于逐像素方块的布尔合并（UV 保持逐像素对齐）。',
  'm3sl.regenerate_dialog.intro_mesh':
    '找到 **%0** 个已生成的皮肤层分组。按**当前纹理**重新生成 **%1** 个四边形（合并网格）并替换现有几何；分组上的姿态会保留。',

  'm3sl.toast.generated': '已生成 %0 个方块（%1 个皮肤层组），耗时 %2 秒',
  'm3sl.toast.generated_mesh': '已生成 %0 个合并网格（%1 个皮肤层组），耗时 %2 秒',
  'm3sl.toast.warnings': '- %0 条警告，详见控制台',
  'm3sl.toast.no_layers': '未找到 "* Layer" 立方体 —— 模型未做任何修改',
  'm3sl.toast.no_restorable_groups': '未找到可还原的 3D 皮肤层组 —— 模型未做任何修改',
  'm3sl.toast.busy': '已有一次生成正在进行中',
  'm3sl.toast.operation_stopped': '活动项目已切换或插件已停用，操作已停止',
  'm3sl.toast.template_retained': '已创建并保留未体素化的新模板项目。',
  'm3sl.toast.limit': '已中止：本次需要 %0 个方块，超出固定上限 %1。',
  'm3sl.toast.edit_mode': '请先切换到编辑模式再生成 3D 皮肤层',
  'm3sl.toast.open_project': '请先打开一个项目',
  'm3sl.toast.failed': '生成失败：%0',
  'm3sl.toast.restored': '已还原 %0 个皮肤层立方体，并移除 %1 个体素方块',
  'm3sl.toast.restore_failed': '还原失败：%0',
  'm3sl.toast.edit_mode_restore': '请先切换到编辑模式再还原 3D 皮肤层',
  'm3sl.toast.copied_note': '修改已应用到复制出的新模型，原模型保持不变。',
  'm3sl.toast.cleared': '已清除 %0 个透明体素方块',
  'm3sl.toast.no_transparent': '没有需要清除的透明体素方块',
  'm3sl.toast.wizard_created': '已创建 3D 皮肤模型（%0 个体素方块，耗时 %1 秒）',
  'm3sl.toast.regenerated': '已重新生成 %0 个体素方块（%1 个分组，耗时 %2 秒）',
  'm3sl.toast.regenerated_mesh': '已重新生成 %0 个合并网格（%1 个分组，耗时 %2 秒）',
  'm3sl.toast.no_regeneratable': '未找到可重新生成的皮肤层分组 —— 模型未做任何修改',

  'm3sl.status.detected': '检测到 %0 个皮肤层立方体（%1 个像素）—— 使用"生成 3D 皮肤层"进行体素化',
};
