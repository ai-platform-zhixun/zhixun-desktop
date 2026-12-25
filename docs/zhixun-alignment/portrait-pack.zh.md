# P15 · Windows 九维画像打包

[English](portrait-pack.md) | 中文

## 需求评审
开发人员在 RC2 或 main 运行根目录的 Windows pilot 打包命令，一次得到带有组织、员工双概览及九个维度的综合候选。无需再次手工装配。不得修改正式预装、清空预览数据、提交本机照片或切换数据来源。明确指定清单时保留单项验收。缺失或者同版本包内容变化时报告原因并停止，修正本地归档后重试。

## 设计
F304、F305 复用综合清单与独立交付目录。K197、K198 按已验收归档摘要装配人力画像。F303 与 H089 至 H091 的权限和宿主接口保持不变。模型服务和缓存不参与构建。正常开发包优先选择本机头像归档，无照片时使用通用头像。只在独立目录验证，不自动替换桌面快捷方式。

## 实施与验收
先测默认和例外路径、过期包及缺失分区，再接入根命令，核对最终安装程序内客户端、服务端和解读技能。用主分支独立构建和真实桌面预览切换 44 种组合。开发验收不代表员工发布。

## 打包操作

从桌面仓库根目录运行 `pnpm.cmd run package:desktop:win:x64:pilot`。使用现有 Windows x64 离线构建环境。工作区并列放置公共插件工程，或设置 ZHIXUN_PLUGIN_ROOT 和 ZHIXUN_OFFICE_SOURCE。公共办公归档、版本对照报告、已登记抽屉、代码知识和数图离线输入按 [Windows 综合预览](windows-development.zh.md) 准备。

脚本 scripts/package-windows-preview.mjs 从公共插件 plugins/zx-hr-profile/release 读取一个已经验收的本机包。优先选择 zx-hr-profile-0.1.39-portraits.5.tgz，不存在时选择通用头像包 zx-hr-profile-0.1.39.tgz。没有归档时，在公共插件的 zx-hr-profile 目录用已安装依赖运行 `npm.cmd run pack:release --offline`。照片、人员映射、固定快照、安装程序和本机环境文件均不入库。不接入自动刷新，不请求模型或 WeKnora。新机器没有原有数据连接和固定快照时，仅安装客户端无法提供业务数据。

根命令在 apps/desktop/.desktop-build/integrated-* 下生成输入副本、plugins.json 和 environment.json，综合候选为 desktop/DCE SUPER HARNESS.exe。仅验收通过后生成 people-verified.json。归档不符时重新提供与 scripts/zhixun-hr-preview.json 匹配的归档，不能静默降级。升级时先核验新版本 44 种组合和 21 份解读资源，再按实测结果调整摘要及源码提交。保留原进程、快捷方式、local-data 和上次通过的程序，验收后按 F304 单独替换。

## 适用范围

显式指定 DSH_DESKTOP_PLUGINS_MANIFEST 时沿用原单项或自定义流程。标准五插件 Windows 试点通过 `pnpm.cmd run package:desktop:win:x64:pilot:standard` 生成，原 apps/desktop 的 package:win:x64:pilot 及正式预装清单不变。禁止将本机演示候选作为员工包。仅指定交付目录而缺清单时停止。H089 至 H091 的 API、访问权限、缓存范围与异常恢复不变，K197、K198 无新增运行依赖。F304、F305 仅调整根命令装配和校验。恢复标准模式使用显式标准命令，无需改动用户目录。

自动检查用 `node --test scripts/zhixun-alignment/tests/package-windows-preview.spec.ts`。使用验证过的本地 7za 提取成品 app.asar，核对插件身份、客户端、服务端、两个概览、九个维度和技能文件，检查后回收解压副本。运行时页面验收和应用包摘要检查分开记录。

