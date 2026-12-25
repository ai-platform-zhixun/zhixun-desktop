# P15 人力画像解读技能 0.1.33

[English](portrait-033.md) | 中文

## 范围与升级

公共插件 f9856c8 继承 0ebbb80。K197 独立打包九个维度和三份综合指南。src/generation.ts 只在生成解读时由工作台选择，维度与卡片冲突即停止，跨维按证据去重。普通查数、换图、单独建议、面谈及报告不读取技能。H090 由 scripts/build.mjs 记录摘要，src/bridge.mjs 的 readGuide 校验名称、正文和摘要，失败保留图表，提示检查插件。输出额度耗尽共用一次受限重试，取消不重试。成套升级插件，沿用 H091 只读连接器，不增加权限，不变更 F303 底座预装。

## 验收

Windows RC2、Node 24.22.2。npm.cmd run typecheck、npm.cmd test（102 项）、node scripts/verify-evidence.mjs（32 卡）和 npm.cmd run pack:release 通过。按插件 docs/skill-routing.md 配置拟真环境，执行 node scripts/verify-skill-package.mjs release/zx-hr-profile-0.1.33.tgz，成品九维逐一匹配模型请求正文和来源，错置、改写、缺失均在推理前拦截。加 --live 逐维验证 MiMo-V2.6-Flash，关键历练首次达到上限，增加重试后单独复测成功。九维分批通过。模拟测试验证自动重试，独立 Electron 核对能力和成就两项。语义仍需业务核实。未替换综合预览，未验收 Web/Linux，未发布。
