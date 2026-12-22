# 智询技能管理插件

- 基线来自 MichengAI/dsh-skills-manager `1.5.7`，提交 `fec8c690a900631db0a5cfa10faae18dbbe826ca`。保留 Apache 2.0 许可证和上游来源说明。
- 开发使用 Node.js 24。`src/index.ts`、`src/client.ts` 和 `src/assets/` 是维护入口。运行 `npm run verify` 检查 `dist/` 生成的运行产物、插件功能和干净目录打包。
- 此副本在宿主工程的 `plugin-project/` 下开发。开发期 Office 依赖通过 `link:../../packages/skill/skill-office` 解析到同一工程，发行时仍要求宿主提供 `0.2.2-rc.5`。先按宿主工程说明完成依赖准备和宿主库构建，插件依赖已缓存时在本目录运行 `pnpm install --offline --frozen-lockfile`。
- 在 PowerShell 7 运行 `./scripts/pack-release.ps1`，将技能管理器和锁定的 `fflate` 归档离线生成到 `release/`。依赖归档先复制本地 pnpm 储存的包文件，使每个路径都成为普通文件。用 `node --test test/pack-fflate.test.mjs` 校验依赖归档。生成后的制品需随桌面载荷重新计算校验值。
- 源码和 tgz 在本目录独立维护。统一预装清单位于智询宿主的 `apps/desktop/config/windows-packaging/pilot-preinstalled-plugins.json`。
- 基础办公客户端用 `npm --offline run build:office` 构建，执行 `node --test test/office-baseline.test.mjs`。Office、Word、Excel、PowerPoint 仅供模型调用，员工界面、手动调用和管理接口不公开这些内置项。业务技能由后台按可见范围分发，不放入桌面包。详见 `README.zhixun.md`。
- 兼容构建保留原有随包通用技能，`npm --offline run verify` 验证兼容路径。宿主标准模式应禁用工作区和其他用户目录的原生文件技能发现。
- 设置的技能页以搜索、添加和分组列表为主。通用技能在个人技能之前，显示安装后实际载入库中的数量。主界面与设置的技能条目复用详情面板。检索与导入页仅在展开来源或提交搜索后读取本机 Agent 的技能。校验检查文件、附件路径和调用声明。
- 通用技能分类由 `src/library-catalog.ts` 统一维护，首页和设置复用。个人技能沿用用户自建分类。验证分类、搜索、启停和在对话中使用的联动。
- 编辑器和对话工具 `create_skill` 共用个人库的写入和重名校验。通用库只分发实际承担工作流程的技能。升级时只归档能识别为旧版原始随包内容的已退役技能。
- 详情的「在对话中使用」通过宿主工作区服务将可手动调用的技能带入草稿。保留原草稿，由用户发送。验证主界面和设置的入口、禁用时的状态和实际聊天加载。
- 通用技能源码位于 `src/assets/library/general`，构建时和附件一同复制到 `dist/assets/library/general`。更新已分发的正文时，同时在 `src/desktop-library.ts` 登记已发布旧正文的 LF 归一化 SHA-256，并验证原样旧版可升级、本地编辑与启停设置可保留。通过桌面安装产物验证两处入口、通用技能启停、个人回收和原生调用。运行时保持本地读取与复制。
- 技能图标 ID 和分组维护在 `src/skill-icons.ts`。开发者用 `node scripts/skill-icon.mjs --list` 查看可选图标，用 `node scripts/skill-icon.mjs <SKILL.md 路径>` 为技能包选图标。通用技能随包分发，个人技能通过设置修改图标。
- 智询桌面的 `DSH_ZHIXUN_SKILLS_DIR` 指向安装目录下的 `local-data/skills`。保留独立的通用和个人目录。C 盘的 Agent 技能只在员工使用「检索与导入」时读取，成功安装的副本存入智询技能库。
