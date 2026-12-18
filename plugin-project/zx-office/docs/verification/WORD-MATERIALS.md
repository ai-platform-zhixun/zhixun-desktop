# Word 多文件写作验收

2026 年 12 月 19 日，Windows x64 隔离试点。对应[实施方案](../word/WORD-MATERIALS.md)。使用既有离线依赖、合成测试集和开发用 MiMo，未向模型发送企业原件。

## 可复现步骤

从 `plugin-project/zx-office` 执行，使用 Node.js 24.22.2、Python 3 和项目已经锁定的依赖。依赖和原生引擎的准备方法见[项目说明](../../README.md)。本改动不新增依赖。

```powershell
npm.cmd test
py -3 -B tests/word/templates/open-source-review/测试.py
node scripts/home-test.mjs --open-source-review --word-evidence
node scripts/home-test.mjs --word-evidence
```

真实模型测试仅在获准的合成验收环境运行。桌面测试使用已核对摘要的隔离安装包，设置 `ZX_OFFICE_TEST_DIR` 和 `ZX_OFFICE_TEST_SHA256`。模板用例使用自动选择器，附件通过编辑器拖放进入。

```powershell
node scripts/assessment-context-test.mjs --live
node scripts/desktop-test.mjs --integrated --live --word-oss --attachments --template=open-source-review --case=LONG-REVIEW
node scripts/desktop-test.mjs --integrated --live --word-oss --attachments --template=open-source-review --case=LONG-WRITE
node scripts/desktop-test.mjs --integrated --live --word-oss --attachments --template=open-source-review --case=F01 --word-turn-ms=900000
```

## 读取和模型输入

| 路径 | 实测结果 |
| --- | --- |
| 自动化 | 插件 147 项、专项 10 项通过。含 10 项[多文件与模型预算测试](../../tests/word-materials.test.mjs)，覆盖边界、恢复、同名、去重、原子添加、只读问答、历史隔离、转义成本与窗口不足 |
| Windows 编辑器 | 0.31.912 和 0.31.914 在模板中心预览封皮、翻页、从模板新建、另存、重开和再次新建通过。母版 9 页预览和 13 张可编辑表格。8.5 万字符附件加入成功。重复内容只保留一份，超出 4 MiB 的混合批次及超出 12 万字符的文件均被拒绝，旧附件仍在，后续添加成功，正文未变 |
| 纪要回归 | 0.31.911 和 0.31.914 的共用读取路径通过 E01、C02、B02、D03 回放。原件保留、单次采用、撤销、另存和恢复通过 |
| 真实模型桥 | 使用 [M4 合成安全核查单](../../tests/word/templates/open-source-review/数据/材料/M4.txt) 构造 89,801 字符长文，另加一份限制意见。MiMo V2.6 Flash 识别中段 SIM-07 尚未关闭、末尾更正 QZ613 和仅限乙区离线演练、不得上线。修正后连续两次通过 |

初次试验中模型误把字符位置当成缺件。取消位置输出后，仍出现根据跳号推断归档不全的问题。最终仅本地排序使用位置，命中相关段落时不再用无关流水填满上下文，并明确选段间断不证明原件缺失。[长文用例](../../tests/word/evaluator/long-review.mjs)检查关键事实和误报。

## Windows 真实模型

- 0.31.912 和 0.31.913 通过 LONG-REVIEW。编辑器收到两份材料，本轮对话未内联长文、未载入历史、写入工具为零。答复说明仅核对选段，三个关键信息均正确。编辑区文字与原件 SHA-256 不变。首次自动选择器因临时文件位置受限未能打开，第二次未观察到两张卡片。将样本放入专用验收目录，并等待会话可用后完成复测。
- 0.31.911 的 F01 使用既有七份附件，第二次请求后返回模型错误，未生成文件。记录为失败。旧错误信息不能确定是否达到输出上限。0.31.913 在模型未提供默认输出上限时按窗口预留，区分截断与未返回字段。两类情况的模拟测试均确认不写入。
- 0.31.913 的 F01 在 770.75 秒返回输出达到上限，未提交编辑。0.31.914 将每个业务组拆为较小请求，截断时只拆受影响的部分。模拟截断测试验证不重跑成功分支、不覆写同批其他字段、最多拆两层及失败时不写入。
- 0.31.913 的 LONG-WRITE 首次测试在文件生成后仍显示未保存，未通过重开验收。模型把目录权限结果外推为敏感数据场景已验证，核稿未通过。复测等待自动分页稳定，输入要求明确逐项区分实测与待核。安全表更新 4 格，其他 12 表不变，另存重开表格比对一致。Word 16.0 在副本中更新目录、重分页并试改单元格，9 页、13 表、1 个目录、1 个页脚域。原件 SHA-256 为 `0485f0dcba5cfa458e23efab184090a78defcd02b0892af670a9fafe7c76cd30`，检查前后一致。该次用例依赖具体指令，不能证明任意指令均无错误。
- 构建期间并发运行插件测试，曾出现一次原生编辑器输入探针未读到刚输入的文字。相同测试串行执行和后续默认方式复跑均通过。

## 适用范围

保留隔离开关。程序代选文件不覆盖员工手工操作系统对话框。当前未验证企业内网模型、超大扫描件识别和任意复杂 Word 附件。关键词筛选有漏召回风险，长材料实测只证明该组信息可达。上会前仍需核对已填结论、审议边界和原始审查意见。
