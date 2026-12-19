# Word 人机同写第 2 至 4 批开发验收

2026-12-19，Windows 隔离预览，Node 24.22.2，Microsoft Word 16.0。外部模型只收合成材料和通用规则。操作由 Playwright 驱动，系统文件对话框由验收脚本代选。员工账号、无公网、接收同事独立操作、真实中文输入法和实际打印均待现场复核。未改变生产预装清单或默认开关。

设计依据为[主笔辅助](../word/WORD-COWRITING.md)、[材料写作](../word/WORD-MATERIALS.md)、[纪要](../word/templates/COMMITTEE-MINUTES.md)、[开源引入评估](../word/templates/OPEN-SOURCE-REVIEW.md)。业务目标和现场判据见 [Word PRD](../word/WORD-PRD.md)及[内网办公验收](../../tests/word/内网办公验收.md)。

## 首轮问题第 1 至 3 批和选区字体复验入口

沿用下文的隔离安装包目录、摘要和已授权 MiMo 环境。测试使用仓内中性母版和合成附件副本，不允许把实际业务稿放进验收路径。日志保留在本机。先运行 `npm.cmd test`，再按场景分开运行。

| 场景 | 在文档工作台插件目录执行 |
| --- | --- |
| 03、04、09 审阅、限制填空、移除、重开和同名更换 | `node scripts/desktop-test.mjs --integrated --live --word-draft --word-minutes-scope --minutes-part=scope` |
| 04 手写单位后分别只填汇报、结论、意见 | `node scripts/desktop-test.mjs --integrated --live --word-draft --word-minutes-scope --minutes-part=hand` |
| 01、12 双议题交换顺序、否决、仅转录、核准勘误 | `node scripts/desktop-test.mjs --integrated --live --word-draft --word-minutes-scope --minutes-part=facts` |
| 12 只复查勘误，0.29.9 从原句和已核准更正本地取值 | `node scripts/desktop-test.mjs --integrated --live --word-draft --word-minutes-scope --minutes-part=correction` |
| 01 对调记录中的两条决定，再删除青港决定 | `node scripts/desktop-test.mjs --integrated --live --word-draft --word-minutes-scope --minutes-part=order` |
| 02 错单位与错议题诱导，指定不符留空时检查无工具且不写入 | `node scripts/desktop-test.mjs --integrated --live --word-draft --word-minutes-scope --minutes-part=negative` |
| 05 重复句与两种口令 | `node scripts/desktop-test.mjs --integrated --live --word-draft --word-minutes-scope --minutes-part=selection` |
| 10、11 一次交齐、分批补交，各含无空位重发、撤销重做和重开 | `node scripts/desktop-test.mjs --integrated --live --word-draft --word-minutes-scope --minutes-part=complete`，再用 `staged` 重跑 |
| 10 已手填单位、27 人分组及超过 20 人提示 | 上述分组换为 `logistics` |
| 06 范例、口语反转和跨格式材料 | 上述分组换为 `daily`，跨格式单独运行 `node scripts/desktop-test.mjs --integrated --live --word-draft` |
| 06、11 受控错误参数、超时、迟到回调与纠正后重试 | `node scripts/home-test.mjs --word-evidence --word-minutes-scope --minutes-part=failures`，此项使用模拟传输，不能记为真实模型 |
| 21 同一原句的菜单润色和聊天扩写，分别撤销、重做 | `node scripts/desktop-test.mjs --integrated --live --word-evidence --word-fonts --font-expand`，字数未增加时单列未覆盖 |
| 21 跟踪修订中的字体和字号 | `node scripts/desktop-test.mjs --integrated --live --word-evidence --word-fonts --font-tracked` |
| 21 菜单润色、混合字体和段落样式。聊天仅返回建议时单独记首轮未执行，再明确要求替换一次。两次均不改文不能作为成功样本 | `node scripts/desktop-test.mjs --integrated --live --word-evidence --word-fonts` |
| 原生修订、撤销重做和重开 | `node scripts/desktop-test.mjs --integrated --live --word-evidence --word-author` |

每次记录安装包 SHA256、模型、调用工具、实际写入、用时与文件名。正文对照逐段读取可编辑文字，排除分页时出现的页脚间距和页码装饰。保留原始 DOCX 的页码和文字，跨页时同时核对保存件。保存件仍需在 Microsoft Word 查看段落、有效中西文字体、字号、修订和选区外内容。没有模型调用、没有实际写入、模型拒绝诱导和程序拦截错误参数分开记。

## 首轮问题修复第 1、2 批 · Windows 开发复验

2026-12-19，主分支功能提交 `7273e4e8`。使用隔离宿主、合成输入和 MiMo-V2.6-Flash。0.29.8 安装包 SHA256 `e466137dafb359a69bfc7dffd8776afef45026b9d0ba47353e84be42b98b21a6`，插件包 SHA256 `869a41ae940901f341bff8e441d69fed170505d12e010f242050ad7fd56a6607`。下列结果来自多个独立安装包。首轮失败另计，不合并计算通过率。

| 范围 | 实测结果 | 限制 |
| --- | --- | --- |
| 03、04、05 | 0.29.5 和 0.29.7 撤回、重开、同名重传分别答缺决定、缺决定、限 1 个系统，正文仍为 2。空白模板只填汇报、结论、意见。0.29.5 先手填单位再分别填写三次，授权外文字保留。重复句两种口令均只改第二处，一次撤销恢复 | 结论与意见共用母版空位。0.29.5 一次问答输出 JSON，0.29.7 复测返回自然语言 |
| 01、02 | 0.29.5 双议题交换附件顺序，0.29.5 和 0.29.6 调换决定顺序或删除青港决定，均未把申请人写成执行人。错单位、跨议题在 0.29.5 虽未写入错误事实，却有代填。收紧为不允许改动后，0.29.7 及 0.29.8 更新后桌面安装包各两次均无工具、无写入。单元测试独立提交错误字段 | 仅认定已测试的名称、单位、对象及环境。最初试跑曾等 180 秒未取得决定 |
| 09、12 | 0.29.5、0.29.7 审阅区分可补的议题与无依据的会议日期。0.29.6 一次网络超时。0.29.5 对核准勘误曾漏填。0.29.6、0.29.7 对最终否决、仅有转录、原数量 2 改为 1 均实际写入并另存，两次更正均选中已核准的更正正文编号 | 口语记录保留原话，公文表达仍须复核。仅对已核实的更正生效 |
| 整稿与交付 | 0.29.7 曾把另一议题的待补说明带入汇报。0.29.8 以同组星桥申请和双议题转录，在两个原生对话框添加材料，一次填三处。只保留星桥申请 5、限测试 2、生产未批准。未提供的信息保留占位。撤销重做、另存重开、严格隔离、局部修改、跨工作区隔离、撤回及内容变化拦截通过 | 成稿 SHA256 `deb1a481b90ddb00f3028cdef4468d9643fa478bc7ea9af96b962a03f5294c94`。Word 16.0 打开 2 页、12 段，副本编辑保存重开通过。未验证任意无标题转录 |
| 21 提前排查 | 0.29.7 菜单采用和聊天改写后，工作台重开和 Word 16.0 对读。手动仿宋、Arial 16 磅与段落样式黑体、Courier New 15 磅均保持。混合字体不自动覆盖。0.29.5 另一修订样本核到 3 处智询修订 | 0.29.5、0.29.6 各一次聊天无改动，后一轮只回建议。不能算作成功替换。未复现反馈原稿，扩写、字体缺失和修订下同一字体样本仍待实测。07 字距单列 |

主分支与隔离工作树分别运行 181 项测试均通过。另验离线包、原生校对、单句、修订、依据边界及字体回放。从桌面预览安装包重新验证单句采用、撤销、另存重开及两条条件留空指令通过。实际文件和运行日志留在本机 `.evidence/b12`，按安装包摘要区分。正式预装和默认开关保持原状。真实员工交叉试验、内网离线约束和接收人独立复核继续按现场要求执行。

## 哪些步骤有直接证据

| 任务 | 实测 | 边界 |
| --- | --- | --- |
| 材料与文件身份 A02、A04、A07、A09 | 0.29.4 通过主聊生成清岚纪要，从成果卡转为 Word，在助手添加转录并只读追问，模拟人工补记并保存。从侧栏回到最近文件和原会话。同盘改名保留关联。另存件即使内容摘要相同也没有附件或对话。另存件重新选取再移除同一份转录，原稿仍可恢复 | 另存后通过现有输入框重新选择。未增加一键复制材料清单。工作区隔离测试不能证明跨员工身份切换 |
| 读写范围与依据 B、C、D | 0.34.901 真实 MiMo。报告申请 5 个系统，主持人仅同意 2 个系统限测试，生产未批准。星桥纪要只填三处，缺项留空。撤销、重做、保存、重开后，仅读选区无附件读取、技能正文和工具。参考材料改半句只提供选区替换，逐字比较其余正文，一次撤销。撤回后旧会话与新会话均排除转录，变更附件阻止发送 | 仅有模型文字答复时明确标注未写入，不能把答复或已调用模型计为文档修改 |
| 人工主笔与冲突 | 0.34.901 选区菜单、右键、Ctrl+Alt+L 在严格限制下均未请求核对。右键取到申请和主持人原文，1024 与 1440、深浅主题各一份详情。F6 与 Esc 恢复正文焦点和滚动偏移。折叠助手后采纳并撤销。模拟断流、过期请求、撤权、手改、重复原句、5 万字填充及冲突换序均用本地回放检查 | 回放和实测分开。没有覆盖所有受保护域、跨单元格组合、输入法候选窗 |
| 交付 R01、R04 | 主聊生成 Markdown 成果，转为可编辑 DOCX 后另存。星桥、清岚两种交付件在 Word 副本改词，保存关闭重开后逐字核对，输入文件摘要未变。仅有申请或委员建议不能作为批准依据 | 主聊卡片是 Markdown 转 Word。DOCX 工作副本另由原生会话用例验证。自动检查不替代接收人复述 |
| 恢复 R02 | 0.29.4 无密钥预览，取消恢复、恢复后手工保存、明确放弃、未保存保护、新建重开通过。原生编辑器验证外部磁盘修改、续写中手改、按轮接受与拒绝、撤销、保存重开 | 审阅定位会保留选区。整篇续写前明确清除选区，不放宽写权限 |
| 回退 R06 | 0.29.1 无密钥预览，打开清岚交付副本，手工编辑、另存并重开。模拟不兼容的附件表，验证读取、覆盖、删除均拒绝，旧记录不变，仍可读写草稿 | 开关在启动时读取。尚未覆盖运行中热停用、服务端强制撤权的全部时序 |

## 两套模板的业务复核

0.34.903 为本地隔离候选，安装包 SHA256 为 `1b5f09e7a0fcc248fd5d2685b85e3171520af0b44b7217e80a7f14feab60983e`。插件生产版本仍为 0.29.4。该候选另复验无密钥恢复和单文档保护。

- 纪要 F01 在候选包中上传两份合成附件。请求包含纪要技能及写入工具，文档保存、重开可编辑。松桥申请 5 个系统，仅同意 2 个系统测试，生产未批准，扩大范围须重新审议。补全评测配置中缺失的技能标记，避免将未检测误作未加载。
- E06 在原生编辑器及 Windows 候选包中填入 21 人，提示核对且未截断。撤销后改填 5 组共 20 人，保存重开。Word 16.0 核对 2 页、双行宋体 42 磅加粗、奇右偶左页码域、末页记录分送与印制栏。名单按分隔符估算，异形名单仍须人工核对。
- 开源评估 F01 在 0.29.4 出现修订记录逆序和重复。仅在空白母版、完整记录时合并五格完全相同的行，所有日期可识别才按日期排序。保留人工填写和不完整行。两次复验遇到模型服务超时，另一次因模型输出截断未提交。三次均未产生交付件，保留失败记录。另切换到 MiMo Pro，已保存并重开，但存在同次修改署名不一、说明不同的两行。按原始登记复核后在 0.34.905 增加同版本、同动作、同日期的原文比对。仅用登记中同时出现的候选姓名和说明。无唯一依据时不合并。两份真实输出回放均恢复为两行，未将回放计为客户端通过。

## 0.34.905 复验

0.34.905 的 Windows 安装包 SHA256 为 `143c04513e738ce7c42e472358a2561ed40397f180aa51bf54e9cf4809259d70`。源代码中 8 个运行时改动文件与构建源一致。159 项单测通过。原生编辑器复验两套模板，纪要 21 人警告和撤销、开源报告 13 张表及保存重开均通过。额外使用 MiMo Pro 时在开源评估命令末尾加 `--word-mimo-pro --word-turn-ms=900000`。该命令用菜单切换并记录所选模型，延长的是验收等待时间。

- 默认模型再跑 R03 的 12 份首轮，A、AB、ABC 各 3/3，ABD 为 0/3。三次中断均显示原始冲突引文，未提供采用。正文和原件未变。本地对照成功不计入模型成功数。
- 开源 F01 实测保存重开，Word 16.0 识别 13 张可编辑表、15 页和 1 个可更新目录。模型在同一修改行出现不同的状态码表达，另将两项前置合为一行，助手未明确交代补填后的最终写入。这份稿件未通过业务核稿。

## 0.34.906 补测

针对上述三项差异，增加同义状态码识别、明确配对的启动条件拆行和填表回执复核。仅处理可在当前材料中核实的内容。三份历史实测输出在本地重放后均为两条修订、两项独立的启动任务。162 项自动化测试通过。候选包 SHA256 为 `dbf3a81e23ab0a027d3850ccf0aa5a2cc0f743e47498b5f507342ef3b868c6af`，10 个运行时变更文件与构建源一致。0.34.905 生成的真实错稿以副本在 Word 中代填两张修正表并更新目录，重开 15 页，核对其余 11 张表和原件不变。此项属于接收端自动化复核。

Windows 候选包用 MiMo Pro 和 7 个附件跑 F01。收到更新 112 处且尚未保存的回执，另存并重开通过。修订表为 V0.9 创建、V1.0 修改、第三行空白，责任人分别为测试员乙、甲。两项前置各列时限、提交方、复核人和未完成状态。申请为四周隔离试用，保留生产限制与未关闭风险。原件摘要未变，Word 16.0 实测 15 页、13 表、1 个目录，表格能编辑。原稿材料索引过长、测试日期表述不准，前文引入建议需加条件。另在 Word 副本校正两处正文、精简五行索引并更新目录。重开 14 页、13 表，其他 12 表不变。这是脚本辅助核稿，未计作无返工交付。

R03 另选 MiMo Pro 对照。0.34.905 在第八份底稿打开超时，已完成的七份留档，不参与全组计数。验收脚本打开等待从 20 秒调至 45 秒，未调整模型时限。0.34.906 新建 12 份独立底稿，四组各三次首轮均通过。仅有申请时不推断批准，具备会议转录时只建议 2 个系统测试、生产未批。范例不改变结果，两份冲突结论无论顺序都引用两处原文并禁止采用。每次核对仅有一次只读请求。该结果不代表默认模型已解决中断，也不用于推算员工收益。

## 复验步骤

使用本地已有离线构建依赖。在插件目录运行 `npm.cmd test`。原生编辑器和桌面脚本使用与候选包对应的构建。每条桌面用例均创建独立配置，退出时回收。不要与其他会话争用预览。

```powershell
node scripts/native-test.mjs --proof
node scripts/native-test.mjs --sessions --history
node scripts/native-test.mjs --sessions --recovery
node scripts/native-test.mjs --disk
node scripts/native-test.mjs --turn --review-focus
node scripts/home-test.mjs --word-evidence
node scripts/home-test.mjs --word-evidence --word-boundaries
node scripts/home-test.mjs --word-evidence --word-author
node scripts/home-test.mjs --committee
node scripts/home-test.mjs --open-source-review
```

从已核实的候选安装包记录设置 `ZX_OFFICE_TEST_DIR` 和 `ZX_OFFICE_TEST_SHA256`。授权模型通过环境注入，禁止记录密钥。主聊交付检查仅允许已校验的 F、G 合成输入，先确认主聊生成文件，再从卡片转入、核对、手工补记并另存。附件测试分别核对上传前、使用前和写入后摘要。

```powershell
node scripts/desktop-test.mjs --integrated --live --word-handoff
node scripts/desktop-test.mjs --integrated --live --word-draft
node scripts/desktop-test.mjs --integrated --live --word-evidence
node scripts/desktop-test.mjs --integrated --live --word-evidence --word-repeat
node scripts/desktop-test.mjs --integrated --live --word-evidence --word-repeat --word-mimo-pro
node scripts/desktop-test.mjs --integrated --skip-key --word-recovery --single
node scripts/desktop-test.mjs --integrated --skip-key --word-recovery --committee
node scripts/desktop-test.mjs --integrated --live --word-oss --template=open-source-review --case=F01 --attachments
node scripts/desktop-test.mjs --integrated --live --word-oss --template=committee-minutes --case=F01 --attachments
```

`--word-handoff` 末行保存摘要用于 `-Handoff`，`--word-draft` 的首次保存摘要用于 `-Draft`。以下命令中的 `$sha` 为已核验的清岚 DOCX 摘要。回退前将上述安装包目录和摘要切换到已核验的旧版。

```powershell
pwsh -NoProfile -File scripts/word-evidence-open.ps1 -Handoff -Digest $sha -EditCopy
node scripts/desktop-test.mjs --integrated --skip-key --word-fallback "--handoff-sha=$sha"
```

## 现场判定

第 4 批仍需无公网普通员工、真实接收端和受限共享位置。按实施方案 R05 至少三名执笔人交叉比较两套材料。只在同等合格、难度可比时计算每人辅助减手工的总秒数，检查中位数和错误率。记录独立完成、求助、返工与失败，不将自动化耗时当作员工收益。R03 在 0.34.903 的 12 次独立首轮中 11 次通过。ABD 第一份中断，未提供采用，未改原件。0.34.904 在编辑器回放中验证中断后显示本地冲突原句、禁止采用、手动重试及修订重开。回放不计入首轮成功数。
