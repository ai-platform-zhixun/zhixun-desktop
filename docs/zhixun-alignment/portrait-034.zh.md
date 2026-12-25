# P15 人力画像九维案例 0.1.34

[English](portrait-034.md) | 中文

## 实现与继承

公共插件 3a8e5d4 继承 f9856c8。K197 各维 skills 目录增加 references/examples.md，合计 27 组虚构案例。H090 通过 src/bridge.mjs 的 readGuide 和正文一起读入并核验，src/generation.ts 保持系统示范与事实来源分离。成就解读侧重任务和最近两项项目，能力约束同月时序及个人评价。界面沿用现有入口。成套更新插件，保留 H091 只读适配器、权限及 F303 预装，缺失或错配停止生成，保留画布。

## 验收

Windows Node 24.22.2 通过 npm.cmd run typecheck、npm.cmd test（107 项）、node scripts/verify-evidence.mjs（32 卡）、npm.cmd run pack:release 和 node scripts/verify-skill-package.mjs release/zx-hr-profile-0.1.34.tgz。成品逐维核对示例及错置拦截。按插件 docs/reading-examples.md 以 MiMo-V2.6-Flash 分批对照旧版、员工五维、集团四维及另一岗位两维。工作投入有数字校验拒绝，复测完成。中性称呼通过输出重放核对。五维达到本次样本标准，成就信息、工作投入、组织结构、组织能力仍有表述或归因限制。样本仅留本机。未替换综合预览，未验收 Web/Linux，未发布。
