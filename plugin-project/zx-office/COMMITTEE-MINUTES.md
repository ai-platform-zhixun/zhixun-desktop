# 技术架构委员会会议纪要

Word 工作台 v0.27.0。打开「文字 → 常用 → 技委会纪要」，或在「模板中心 → 会议管理」预览并使用「技术架构委员会会议纪要」。通用会议纪要保留原入口。每次从只读资源新建未命名的 DOCX 副本，不访问原文件。

## 拟稿与复核

1. 在左侧展开「纪要校核」，点击字段名定位。可只填一部分，空白留给后续核对。点击「填写到正文」将本批填入一个编辑事务。正文和主持栏都未填写时，主持人一次填写两处。已有内容保留。可以在正文撤销。
2. 在助手中提供获准使用的会议记录。自动使用纪要技能受管理员和个人启用状态控制，可在本篇取消。手动选技优先，已发出的对话历史保持原样。审阅前先读原始记录，若只有汇报材料，应保留待确认的会议结论。
3. 例如输入“只讨论。汇报人建议试用甲方案，尚未形成会议意见。哪些地方可以起草？”确认后再要求“只将会议结论及意见改为会议决定补充验证材料后再议，保留其他占位符和原格式”。先检查修改，再决定是否保留。此处为合成示例。
4. 另存为 DOCX，再从最近文件打开。原生样式用于识别模板与各区域。普通文档不会仅因标题相同而启用纪要面板。若外部软件清除了自定义段落样式，需核对样式或用母版重新起草。
5. 本地检查涵盖缺项、格式、日期、期号、印数、主持人一致性与部分结构异常。事实、发文权限、保管提示、长名单分页及正式版式仍须人工核实。修订开启时直接在正文编辑，避免批量填表覆盖修订。未填值不阻止保存。样张来自单份纪要，不能据此判定其他机构制度。

## 开发及离线交付

使用本机 Node 24.22.2、既有锁定依赖、固定版 GenOffice-KW 和离线 Rust 工具链，环境要求见 README。模板提取器使用 Python 3.11 以上标准库，无新增运行时依赖。源目录 `src/skills/committee-minutes` 包含 SKILL.md、references、assets 和 scripts。技能正文和两份参考在插件主进程加载，按现有技能权限下发。check.ts 编译到编辑器。发行文件随办公插件安装，无需个人安装技能。

仓库默认构建可填写单位的中性模板。本地部署经授权的单位版本时，将指定原件路径作为下列脚本的首个参数，只在受控环境执行。目标必须尚不存在。用 Word 核对输出和单位名称，核对摘要后才启用。本地部署文件和原件都不进 Git。修改模板时先递增插件版本。

```powershell
python src/skills/committee-minutes/scripts/distill.py $source .evidence/committee-minutes.docx --local
$env:ZX_MINUTES_LOCAL_SHA256 = (Get-FileHash -LiteralPath .evidence/committee-minutes.docx -Algorithm SHA256).Hash
```

在插件目录执行下列命令。无单位版本时，在新的 PowerShell 会话中直接执行以下步骤。

```powershell
npm.cmd run native:sheets
npm.cmd run engine
npm.cmd run build
npm.cmd test
node scripts/home-test.mjs --committee
node scripts/home-test.mjs --tasks --word-home
npm.cmd run pack:offline
node scripts/portable-test.mjs --packaged
```

通过时应看到纪要另存重开、模板库和三种编辑器离线启动检查通过。实际桌面按 AGENTS.md 的候选包流程构建，保持正式预装版本与已安装的工作环境不变。
