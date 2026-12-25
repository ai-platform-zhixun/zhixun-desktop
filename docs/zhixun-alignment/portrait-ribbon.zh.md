# P15 员工与组织专项功能栏

[English](portrait-ribbon.md) | 中文

## 实现和升级

公共插件 0.1.38 开发源码 5a28979，先于桌面台账更新。K197 的 src/Organization.tsx 在智能画像中挂载 src/ProfileRibbon.tsx。按当前画像选择初始标签，切换分类不改变人员、组织、画像维度或输入。员工按顺序为标签找人、以岗找人、以人找人、以事找人、人才对比、绩效分析、人才盘点。组织为人力资源规划、人员结构优化、团队智能组建、工作负荷诊断。全部使用原生禁用按钮，不请求后端或模型。

src/workspace.css 沿用插件内 Word 双行样式。原维度命令、AI 可视化、保存专题、更多和工具栏日期刷新退出。保留传统看板、图内操作和原会话，聊天收起后在画布左上角重开。随插件升级，不依赖文档工作台。F302–F305 的导航和预装不变，H088–H091 的注册、快照、模型、连接器和权限不变。移除入口不撤销原授权。

## 验收

Windows RC2、Node 24.22.2 下运行 npm.cmd run typecheck 与 npm.cmd test，143 项通过。公共仓 plugins/zx-hr-profile/docs/special-ribbon.md 记录复验命令。HR_LAYOUT=ribbon 运行 node scripts/portrait-electron.mjs，以拟真数据检查 1366、760、360 像素、深浅主题、顺序、禁用、键盘切换、无新增请求、草稿、看板和花名册返回。通过独立 Electron 验收。整机、模型联测和 Web/Linux 待验，未更新默认预览或发布。
