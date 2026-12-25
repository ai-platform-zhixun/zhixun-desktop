# P15 · 男、女通用头像和部门照片

[English](portrait-faces.md) | 中文

## 实现与继承

K198 属于 P15。Windows 0.3.0-rc.2 本机开发演示，插件 0.1.37-portraits.4。公共仓先做 390f787，再用 e7b5fdb 取消一人一套造型，替换为男、女各一个通用图标。基于 8b92499 的 037 连接器和分层双视角，未混入其他在研解读与画布。桌面台账基线 aaa9233ba。见公共仓 plugins/zx-hr-profile/docs/portraits.md。

花名册用 emp，个人资料和传统看板用工号，组织架构成员与分管领导用 code。src/Face.tsx 优先取合法内嵌照片，其次取本机六张职业照，再由 src/Illustration.tsx 显示登记性别对应的通用图标。加载失败使用通用图标，未映射时保留原姓氏。员工资料、模型输入、查询和权限不变。无其他工作台依赖。K196 抽屉、K197 工作台沿用，底座 F302、F303 与综合预览 F304、F305 未改装配规则，H088–H091 没有新增参数、权限或持久存储。

普通构建不含头像映射。仅在本机用 scripts/build.mjs 的 --demo-faces 与六张本地 PNG、固定名册的工号和性别分组输入构建独立包，不提交素材。数字键只用于查表。更换快照须重新核对分组和照片。退出演示可用普通包。升级先验独立包，再用 scripts/zhixun-development-preview.mjs 在独立目录组装综合候选，沿用 preview.cmd --menu 和原数据目录。

## 验收记录

Windows、Node 24.22.2。npm.cmd run typecheck、npm.cmd test 共 134 项、node scripts/verify-evidence.mjs 共 32 张证据卡通过。node scripts/check-illustrations.mjs 核对实际映射及 26 像素图标。HR_LAYOUT=faces 运行 scripts/portrait-electron.mjs，62 页共 1,532 个不同工号。集团本部纪检办公室六张照片逐一匹配，另有 899 名男性与 627 名女性使用通用图标。检查翻页、员工画像、传统看板、组织架构下钻、交易部样本、深浅主题和图片损坏回退。未逐个打开全部个人页和组织节点。

插件归档 SHA256 A52A329A26C4823C32A391D46A583A32855E14290C62ACC0EA34AB6A11420550。Web 工作区为 feat/office-history-web，verify-baselines.ts 要求 release-0.0.1，未通过。未修改 Web。浏览器、Linux 生产与真实员工权限未验收，未发布。

2026-12-25 已更新本机默认综合预览，保留 0.1.35 和原数据目录。实测八项插件、预装禁项、Word 无聊天框、智询标识、Excel 和 PPT 首页、抽屉及两类头像跨入口通过。办公检查结束时进程已退出，重复停止报错，已确认关闭并清理本轮临时目录。 SHA256 e4b31d56a633bd54d40177d6ac57817643c65dfa0f8bf0ecaf439adec457d5e5
