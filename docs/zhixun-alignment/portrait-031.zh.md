# P15 人力画像九维专业解读 0.1.31

[English](portrait-031.md) | 中文

## 范围与实现

公共插件 2470be3，Windows RC2 独立候选。K197 按当前卡片调用 src/methods.ts 的 methodsFor，从 skills 下的九个维度方法中选择，跨维去重。能力素质用培训和项目设计业务取舍问题，成就信息分开经办、协调、项目角色及采用。基本信息和关键历练区分任职阶段和工作转折。工作投入比较完整月与工作日。组织结构看任期交叉，人员配置看两个计划窗口，组织能力看同人交集，工时投入看日均与排班。依据面板显示方法，明细本地打开。

## 继承与边界

先安装与 scripts/hr-source.py 一致的 hr-studio-031.py，再安装独立插件，保留 030。H091 校验脚本，只读 WeKnora 的模拟范围，新增项目阶段、现岗分母与任务交集。H090 限定内置方法与证据键，校验来源数字和部分越界断言，失败重试一次，保留本地数据。没有新增账号、工具权限或其他工作台依赖。F303 底座入口与预装未变，不替换综合预览。

## 验收

Windows Node 24.22.2 执行 npm.cmd run typecheck、npm.cmd test（93 项）、node scripts/verify-evidence.mjs（32 卡）、node scripts/snapshot-check.mjs 及 npm.cmd run pack:release。scripts/verify-readings.mjs 经开发模型分轮验证五维员工、四维集团及另一员工的能力与成就。scripts/portrait-electron.mjs 在 HR_LAYOUT=methods 下核对两个入口、方法、依据下钻。模拟快照与原文仅留本机。结论的业务解释仍需人工核对。未验收 Windows 整机和 Web/Linux 生产，未发布。
