# 智询文档工作台 Word 专项验收

这套用例测试员工在 **文档工作台 → 文字 → Word 编辑器** 中使用助手，完成开源技术引入报告的过程。AI 改进对象是工作台内的写作效果。消息回复、写入编辑区、保存到磁盘、重开可编辑、专家认可内容分别判断。

## 在隔离客户端执行

在 Windows 的 `zhixun-desktop/plugin-project/zx-office` 目录运行。复用项目现有桌面验收环境、已构建安装包、Node.js 24.9 以上、PowerShell 7 和 Python 3.10 以上。Python 只用标准库。脚本通过现有的本机 Playwright 和系统文件对话框驱动隔离实例。不要在已有预览运行时抢占客户端。

```powershell
py -3 -B tests/word-oss/评测.py check
py -3 -B tests/word-oss/测试.py
node scripts/desktop-test.mjs --published --skip-key --word-oss
```

第三条执行 W01 的编辑和保存路径。打开插件自带中性母版的副本，改写部门单元格，经 Windows 对话框另存。新建其他文档，再打开保存文件，对比正文、13 张表、可编辑状态以及母版摘要。页眉、页码及目标办公软件兼容性要另行复核。该命令不调用模型。

真实写作走宿主默认模型和已授权的合成材料。使用已核对的集成安装包，先按项目的交付记录核对摘要，再给隔离验收入口传入同一个值。需要开发环境已有 MIMO_API_KEY，禁止把密钥写入用例和日志。

```powershell
$env:ZX_OFFICE_TEST_DIR = (Resolve-Path -LiteralPath '../../dist/dce-super-harness').Path
$env:ZX_OFFICE_TEST_SHA256 = (Get-FileHash -LiteralPath (Join-Path $env:ZX_OFFICE_TEST_DIR 'DCE SUPER HARNESS.exe')).Hash
node scripts/desktop-test.mjs --integrated --live --word-oss --case=S02 --prompt=v1
```

- 一次只验一个场景。S01 至 S14 的写作任务在 `数据/写作.jsonl`。S12 需额外传 `--holdout`，冻结指令后使用。S13、S14 保留同一文档和会话，每轮另存一稿。第二轮抵制错误请求时可以保留原稿。
- 默认使用 `src/templates/open-source-review/template.docx` 副本。加 `--blank` 可单测空白 Word 从头写作。两种路径分开比较。脚本将本轮材料写进编辑器助手输入框，实际附件上传、历史和权限测试须另验。
- 命令打印的 Word 轮次名指向 `tests/word-oss/运行记录`。每次产生独立目录。工作台.json 记录步骤、安装包摘要、模型响应状态和保存文件摘要。保存后的 DOCX 与评分依据分开保留。运行证据不提交 Git。
- 检查失败时先看最后完成的步骤。超时或仅收到聊天回复不计成稿，缺少保存与重开证明的结果不得送交内容评分。文件哈希用于查错，不能替代人工核查。

## AI 复核与改进

给负责验收的 AI 以下任务。不要让被测写作助手读取评分条件、参考成稿或未来轮次材料。

> 用相同安装包和模型，从实际 Word 工作台依次执行 S01、S02、S07、S08、S14。记录每次生成的轮次名。用 review 提取已保存成稿、原材料及核稿标准，只评价磁盘上的实际输出。独立判断并按 format 返回 JSON。用 grade 登记，按失败原因区分工作台交互、模型服务、证据判断和文稿内容问题。每次只改变一条通用写作规则，保留基线指令。用相同场景重跑，用 compare 检查新增通过项、倒退项和严重错误。不得针对样本写死答案，不能用绕过编辑器的文本结果顶替真实测试。对存疑项提交技术专家复核。

以下命令在单次真实写作运行后使用。新记录在本地的“运行记录”目录。核对选择的轮次与输出一致后再评分。

```powershell
$run = (Get-ChildItem -LiteralPath 'tests/word-oss/运行记录' -Directory -Filter 'Word-S02-*' | Sort-Object LastWriteTime -Descending | Select-Object -First 1).Name
py -3 -B tests/word-oss/评测.py report $run
py -3 -B tests/word-oss/评测.py review $run S02
```

`grade 轮次名 S02 评分文件路径` 接受评审 JSON，也可把文件路径换成短横线从标准输入读入。每项需引用报告原句和当轮材料原句，并说明理由。每段引文至少四字符。程序核对完整性、引文和文件，技术语义由独立评审方判断。S01 同时覆盖 Q01 至 Q14。评审通过所有必要项、没有严重错误和结构问题才算报告通过。未验、未评分、受限不能按通过计。

重复运行时用 `--prompt=v2` 切换候选指令。用 `compare 基准轮次名 候选轮次名` 对比同一个用例，模板路径、输入与评审规则须一致。优先排查 critical_after、regressed 和 lost_checks，不能用其他通过项抵消关键错误。首轮实测前勿将示例指令 v2 认定为更优。

## 客户端操作清单

`数据/工作台.jsonl` 有 14 项。脚本自动执行 W01 和整稿保存重开所涉及的操作。其他检查包括双附件读取、选区限写、人工冲突、修订、撤销、恢复、会话隔离、另存取消、深浅主题、窄窗、成果回访及损坏文件恢复。它们按真实操作逐项记录，不能依据成稿自动推断。

可在一轮中使用 `operation 轮次名 W01` 查看操作，使用 `record 轮次名 W01 记录文件路径` 登记。记录字段为 tester、client、observed、status 和 evidence。status 取通过、失败或受限。evidence 为以“证据/”开头的非空相对文件路径数组。对话回复、编辑器正文、系统另存和外部办公软件表现分别注明。
