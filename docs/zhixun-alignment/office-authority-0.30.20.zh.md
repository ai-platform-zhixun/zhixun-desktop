# 文档工作台 0.30.20 操作权限与结果核对

[English](office-authority-0.30.20.md) | 中文

2026-12-24 本机默认预览更新。F296 仍由 DCE SUPER HARNESS 以 preview.cmd --menu 启动。只替换 dist/dce-super-harness 下的程序，SHA256 与下文整机验收包一致。保留上一版程序。菜单显示后选择 0 退出，未启动个人会话。更新前后及菜单核对后，原 preview/local-data 的文件路径、内容及修改时间摘要一致。启动和数据隔离用例 7 项通过。正式预装、宿主接口和旧版入口不变。

2026-12-24。公共插件 `zhixun-plugin` 分支 `feat/office-dual-host` 提交 `87da980`。先构建双端归档，再从桌面 `1c7bdea2a` 基线制作 Windows RC2 独立候选。构建工作区包含并行改动，备份仅含本次变更。[公共插件验收记录](../../plugin-project/zx-office/docs/verification/OFFICE-AUTHORITY.md) 列出命令及限制。

| 编号 | 归属 | 定位 | 行为与复验 |
| --- | --- | --- | --- |
| K190 | P07 | `src/office-run.ts` OfficeRun | 只读不授予编辑工具。执行前复核权限和参数，保留引述，拦截无依据的操作声明。回放越权调用并比较前后文件 |
| K191 | P08 | `src/word-draft.ts` reviewTools | 受限读取修订、批注和注释。复验两位修订作者及日期、选区总结、批注提问和排版文字保护 |
| K192 | P09 | `src/sheet-authority.ts` sheetAuthority | 快捷路径和模型统一检查权限。复验 B3 定位、A1 保留和 C3 改值 |
| K193 | P10 | `src/office-intent.ts` notesPage | 解释时禁用写入。复验指定页 setNotes，拒绝夹带正文操作 |

路径相对公共插件 plugins/zx-office。四项独立运行，不改变底座、宿主接口和预装版本。升级时核对 GenOffice 按钮原文、工具名和返回结构，复跑 tests/office-authority.test.mjs 及 --office-authority，核验磁盘内容和 Office 只读回读。

Windows 单元 462 项通过。WSL Linux 运行时 6 项通过，覆盖 Windows 跳过的两项。双端归档及单用户 Web 通过，包含仅附件引用纠错、撤权和 Linux 重启后读取三个文件。实际 Windows 编辑器在开启和关闭材料功能时均通过只读越权回放和授权保存。Word 的 MiMo 修订专项在核验原生工具结果后仅向模型提供固定合成明细。核对两位作者和修改前后内容，写入次数为零。Microsoft Office 16.0 只读回读三个合成文件通过。PPT 备注改变前后，整页 XML 保持一致。

RC2 适配插件 SHA256 为 `66ea30de7d79baee9738da6d9b86bf11533c37a2b4e7d81ac8632ec81aebdd49`。独立验收后用于本机默认预览，未发布。生产浏览器连接正式 Linux 后端及员工现场待验。

Windows RC2 隔离安装包 SHA256 为 `8634d5dda817a524ee9bb0104690badf1b8c3c581123d6a7ffdaa4208c0ccd0b`。用 --integrated --skip-key --office-authority 核对实际进程及 app.asar 里的 0.30.20。三端受控回放、实际另存、磁盘 XML、Microsoft Office 16.0 只读复核通过。未发现所测编辑器向非回环地址发起 HTTP 请求。P05 禁装检查通过，包含依赖、运行描述、归档和本地市场。安装包和受控回放并不证明系统一定能夺取键盘焦点。文件框专项确认窗口初始置顶、可见所有者及取消释放，系统前台标志为 false。

npm.cmd run verify:dual -- --office 通过。MiMo 仅使用固定合成任务，在 Windows 和 WSL 单用户 Web 的三个编辑器分别实测原生工具写入、回执和保存。Web 重启后复核通过。联合 --live-write --office 命令出现过 Word 模型请求失败，另一次在 Office 回读阶段检测到并行的 Office 会话而按设计中止。同一归档单独复验 Windows 真实写入通过。随后单独运行 node scripts/verify-web.mjs --compare-home --live-write --office，三类文件实际写入、重启复读和 Microsoft Office 16.0 六份样本只读回读通过。联合真实模型命令未整轮通过。发布前继续监测模型请求稳定性。
