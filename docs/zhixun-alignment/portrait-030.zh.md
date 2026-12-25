# 人力画像 0.1.30 九维解读

[English](portrait-030.md) | 中文

## 范围与实现

P15、K197、H090、H091。公共插件 57e176e 基于 2804436，方案见公共插件 plugins/zx-hr-profile/docs/reading-030.md。Windows RC2 独立候选，不替换当前综合预览，不改变正式预装。F303 仅沿用原入口与装配规则。底座开关、权限和接口注册未变。

员工概览和九维解读按所选模型主动生成。工作台按范围读取同一拟真快照，按部门合并主职日期区间，关联培训与项目角色，分别处理项目、任务与个人材料。组织看资历与现岗、轮岗与预计退休、资格与测评的交集，比较完整月人均有效小时和每工作日小时。模型只接收意图、受控分类和数值，姓名、部门、原始项目与任务留在本机。引用数字检查不能保证每个自然语言判断正确。可从解读逐项查看依据。

## 升级与复验

先安装并核对独立 hr-studio-030.py 摘要，再安装公共插件。H091 固定现有只读拟真身份，新增 sim36 的 project_month、training 与 monthly。加载失败可重试，切换取消，缓存独立。旧候选保留 027 连接器。H090 沿用目录、权限与释放，生成终态检查来源、数字和年限标题。传统看板不请求模型。

Windows，Node 24.22.2，npm.cmd run typecheck、npm.cmd test 共 87 项、npm.cmd run pack:release、node scripts/verify-evidence.mjs、node scripts/snapshot-check.mjs 通过。独立 Electron 通过花名册打开员工，真实生成并逐项打开四个来源。scripts/verify-readings.mjs 使用开发模型流式复验员工五维、组织四维与对照。曾有冷启动失败和中断，复测取得返回。关键历练、人员配置和工时投入最接近参考样稿。其余六维仍有信息罗列、判断边界和建议具体性问题。本地保存原文，不提交样本。整机综合预览、Web、Linux 生产与发布待验。

包 zx-hr-profile-0.1.30.tgz，SHA256 为 EDE3F9C6AD871A7CB4B3DA12BBA76536636E449A9D6CAC7437E08197DDF28F05。
