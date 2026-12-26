# Windows 测试安装包保留规则

目的为限制每轮验收新增的磁盘占用，同时保证当前版能重测、上一版能回滚、历史验收能按引用复现。打包冒烟、打开预览和失败退出都不足以证明业务验收通过。

## 执行范围

- 文档工作台的 desktop-test.mjs 成功退出后处理版本候选包和指定的独立集成测试包。--published 不参与。
- 数据治理的 desktop.mjs 完成预览验收后处理 governance 数字版本。代码知识的 verify-installer-runtime.mjs 通过运行时探针后处理 zx-code-workbench-candidate 版本目录。
- 各系列独立保留最新已验收版本的一份安装包和一个能复验摘要的较早版本。同版本优先保留最近登记的成功包，重验旧版后也执行清理。保留有明确引用的包。缺少可用回滚点时暂停淘汰。正式交付、专用回滚、未知位置和没有成功回执的历史包保留原状。
- 综合预览整机验收成功、退出隔离预览并按摘要切换默认程序后，用 `node --import tsx scripts/zhixun-development-preview.mjs --accept` 追加同一候选目录与验收记录中的 SHA-256。入口复核默认程序、候选包和综合清单再登记并清理。此系列以实际切换的程序为当前版，上一份已登记且内容不同的可用安装包为回滚版。

## 保留依据

只处理下表目录中的 `DCE SUPER HARNESS.exe`。数字版本按数值排序，同版本变体只有符合保留条件时才保留。各行分别计算。

| 验收入口 | 测试目录 |
| --- | --- |
| 办公候选 | `apps/desktop/.desktop-build/zx-office-主.次.修/unsigned-artifacts` |
| 办公集成 | `AI_Project_Dev/dist/employee-word-数字`，含 `-verified` 和 `-final` |
| 办公对话框集成 | `AI_Project_Dev/dist/office-dialog-数字` |
| 数据治理 | `apps/desktop/.desktop-build/governance-数字/delivery` |
| 代码知识 | `dist/zx-code-workbench-candidate-主.次.修` |
| Windows 综合预览整机验收 | `apps/desktop/.desktop-build/独立候选目录/desktop`，须有综合清单且候选摘要与默认菜单程序一致 |

验收成功后在安装包旁记录 `.zhixun-accepted.json`，绑定绝对路径、目录与文件身份和 SHA-256。仅清理同一系列中曾通过验收且仍匹配记录的旧包。验收记录、清单、插件包和用户文件原地保留。

额外回滚或跨仓使用的包，在安装包旁放置空文件 `.keep`，或在 `apps/desktop/.desktop-build/installer-pins.txt` 每行写一个完整测试目录名或完整 SHA-256。移除固定标记后下次验收重新判断。也会保护当前插件版本、预装版本和可识别的文本引用。

清理使用本机 `rg` 核对客户端源码及文档、验收脚本和清单、服务端文档、本机智询设计及开发交付目录等位置中的目录名或完整摘要。生成缓存、构建目录、依赖和本地用户数据跳过。仅存在于聊天、二进制附件或其他位置的引用请用 `.keep` 固定。引用核对失败、链接、活动进程、残留验收预览或安装包被替换时保留相关文件，清理失败不改变验收结论。

## 实施与验证

1. 用临时目录模拟连续三次验收和保护条件，验证不会误删其他目录和用户文件。
2. 在验收结束且清理预览后，复核安装包 SHA-256，写入本机验收记录。删除前复查目录、文件身份、引用和占用，仅删除合格的旧版 EXE。
3. 在客户端根目录运行 `pnpm exec vitest run apps/desktop/tests/installer-retention.spec.ts apps/desktop/tests/pilot-cleanup.spec.ts apps/desktop/tests/package-target-stages.spec.ts`。核对已有打包、验收退出和失败保护。

F245、F317 · 2026-12-26 · Windows 本机隔离验证覆盖同版本变体、旧版复测、占用、引用、固定项、回滚损坏、综合候选未切换时拒绝登记。打包中间目录由原构建清理负责。插件功能和宿主接口无变更，本轮未切换实际默认预览。

办公分段构建清理（U04、F294）在登记和回收时核对标记文件的设备、文件编号、创建与变更时间、写入时间和大小。对不超过 1 MiB 的文件再比对 SHA256。发现替换、状态无法确认或路径变化时保留构建目录。此项不改变安装包的保留数量。
