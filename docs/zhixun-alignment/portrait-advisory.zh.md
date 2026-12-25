# P15 画像解读建议语气

[English](portrait-advisory.md) | 中文

## 实现与继承

公共插件 1f44441，基于 0.1.35 的独立候选 0.1.36-advisory.1。K197 全部十二份技能及二十七个示范使用建议语气。H090 在 src/generation.ts 调用 src/advisory.ts，保留客观记录，拦截定论或命令。覆盖标题、解释、行动和综合个人提示。生成时保留进度，读完整段并校验后再显示，失败可重试一次，仍失败保留画布。按整包更新，不增加权限或跨工作台依赖。F303 与 H091 不变，保留 031 只读连接器。

## 验收

Windows Node 24.22.2 通过 npm.cmd run typecheck、npm.cmd test（115 项）、npm.cmd run pack:release、node scripts/verify-evidence.mjs、node scripts/verify-skill-package.mjs release/zx-hr-profile-0.1.36-advisory.1.tgz。scripts/verify-readings.mjs 使用拟真快照与 MiMo-V2.6-Flash 运行九维和两份综合，成就复测，最终规则重放 11 项通过。语气检查不能替代业务核实。未替换预览，未验收并行分层版本或 Web/Linux，未发布。
