# 智询桌面办公字体

## 使用范围

Word、Excel、PPT 和原生侧栏共用桌面程序的 HarmonyOS Sans SC 常规、粗体。从办公插件 0.29.40 起，配套预览版可增加以下三款正文用字。员工可在现有字体菜单中选用。已有公文字体、模板及员工原件不变。侧栏查找原字体并识别鸿蒙黑体别名，仍保留思源黑体候选。显式配置的字体目录或替代策略优先。

| 文档字体 | 菜单中的实际字体 | 离线输入与原许可 |
| --- | --- | --- |
| 宋体、标宋 | 思源宋体（Source Han Serif SC） | [SourceHanSerifSC-Regular.otf](https://github.com/adobe-fonts/source-han-serif/blob/7889f11bf31170b5d092a083b357c8c8130f89e0/OTF/SimplifiedChinese/SourceHanSerifSC-Regular.otf) 和 [SourceHanSerifSC-LICENSE.txt](https://github.com/adobe-fonts/source-han-serif/blob/7889f11bf31170b5d092a083b357c8c8130f89e0/LICENSE.txt) |
| 楷体 | 霞鹜文楷 GB（LXGW WenKai GB） | [LXGWWenKaiGB-Regular.ttf](https://github.com/lxgw/LxgwWenKaiGB/releases/tag/v1.530) 和 [LXGWWenKaiGB-OFL.txt](https://github.com/lxgw/LxgwWenKaiGB/blob/v1.530/OFL.txt) |
| 仿宋 | 不寐仿宋 Book（Insomnia FangSong Book） | [InsomniaFangSong-Book.ttf](https://github.com/InkPantherType/InsomniaFangsong/releases/tag/v0.102) 和 [InsomniaFangSong-LICENSE.txt](https://github.com/InkPantherType/InsomniaFangsong/blob/v0.102/LICENSE) |

Word 编辑与 DOCX 侧栏先找原字体，再找本机同类字体，缺失时才使用随包字体。仿宋先于宋体匹配。只读显示不重写字体名，手动选用时将实际字体名写入文档。不同引擎的标点挤压、断行和分页可能不同。思源宋体是标宋缺失时的近似显示，不可当作指定标宋原字体。Excel、PPT 提供字体菜单，不改变既有排版规则。

桌面版在“应用 → 关于智询”中标明 HarmonyOS Sans Fonts 和版权。打开文件不安装字体、不改 Windows 设置、不访问外部服务。其他电脑没有该字体时，Word 可能替代显示。智询不自动把字体嵌入 DOCX。

## 构建与许可

华为 [HarmonyOS Sans 原始压缩包](https://developer.huawei.com/images/download/general/HarmonyOS-Sans.zip) 的 SHA256 为 `fb02c86e358cd9aad8d4dfa957ee502381e7ee2e94499a9133add4324b6ce69a`。以原包简体目录的 LICENSE.txt 为准。仅随软件分发未修改的 TTF 与原许可文件，保留版权声明。不得单独分发字体或裁剪、转换字库。完整许可随程序位于 `resources/office-fonts/LICENSE.txt`。不把字体或原始压缩包提交到代码库。

构建机使用本地 `AI_Project_Dev/KnowWork-research/fonts/HarmonyOS-Sans.zip`，也可用 `DSH_DESKTOP_OFFICE_FONT_ARCHIVE` 显式指定离线压缩包。集成预览与基础办公 Windows 构建识别此输入。显式指定但找不到文件、摘要变化时停止构建。无配置且缺少本地输入时保持原有无字体包路径，不能将该产物标记为已包含鸿蒙字体。办公插件独立安装在无字体资源的宿主时保持原有字体列表。

将上表六个文件按表内原始字体文件名和许可文件名放在鸿蒙压缩包旁。思源宋体、霞鹜文楷 GB 使用 SIL OFL 1.1，不单卖字体。不寐仿宋使用带字体嵌入例外的 X11 条款及上游声明，保留全部版权、许可与保留名称要求。随附文档位于程序 `resources/office-fonts` 下，须和全部原始许可文件一起交付，不得只交付此说明。保留作者原始文件和署名。

不寐仿宋 Book v0.102 的 cmap 格式 4 长度字段溢出，Chromium 拒绝原版。侧栏仍读取原 TTF。浏览器通过单独命名的 ZX Document FangSong 兼容文件显示，菜单和 DOCX 保留来源字体名。使用原许可允许的修改方式，去掉异常的格式 4 表和失效签名，保留格式 12、变体选择符、字形轮廓和字宽。字体内部名与原名区分。兼容文件沿用同一份原始许可及全部上游声明。

首次准备离线输入时，在客户端仓库根目录使用 Python 和 FontTools 4.51.0 执行 `python apps/desktop/scripts/prepare-fangsong-web.py D:/AI_Project_Dev/KnowWork-research/fonts`，生成 `ZXDocumentFangSong-Web.woff`。本机可用 `D:/Anaconda3/python.exe`。脚本核对原件摘要、映射和未改表，拒绝覆盖不同内容。构建时按 SHA256 校验。七个配套文件全部缺席时兼容原鸿蒙包。存在部分文件或摘要异常时构建失败。资源不提交到 Git，打包无下载动作。验收版应核对安装包内五个原始字体、一个兼容文件和四份许可。

## 验收

在没有系统安装该字体的 Windows 上核对安装包和离线输入逐字节一致。在“关于智询”查看许可提示，分别检查三个编辑器的字体列表和两种字重。上传已指定该字体的 DOCX，在侧栏核对实际 PDF 字体、原件摘要和缺失提示。缺失资源或没有兼容宿主时不应新增不可用选项。
