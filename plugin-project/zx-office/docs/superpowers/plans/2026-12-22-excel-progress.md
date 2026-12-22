# Excel 所内报送与制图 Implementation Plan

**Goal** 在现有工作簿内从任务报送附件生成可追溯明细、公式汇总和可编辑图表。

**Architecture** 沿用附件读取、命令写入、原生图与保存日志。本人指令决定写入和图表范围，本机核验整批资料。

**Tech Stack** Node 24、TypeScript、GenOffice、Univer、桌面配套 Python、Microsoft Excel。

**Spec** [Excel PRD](../../sheets/EXCEL-PRD.md) 与 [执行设计](../../architecture/SHEETS-AND-SLIDES.md)。

1. 在 tests/task-summary.test.mjs 和 office-run 测试中证明现状无法一次授权、核对和生成。补充异常与只读用例。
2. 在 sheet-authority、office-run、sheet-source-tools 中限定工具和意图。task-summary 生成两表计划，沿用 sheets-source-core 与 sheets-sources 原生写入，核验后制图。失败时检查部分回执并撤销。
3. 用配套 Python 构造合成样本，验证异序、漏项、重复、取消、异常状态和零分母。独立比对每行与图表引用。
4. 跑 npm.cmd test、离线打包和隔离原生测试，再以真实客户端和模型执行建表、汇总制图、改数、另存重开。用 Excel 复算和修改验证。按实测区分覆盖范围，未通过项不标验收。

5. 按用户追加方向，人力培训改为主验收。先测同名、重复、归属矛盾，再加按工号的公式跟踪。以 500 人、1,500 条培训数据核验每行、每人和总计，重验修改、打印与图表。
