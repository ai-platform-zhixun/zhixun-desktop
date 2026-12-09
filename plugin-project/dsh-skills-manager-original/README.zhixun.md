# 智询技能管理

适配智询 Windows x64 桌面版及 DSH `0.2.2-rc.5` Web 宿主。插件通过 `cordis.patch.yml` 注册服务端与 Web 客户端入口，提供 `create_skill` 工具。本机技能检索、安装和执行均无需业务网络。新建、导入和回收操作使用智询技能数据目录，通用技能的可用能力由桌面运行环境提供。

主界面「插件 · 技能」的技能页展示通用技能和个人技能，可按分类筛选、搜索、启用或停用。「管理技能」提供新建、导入和回收站，沿用「设置 → 技能」的个人技能库和操作。通用技能按办公管理、文档与演示、数据与表格展示，个人技能沿用自建分类。资源页缺席的宿主使用独立「技能」入口及已保存的入口位置。

基础版随包提供 22 个通用技能，分为办公管理 7 项、文档与演示 8 项、数据与表格 7 项。新增工作流包括证据评价、里程碑计划、团队沟通、制度流程、交付检查、批量转换、结构化报告、离线 HTML、数据质量、表格清洗与合并、指标差异拆解和测试数据生成。表格流程处理本地 Excel 或 CSV，通过随包的 Python 环境生成结果。

在「设置 → 技能 → 检索与导入」下展开本机 Agent 来源或搜索技能。「校验技能」检查技能声明、文件及附件路径。「导入个人库」复制正文和附件。同名技能保留现有副本，来源文件保持原样。对话的 `/` 菜单和模型均从智询库加载技能。

桌面版把技能放在程序目录下的 `local-data/skills`，其中 `general` 保存通用技能，`personal` 保存个人技能。个人技能卸载后可在设置的回收站恢复。预览使用安装包旁的 `preview/local-data`，与正式安装数据独立。

「插件 · 技能」的技能页将企业可安装项与通用技能、个人技能放在同一个目录。安装后的企业技能进入个人技能库，可在同页打开、启停、使用或移入回收站。会话技能目录随安装和卸载刷新。

点击技能条目可以查看完整正文、`SKILL.md` 原文和附件清单。「校验结果」展示技能文件、附件路径、模型调用和手动调用。安装个人技能前可查看来源声明，安装后可查看实际生效的权限。

技能详情底部的「关闭」和「在对话中使用」等高对齐。「在对话中使用」把可手动调用的技能带到当前或最近的工作区的新会话草稿中。已有草稿会保留，用户补充任务后发送。停用技能可在详情内重新启用。

可在设置中手动新建，也可在对话中让智询把某项工作流程保存成个人技能，由 `create_skill` 按权限写入同一个个人库。升级时，旧版随包且内容未修改的「技能创建助手」从通用库移到 `skills/.retired-general-*` 备份。

开发者可在 `src/assets/library/general/` 下为每个通用技能建立独立目录。技能目录使用标准 `SKILL.md`，附属资源放在同一目录内。Office 技能由桌面运行时提供资源，启动时写入通用库。

在插件目录使用 Node.js 24 和 PowerShell 7 运行以下命令。`scripts/build.mjs` 将服务端、客户端和静态资源生成到 `dist/`。制品存放在 `release/`，其中技能管理器包与本地 `fflate` 依赖包一同交给桌面预装清单。

```powershell
npm run verify
node --test test/pack-fflate.test.mjs
./scripts/pack-release.ps1
```

员工在新建个人技能时可搜索 72 个内置图标，也可上传 PNG、JPEG 或 WebP 图片。已有个人技能可点击详情底部的「更换图标」，设置列表的「更多」中也有同一入口。按内容匹配会参考技能名称和简介。

制作技能包时，在插件源码目录用 Node.js 24 运行下方命令。选图结果会保存在 `SKILL.md` 的 `zhixun-icon` 字段里，随技能包分发。传入 `auto` 可恢复按内容匹配。

```powershell
node scripts/build.mjs
node scripts/skill-icon.mjs --list
node scripts/skill-icon.mjs src/assets/library/general/meeting-notes/SKILL.md
node scripts/skill-icon.mjs src/assets/library/general/material-check/SKILL.md checklist
```

基于 MichengAI 的 dsh-skills-manager 1.5.7，遵循 Apache License 2.0。
