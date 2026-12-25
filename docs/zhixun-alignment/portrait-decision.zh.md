# P15 用人建议与培养计划

[English](portrait-decision.md) | 中文

## 实现与继承

公共插件 1560905 的 0.1.37-decision.1 是基于 0.1.36 的独立候选。K197 十二份指南中，九个维度共二十七个情境分别示范业务分工与培养。H090 先校验技能和固定快照，再由 src/decision.ts 的 chooseExamples 选用当前角色示范，checkAction 拦截以查材料或提问代替建议的常见写法。员工优先分析职责和成长，组织关注排班与接续。固定工时页六卡直接解读，普通画布仍限五卡。monthComparison 按记录人数、人均工作日、日均有效小时顺序估算相邻月变化。使用舍入数据，不能据此推断业绩或个人加班。沿用 036 连接器与授权，失败重试一次并保留原画布。按整包升级，F303 未改预装，H089、H091 未改数据与权限。

## 验收

Windows Node 24.22.2 下 npm.cmd run typecheck、npm.cmd test 共 124 项、npm.cmd run pack:release、node scripts/verify-evidence.mjs 和 node scripts/verify-skill-package.mjs release/zx-hr-profile-0.1.37-decision.1.tgz 通过。tests/decision.test.mjs 核对视角隔离、核实类建议、月份边界与六卡。使用 OpenCode Go 的 DeepSeek V4.1 Flash 在插件接口复测拟真员工与组织，存在超长截断和重试。模型输出仍需业务判断。未验收并行 037 页面、整机预览或 Web/Linux，未发布。
