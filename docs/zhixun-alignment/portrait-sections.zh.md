# P15 总结、知悉、关注

[English](portrait-sections.md) | 中文

## 实现与继承

K197 与 H090 的独立候选 c4b5ab3 在 1560905 上沿用 036 固定快照。公共插件合入点 688749b。两个概览和九个维度的模型解读按总结、知悉、关注各写一个自然段。领导看用人，人力看培养。src/reading-sections.ts 的 sectionPrompt、normalizeReading 约束输出并合并旧换行。src/ReadingBody.tsx 统一展示，旧有补充资料不再另加段落。保留查看依据和跟进操作。失败最多重试一次，不覆盖当前内容。F303、H089、H091 没有新增开关、权限或数据读取。前后端随整包升级。

## 验收

Windows Node 24.22.2，独立候选 0.1.37-sections.1 通过 npm.cmd run typecheck、npm.cmd test 共 127 项、npm.cmd run pack:release、node scripts/verify-evidence.mjs 和 node scripts/verify-skill-package.mjs release/zx-hr-profile-0.1.37-sections.1.tgz。tests/reading-sections.test.mjs 验证缺段、重复段、旧换行和实际组件。拟真数据经 OpenCode Go 的 DeepSeek V4.1 Flash 生成十份，Chrome 渲染 425 像素深色与 1100 像素浅色共二十次通过。并行 037 连接器变化时源校验拦截，采用同上轮的 036 固定版本复测。未验收整机、Web 或 Linux，未发布。
