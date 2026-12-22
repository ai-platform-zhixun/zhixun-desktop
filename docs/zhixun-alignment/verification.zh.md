# 核查与验收记录

[English](verification.md) | 中文

本页保留历史依据。新版的版本边界、复核命令和待验收项见[桌面 0.3.0-rc.2 升级记录](desktop-rc2.zh.md)。

[总目录](README.zh.md) · [版本](versions.zh.md) · [跨端用例](parity-cases.zh.md)

## 2026-12-22 定制盘点

**三张清单核查。** 62 项对应底座 284 条、插件 155 条、宿主及配套接口 73 条，共 512 条明细、769 个双向关联。试点覆盖文件展开 69 个字段，其中 26 个为组件 disabled 值。另核对个人可写范围和远程受管动作。内存样例分别删关联、加未知编号、翻转开关、漏白名单行、错挂接口和改写拒绝前缀，六例均被拒绝。复验见[维护约定](maintenance.zh.md)。此结果只说明所列范围的静态一致性，未运行新版、安装包、双端联调或生产权限测试。

| 范围 | 证据与当前结论 | 仍需确认 |
| --- | --- | --- |
| 桌面文件级核查 | 旧官方 Git 树与 本次基准 的 607 个差异路径登记到主查组，另核对插件目录、包声明、预装版本和未提交路径 | 文件级定位未验证所有业务语义。尤其是存储、权限、测试快照缺项和编译产物 |
| D03 整合预览 | 盘点前执行整合清单装配，工作台抽屉 0.1.13 与锁定 0.1.12 不一致，在版本检查处停止。办公存在独立差异 | 未生成可验收的全量预览，未修订版本。以签名制品及终端实测重新确认 |
| U01、U06 办公 | 本机开发记录 `plugin-project/zx-office/docs/verification/OFFICE-DUAL-RUNTIME.md` 含 Windows 候选 0.29.54 和分阶段 Linux 试验。单列于工作区 | 未覆盖全部文档操作，不能据此推定 Web 生产或当前桌面全量版本已通过 |
| S01 至 S05 | 核对治理服务源码、协议和控制台说明，定位 66 个源文件 | 未连接真实服务，未验证现场权限、制品或终端回执 |
| P01 至 P14 | 12 个源码目录、两份市场源码共用制品、办公多个功能共用一包，见[插件关系](plugin-contracts.zh.md) | 无公共插件双宿主整链路通过结论，选装与实际部署按环境核实 |

## 复用的历史证据

以下来自[此前对齐核查](https://github.com/ai-platform-zhixun/zhixun-desktop/blob/alignment/web-release-0.0.1-20261222/docs/zhixun-alignment/baselines.md)。本轮未重跑业务回归，也未升级客户端。

| 对象 | 已记录结果 | 不可外推的范围 |
| --- | --- | --- |
| Web c9d271c · Windows | DSH 25,980 项校验和补丁重放通过，主站和 SDK 测试 575 项通过，类型检查与 Vite 构建通过。曾有并行端口提示，串行复测通过 | 不代表实际 Chrome 86 或 Linux 生产后端通过 |
| W01、W04、W06 · Chrome 159 | 本地构建配合模拟接口验证身份、个人记忆、会话分支 | 只覆盖对应脚本中的合成场景 |
| 桌面 首次对齐基准 所在工作区 | ui-chat 三个测试文件 241 项通过 | 未在 本次基准 的完整安装包上复测，不代替员工现场验收 |
| 办公专业场景 | [文档总验收](../../plugin-project/zx-office/docs/verification/OFFICE-VERIFICATION.md)、[文件回访](../../plugin-project/zx-office/docs/verification/OFFICE-CONVERSATIONS.md)、[Word 试点](../../plugin-project/zx-office/docs/verification/WORD-PILOT.md)、[Excel 评测](../../plugin-project/zx-office/docs/verification/EXCEL-EVALUATION.md) | 各文档按实际记录的包、软件、数据和分支判断，不把单项结果合并为全量发布 |

## 后续新增记录

每批按编号追加日期、关联需求、仓库和提交、制品版本与摘要、宿主与后端、测试身份类别、使用的合成样本、操作、期望、实测、恢复结果、证据位置和未覆盖项。复测追加新记录，保留失败结论及适用版本。敏感材料、完整日志、用户数据和原始截图只留在受控本地目录。
