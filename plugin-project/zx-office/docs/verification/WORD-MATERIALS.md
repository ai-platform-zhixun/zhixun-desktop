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
node scripts/desktop-test.mjs --integrated --live --word-oss --attachments --template=open-source-review --case=F01 --word-turn-ms=900000
```

## 读取和模型输入

| 路径 | 实测结果 |
| --- | --- |
| 自动化 | 插件 144 项、专项 10 项通过。含 7 项[多文件与模型预算测试](../../tests/word-materials.test.mjs)，覆盖边界、恢复、同名、去重、原子添加、只读问答、历史隔离、转义成本与窗口不足 |
| Windows 编辑器 | 0.31.912 在模板中心预览封皮、翻页、从模板新建、另存、重开和再次新建通过。母版 9 页预览和 13 张可编辑表格。8.5 万字符附件加入成功。重复内容只保留一份，超出 4 MiB 的混合批次及超出 12 万字符的文件均被拒绝，旧附件仍在，后续添加成功，正文未变 |
| 纪要回归 | 0.31.911 的共用读取路径通过 E01、C02、B02、D03 回放。原件保留、单次采用、撤销、另存和恢复通过 |
| 真实模型桥 | 使用 [M4 合成安全核查单](../../tests/word/templates/open-source-review/数据/材料/M4.txt) 构造 89,801 字符长文，另加一份限制意见。MiMo V2.6 Flash 识别中段 SIM-07 尚未关闭、末尾更正 QZ613 和仅限乙区离线演练、不得上线。修正后连续两次通过 |

初次试验中模型误把字符位置当成缺件。取消位置输出后，仍出现根据跳号推断归档不全的问题。最终仅本地排序使用位置，命中相关段落时不再用无关流水填满上下文，并明确选段间断不证明原件缺失。[长文用例](../../tests/word/evaluator/long-review.mjs)检查关键事实和误报。

## 适用范围

保留隔离开关。程序代选文件不覆盖员工手工操作系统对话框。当前未验证企业内网模型、超大扫描件识别和任意复杂 Word 附件。关键词筛选有漏召回风险，长材料实测只证明该组信息可达。上会前仍需核对已填结论、审议边界和原始审查意见。
