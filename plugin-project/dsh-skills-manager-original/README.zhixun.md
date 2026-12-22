# 智询技能管理

适配智询 Windows x64 桌面版及 DSH `0.2.2-rc.5` Web 宿主。插件通过 `cordis.patch.yml` 注册服务端与 Web 客户端入口，提供 `create_skill` 工具。本机技能检索、安装和执行均无需业务网络。新建、导入和回收操作使用智询技能数据目录，通用技能的可用能力由桌面运行环境提供。

主界面「插件 · 技能」的技能页展示通用技能和个人技能，可按分类筛选、搜索、启用或停用。「管理技能」提供新建、导入和回收站，沿用「设置 → 技能」的个人技能库和操作。通用技能按办公管理、文档与演示、数据与表格展示，个人技能沿用自建分类。资源页缺席的宿主使用独立「技能」入口及已保存的入口位置。

## 基础办公客户端

基础办公构建将原有 22 项按使用场景拆分。新建配置时通用库和个人库为空。Office 总入口、Word、Excel、PowerPoint 由宿主从应用包的 `@deepseek-ai/dsh-skill-office/assets` 直接加载，模型可按任务调用，员工列表、搜索与手动调用入口隐藏。早期版本的 `skills/.office-runtime-v1` 缓存及旧通用库中的同名 Office 文件留在磁盘上，不覆盖随包正文。旧版其他通用条目及个人文件不会被批量删除。

首页输入框上方提供创作文档、研读资料、分析数据、制作 PPT 和整理会议。选中场景后，下一条消息会加载对应的随包工作流。场景复用 4 项原生 Office 技能及 12 项办公技能，员工技能库隐藏这些内置条目。后台上架决定员工实际可见的选装项。

使用 Node.js 24 和 PowerShell 7，在已完成宿主依赖准备的插件目录执行以下离线检查。首次准备插件依赖可运行 `pnpm install --offline --frozen-lockfile`。

```powershell
npm --offline run build:office
node --test test/office-baseline.test.mjs
npm --offline run verify
```

产物位于 `release/office-baseline`。技能管理器使用独立版本 v0.1.3，兼容构建保留 v0.1.0。桌面装配前在本目录设置下列变量，再执行宿主已有的 Windows 打包流程，使用独立目标目录。指定的插件归档和预装清单须来自同一次构建。

```powershell
$release = (Resolve-Path ./release/office-baseline).Path
$env:DSH_DESKTOP_PLUGINS_MANIFEST = Join-Path $release 'plugins.json'
$env:DSH_DESKTOP_OFFICE_SKILLS_ARCHIVE = Join-Path $release 'michengai-dsh-skills-manager-0.1.3.tgz'
```

`approved-resources.json` 指向 `common/`，仅供隔离验收的 zhixun-test 组织使用。构建没有发布动作。正式发布前复核组织、部门与版本。`specialist/` 不在此清单内。新增或调整分类时同步更新 `scripts/build-office-baseline.mjs`，避免未分类文件进入制品。

脚本从进程参数指定的员工目录中匹配唯一在职员工，用其身份和部门进行模拟。隔离服务器使用随机本机端口和临时凭据，测试结束即清理。真实登录与后台在线状态需要另行验证。将 `$env:ZHIXUN_TEST_MEMBER` 设为验收员工姓名并在插件目录执行，工作区下的两个仓库须已准备依赖。

```powershell
$desktop = (Resolve-Path ../..).Path
$server = (Resolve-Path ../../../zhixun-server).Path
$green = (Resolve-Path ../../../dist/dce-super-harness/office-skills-20261212/Green).Path
$members = Join-Path $server '.local/desktop-pro/desktop-pro-state.json'
node scripts/smoke-office-client.mjs $green $desktop $server $members $env:ZHIXUN_TEST_MEMBER $env:TEMP
& "$green/resources/runtime/primary-runtime/dependencies/python/python.exe" -I -B test/office-roundtrip.py -v
```

预期看到 4 项原生模型工作流及批量文档转换测试项安装、卸载校验通过。员工库中隐藏内置的 Word 和会议工作流。中文样例测试用随包 Python 写入、重新打开并核对 Excel 台账、Word 周报和 PowerPoint 汇报。公式重算和 PDF 转换另由宿主 `smoke-packaged-runtime.ts` 检查。

## 技能使用与兼容构建

在「设置 → 技能 → 检索与导入」下展开本机 Agent 来源或搜索技能。「校验技能」检查技能声明、文件及附件路径。「导入个人库」复制正文和附件。同名技能保留现有副本，来源文件保持原样。对话的 `/` 菜单和模型均从智询库加载技能。

桌面版把技能放在程序目录下的 `local-data/skills`，其中 `general` 保存通用技能，`personal` 保存个人技能。个人技能卸载后可在设置的回收站恢复。预览使用安装包旁的 `preview/local-data`，与正式安装数据独立。

「插件 · 技能」的技能页将企业可安装项与通用技能、个人技能放在同一个目录。安装后的企业技能进入个人技能库，可在同页打开、启停、使用或移入回收站。会话技能目录随安装和卸载刷新。

点击技能条目可以查看完整正文、`SKILL.md` 原文和附件清单。「校验结果」展示技能文件、附件路径、模型调用和手动调用。安装个人技能前可查看来源声明，安装后可查看实际生效的权限。

技能详情底部的「关闭」和「在对话中使用」等高对齐。「在对话中使用」把可手动调用的技能带到当前或最近的工作区的新会话草稿中。已有草稿会保留，用户补充任务后发送。停用技能可在详情内重新启用。

可在设置中手动新建，也可在对话中让智询把某项工作流程保存成个人技能，由 `create_skill` 按权限写入同一个个人库。升级时，旧版随包且内容未修改的「技能创建助手」从通用库移到 `skills/.retired-general-*` 备份。

开发者可在 `src/assets/library/general/` 下为每个通用技能建立独立目录。技能目录使用标准 `SKILL.md`。兼容构建保留原有随包技能和附件，启动时将 Office 技能写入通用库。基础办公构建的后台候选项当前仅接受单一 `SKILL.md`。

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
