# 智询桌面办公字体

## 使用范围

Word、Excel、PPT 和原生侧栏共用桌面程序的 HarmonyOS Sans SC 常规、粗体。工作台从 0.29.39 接入，字体列表沿用官方字体名。已有公文字体、模板及员工原件不变。侧栏查找原字体并识别鸿蒙黑体别名，仍保留思源黑体候选。显式配置的字体目录或替代策略优先。

桌面版在“应用 → 关于智询”中标明 HarmonyOS Sans Fonts 和版权。打开文件不安装字体、不改 Windows 设置、不访问外部服务。其他电脑没有该字体时，Word 可能替代显示。智询不自动把字体嵌入 DOCX。

## 构建与许可

华为 [HarmonyOS Sans 原始压缩包](https://developer.huawei.com/images/download/general/HarmonyOS-Sans.zip) 的 SHA256 为 `fb02c86e358cd9aad8d4dfa957ee502381e7ee2e94499a9133add4324b6ce69a`。以原包简体目录的 LICENSE.txt 为准。仅随软件分发未修改的 TTF 与原许可文件，保留版权声明。不得单独分发字体或裁剪、转换字库。完整许可随程序位于 `resources/office-fonts/LICENSE.txt`。不把字体或原始压缩包提交到代码库。

构建机使用本地 `AI_Project_Dev/KnowWork-research/fonts/HarmonyOS-Sans.zip`，也可用 `DSH_DESKTOP_OFFICE_FONT_ARCHIVE` 显式指定离线压缩包。集成预览与基础办公 Windows 构建识别此输入。显式指定但找不到文件、摘要变化时停止构建。无配置且缺少本地输入时保持原有无字体包路径，不能将该产物标记为已包含鸿蒙字体。办公插件独立安装在无字体资源的宿主时保持原有字体列表。

## 验收

在没有系统安装该字体的 Windows 上核对安装包三份文件与原始压缩包逐字节一致。在“关于智询”查看许可提示，分别检查三个编辑器的字体列表和两种字重。上传已指定该字体的 DOCX，在侧栏核对实际 PDF 字体、原件摘要和缺失提示。缺失资源或没有兼容宿主时不应新增不可用选项。
