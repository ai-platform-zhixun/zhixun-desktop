# P15 分层对照与技能解读 0.1.37

[English](portrait-037.md) | 中文

## 0.1.38 组织概览样板

P15 · K197、K198。桌面 a8a19f312 配套公共插件 b24202f，继承 1274c4a 原组件和本机头像方案。本轮只验工作台内的组织概览。保留原功能栏、原画布样式和成员头像，AI 区沿用摘要，不新增智询交互。样板取当前并行工作区版本 0.1.39，版本变更归属并行任务。原六项指标卡、角色解读、组织架构、规模与构成、人才与投入沿用参考顺序，再看党群、性别、学历、两种年限和原部门工时比较。取代下文独立 HTML 的评审入口。见插件 docs/canvas-038.md 和 [原有头像](portrait-faces.zh.md)。

Organization.tsx 共用 PortraitViews.Tree、useRoster、Face 与固定快照。层级、成员、正副职及姓名下钻使用原回调。普通构建不带本机演示头像，验收需指定 HR_FACE_PACKAGE。员工名册及照片仅在本机使用。固定缓存未合数，不增加自动刷新。F303、H089 至 H091 的装配、权限、释放与失败恢复不变，无其他工作台依赖。升级时复用原组织树，退出样板用普通包。

Windows 独立插件通过类型检查、154 项测试及 scripts/layered-check.mjs 的组织流程，覆盖双视角、详略 12 和 30 张图卡、同级工时、缓存及窄窗。HR_SAMPLE_OVERVIEW=1 验证组织概览的图标和六张不同照片解码。check-illustrations.mjs 通过。早先综合构建未通过 DSH_CLIENT_COMMIT_HASH 核验。本样板未替换默认预览，未验收 Web 或 Linux，未发布。

## 0.1.38 原画布与页面演示

P15、K197 先验页面，暂停数据合并。桌面 2a3b48112 配套公共插件 4c54674、5a28979、82fe52f。原概览用 EmployeeOverview 和 GroupBoard。原区域、CardHeader 和联动操作承载九维补充项，不再上下重复渲染两套页面。保留树、同级工时、考核矩阵和传统看板。替代 0.1.36 的叠放布局。见插件 docs/canvas-038.md。

H089、H090 的 generate 可带 panels，最多五个联动对象，按固定快照、维度和图号重建证据。换角色和详略清除旧选择。H091 沿用 037 只读连接器，F303 预装开关不变。Windows 独立候选 4c54674 通过类型检查、141 项测试、22 页、组织树、工时比较和 44 条模拟路由。拟真技能卡单图与联合解读复测通过，组织工时真实模型有一次输出校验失败，保留原摘要。

82fe52f 只供本机演示。scripts/build-demo.mjs 独立生成 HTML，scripts/check-demo.mjs 用 Chrome 核对 22 页双视角及本部、交易部、子公司，未发起网络请求。示例解读与带示例标识的补充项仅用于看布局。演示不调用 H089 至 H091，不覆盖 Windows 默认预览。Web 与 Linux 生产链路未验，未发布。

## 行为与升级

公共插件 8b92499 (688749b)，桌面 aaa9233ba，融合 1560905 的双角色案例。K197 保留两概览九维的精简与全面、领导和人力视角，沿用智询画布、同级工时比较及组织下钻。见 src/Layered.tsx、layered-organization.ts、layered-employee.ts、leadership.ts 和 snapshot-answer.ts。单位与部门共同定位，行政服务汇总另设入口，避免重复计数。正副职依据登记关系，部门考核复用原部门名单。表内年度筛选不切换快照。

F303 单装入口和默认预装开关不变。先安装 scripts/hr-source.py 为 hr-studio-037.py，再装同版插件。旧候选沿用原连接器。H091 校验连接器摘要和拟真只读身份，在 /dev/shm/zx-hr-profile-037-scope 按范围固定快照并核对清单，手动刷新切换代次，不轮询。容器重启后内存快照可能丢失。H089 沿用原 POST，增加 rollups、rank 和范围内统计。扩展月度和年度日程已含审批登记，完整周与打卡时间保留各自登记口径。

H090 经 readGuide 校验技能，按视角选取案例，核对引用和数字，由 ReadingBody 显示总结、知悉、关注。点击后使用当前模型。失败时保留原有内容。按快照、对象、页、详略、视角和模型复用会话结果。切换视角不扩大权限。家庭、海外、支部归属、奖励和项目归属缺依据时不推断。只读视图合并正式与预备党员，民族其他与缺失合并。详见插件 docs/reading-037.md。

## 验收

Windows RC2、Node 24.22.2。npm.cmd run typecheck、npm.cmd test（隔离候选 131 项）、npm.cmd run pack:release、node scripts/verify-coverage.mjs、node scripts/verify-evidence.mjs、node scripts/verify-skill-package.mjs release/zx-hr-profile-0.1.37.tgz。覆盖四组人员、两对同名部门、行政服务汇总、32 张证据卡、模拟模型 44 条路由及技能篡改拒绝。scripts/portrait-electron.mjs 的 HR_LAYOUT 取 layer-person、layer-org、tree 验证 22 页、双角色、切换、考核名册、表内年度和工时下钻。拟真数据下 MiMo 实测组织工时和员工能力，先前一次工时生成失败，未覆盖原内容。隔离候选领导视角通过，人力视角输出校验未通过。初测还发现一次把组织总量误写为人均的情况，8b92499 增加 assertHoursBasis 校验及错误句测试。模型质量和时延仍有波动。归档 SHA256 E291A84114455D723F3A2C8F3D3DFB73E954672DC9A5A6E0B80F8FD6D71827BD。综合预览未替换，浏览器、Linux 服务端、生产权限未验，未发布。
