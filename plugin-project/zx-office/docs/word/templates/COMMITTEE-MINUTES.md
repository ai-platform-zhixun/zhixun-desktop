# 技术架构委员会会议纪要

Word 工作台 v0.29.11 试点。打开「文字 → 常用 → 技委会纪要」，或在「全部办公模板 → 文字」预览并使用「技术架构委员会会议纪要」。每次从只读资源新建未命名的 DOCX 副本，不访问原文件。

## 格式依据

第 07 项复核同一稿件的两次交付。先把会议意见替换成两段，再对第一段勘误。首段和新增段应沿用母版的中文字体、字符间距和主题映射，避免复制旧修订记录。两次另存后分别运行 `python src/skills/committee-minutes/scripts/check_layout.py 文件路径`，核对字距 −5、行距 579，在 Word 中分别为紧缩 0.25 磅和固定值 28.95 磅。

按 [GB/T 9704—2012 条款摘要](../../../src/skills/committee-minutes/references/gb-t-9704-2012.md) 和 [单位体例](../../../src/skills/committee-minutes/references/layout.md) 复核。红头保留 42 磅加粗宋体。打开历史版本时请保留原件，旧版字号和行距可能触发新版提示。模板中心显示 Word 输出的空白母版两页，填写后的页数随内容变化。

## 按需补写

在隔离试点中，关闭修订并启用纪要技能。上传申请后可要求“先填写议题和汇报情况”。再添加转录，要求“只补会议结论及意见”。添加标题为本议题经办人确认单、已明确核对且逐项标明值的材料，要求“请按核对单补全会务信息，保留正文”。也可一次提交并明确起草完整纪要。未署明确认、其他议题、相互冲突或无法识别的值不得直接抄入稿件。标题后只有一条明确的申请原句时可核对后原样填入。多句报告仍需概括，申请内容不能替代决定。

会务字段包括年度、期号、总期号、单位、编发日期、会议日期、主持人、参会人员、记录人、分送范围、打字人、校对人和份数。批量补交只填仍空且可核实的项目。主持人一处已有内容时请手工核实另一处。检查保管提示、名单分组、编发信息与印制栏。上传材料只用于写作，保存的目标为当前稿件。

## 拟稿与复核

本地校核会按“部门（人员、人员）”或分隔符列出的姓名估算参加人数。超过 20 人时，校核列表提示逐人复核、检查分页和末栏，保留完整名单并允许保存。该提示不调用模型。分组简写、同名、职务注释或未用标点分隔的人名需人工核实，不能以没有提示证明名单准确。

1. 在左侧展开「纪要校核」，点击字段名定位。可只填一部分，空白留给后续核对。点击「填写到正文」将本批填入一个编辑事务。正文和主持栏都未填写时，主持人一次填写两处。已有内容保留。可以在正文撤销。
2. 在助手中提供获准使用的会议记录。自动使用纪要技能受管理员和个人启用状态控制，可在本篇取消。手动选技优先，已发出的对话历史保持原样。审阅前先读原始记录，若只有汇报材料，应保留待确认的会议结论。
3. 例如输入“只讨论。汇报人建议试用甲方案，尚未形成会议意见。哪些地方可以起草？”确认后再要求“只将会议结论及意见改为会议决定补充验证材料后再议，保留其他占位符和原格式”。先检查修改，再决定是否保留。此处为合成示例。
4. 另存为 DOCX，再从最近文件打开。原生样式用于识别模板与各区域。普通文档不会仅因标题相同而启用纪要面板。若外部软件清除了自定义段落样式，需核对样式或用母版重新起草。
5. 本地检查涵盖缺项、格式、日期、期号、印数、主持人一致性与部分结构异常。事实、发文权限、保管提示、长名单分页及正式版式仍须人工核实。修订开启时直接在正文编辑，避免批量填表覆盖修订。未填值不阻止保存。样张来自单份纪要，不能据此判定其他机构制度。

## 开发及离线交付

使用本机 Node 24.22.2、既有锁定依赖、固定版 GenOffice-KW 和离线 Rust 工具链，环境要求见 README。模板提取和结构检查用 Python 3.11 以上标准库。源目录 `src/skills/committee-minutes` 包含 SKILL.md、references、assets 和 scripts。技能正文、国标摘要、单位体例和正反例在插件主进程加载，按现有技能权限下发。check.ts 编译到编辑器。发行文件随办公插件安装，无需个人安装技能。

仓库默认构建可填写单位的中性模板。本地部署经授权的单位版本时，将指定原件路径作为下列脚本的首个参数，只在受控环境执行。目标必须尚不存在。用 Word 核对输出和单位名称，核对摘要后才启用。本地部署文件和原件都不进 Git。修改模板时先递增插件版本。

```powershell
python src/skills/committee-minutes/scripts/distill.py $source .evidence/committee-minutes.docx --local
python src/skills/committee-minutes/scripts/check_layout.py .evidence/committee-minutes.docx
./scripts/minutes-preview.ps1 -Python python -Local
$env:ZX_MINUTES_LOCAL_SHA256 = (Get-FileHash -LiteralPath .evidence/committee-minutes.docx -Algorithm SHA256).Hash
```

预览制作用 Windows Word 和装有 pypdfium2、Pillow 的本地 Python，必要时将 -Python 参数指定为该解释器的完整路径。中性母版已配套两页 PNG，更新时运行 `./scripts/minutes-preview.ps1 -Python python`。预览以母版 SHA-256 关联，缺少对应页会中止构建。发布后无需运行 Word 或 Python 即可浏览预览。结构脚本独立运行，送审前将文件参数换成工作台直接另存稿即可检查节属性、页码域、红头和正文。外部软件重写的结构可能引发差异提示。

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
