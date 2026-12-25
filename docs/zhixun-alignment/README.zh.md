# 智询定制目录

F304 / F305 · [P15 · 九维画像打包](portrait-pack.zh.md) · 根目录 Windows pilot 默认装配九维画像，正式预装不变。

[English](README.md) | 中文

**桌面开发与默认预览**　自 2026-12-23 起，在 `D:/AI_Project_Dev/zhixun-desktop-rebuild` 的 `upgrade/desktop-web-rc2-20261222` 分支开发 DSH 0.3.0-rc.2。0.2.2-rc.5 只供回滚和对照。

桌面默认入口 `DCE SUPER HARNESS` 以正常窗口运行新版 `preview.cmd --menu`。回车或 1 启动新版 Windows Desktop，2 需输入 RESET 确认后才备份并清空预览数据再启动，0 取消。仅显式要求跳过菜单时使用 `preview.cmd --direct`。回滚时先完整退出，再打开 `智询 0.2.2-rc.5 回滚与对照` 并选择 1。退出后打开默认快捷方式并按回车返回 RC2。两版的 `dist/dce-super-harness/preview/local-data` 各自独立。不会自动复制旧会话、设置或员工 Key。

**统一台账 · 2026-12-24**　62 个主项，565 条明细，893 个双向关联。底座 F001–F297，插件 K001–K183，宿主 H001–H085。原有 512 条、RC2 新增 31 条、公共办公新增 22 条。不同版本的记录可以一起检索，生效范围和验收结果须按版本判断。 [编号迁移与核查](maintenance.zh.md)

正式预装 0.21.8、RC2 冻结开发 0.30.0 和公共办公开发候选分别核对。 [0.30.16 双端构建](office-dual-0.30.16.zh.md) · [0.30.17 独立构建](office-independent-0.30.17.zh.md) · [验收后清理](office-retention.zh.md)

查智询相对原生 DSH 改过什么、源码在哪里、哪些版本验证过，以及下次改动要同步哪些记录。 2026-12-22 首次登记以已提交版本为参照，未提交工作另列。

**先按问题选清单。** [底座定制清单](base-customizations.zh.md)、[插件能力清单](plugin-capabilities.zh.md)和[宿主接口清单](host-interfaces.zh.md)对应三个问题。底座做了什么，插件补充什么，二者通过什么接口连接。先查明细，再用原编号查需求、版本和验收。

## 从问题进入

| 想知道什么 | 从哪里查 |
| --- | --- |
| 通用插件管理是否真的关了 | 查底座 F010 至 F014、F085 和 F086，再看 K017、K018 及 H044 至 H053 的企业市场替代路径 |
| 员工使用的功能改了什么 | [功能索引](product-capabilities.zh.md)，按名称、现象或编号搜索 |
| 当时解决什么问题、涉及哪些文件 | [定制台账](customization-ledger.yaml)，搜索编号或仓库相对路径，再看同一条目的需求、行为、来源和复验要求 |
| 具体哪个文件相对官方新增、修改或缺失 | [原版差异](upstream-diff.json)，固定在采集提交，按路径反查台账 |
| 哪些是开发中版本，哪些在安装清单里 | [版本、覆盖范围和未决差异](versions.zh.md)，含 12 个插件目录及预览阻碍 |
| 为什么桌面有、网页没有 | [跨端能力对照](parity-cases.zh.md)，按同一员工场景拆分宿主和后端责任 |
| 插件能否独立运行、依赖谁 | [插件装配与接口边界](plugin-contracts.zh.md)与[工作台生命周期](https://github.com/ai-platform-zhixun/zhixun-desktop/blob/main/docs/zhixun-workbench-lifecycle.md) |
| 哪些实际通过了 | [验收记录](verification.zh.md)，区分历史证据、当前采集、候选包和上线结果 |
| 新增、修改、退役时怎么登记 | [维护约定与核查命令](maintenance.zh.md) |
| 新版改了什么，如何比对 | [桌面升级记录](desktop-rc2.zh.md) · [下一轮复核](upgrade-runbook.zh.md) |

## 两种查法

**从用户问题查。** 例如“为什么文档对话在主聊历史里找不到”。先查 A05 工作区及历史过滤，再看 P07 文件回访与 [办公会话规则](../../plugin-project/zx-office/docs/architecture/CONVERSATIONS.md)。用文件名和关键词搜索，核对结果回到对应编辑器与原件。主聊产生的文件还要保留原会话归属。文件不可访问时不能用同名文件替代。

**从源码查。** 例如修改 `packages/client/ui-chat/src/client/apply.ts`，在台账查到 A03，再核对关联的工作区、持久化和 Web 历史。PowerShell 在桌面仓库根目录运行以下命令，已有 Node 24 和仓库锁定的 js-yaml 即可。

```powershell
node -e "const fs=require('node:fs'),yaml=require('js-yaml');const q=process.argv[1];const list=yaml.load(fs.readFileSync('docs/zhixun-alignment/customization-ledger.yaml','utf8')).entries;const hits=list.filter(x=>JSON.stringify(x).includes(q));for(const x of hits)console.log(x.id,x.title,x.behavior,x.evidence);if(!hits.length)process.exitCode=1" "packages/client/ui-chat/src/client/apply.ts"
```

也可以用 `rg -n 'A03|会话|ui-chat/src/client/apply.ts' docs/zhixun-alignment`。关键词未命中时再查父目录、包名及模块文档。缺少登记时先补依据，不能据此判定功能不存在。

## 目录职责

台账是编号和路径的权威记录，模块文档是业务规则的权威记录。A 为员工入口，B 为办公基础，C 为智能执行，D 为桌面治理，P 为插件，W 为网页，S 为企业服务，T 为工程支撑，U 为采集时的开发增量。首次共 62 项，包含支撑项和增量，不能换算成已交付功能数。Web 的 Java 服务、桌面 Host、企业治理服务分别记录。

重大方向由用户决定。定制台账中的建议、测试文件存在和历史方案都不授予开发、迁移、数据恢复或正式发布权限。
