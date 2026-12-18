# 办公插件运行架构验收记录

配套[运行架构与实施方案](OFFICE-ARCHITECTURE.md)。本轮使用隔离候选 zx-office 0.32.911、Node.js 24.22.2、Windows x64、本地锁定依赖和中性合成样本。正式清单和日常预览保持原样。

## 构建与自动化

| 项目 | 本轮证据 |
| --- | --- |
| 引擎 | docs、sheets、slides、shell 均离线编译。未修改 GenOffice 和 KnowWork 参考仓库 |
| 离线插件 | zx-office-0.32.911.tgz，41,415,191 字节，818 个文件。归档逐项对比通过。SHA-256 为 b1b94f50526986cda177597eeda7f0387bfea03c037b557c7120a43c21b72149 |
| 源码单元与集成测试 | 工作目录和隔离候选各运行一次，均 116 项通过。新增 12 项覆盖目录、摘要、退订、模板误认、异步撤权、读写边界、重放、回执与跨轮隔离 |
| 类型检查 | 新增运行策略、目录、技能装载、消息桥与模板识别相关 TypeScript 模块严格检查通过。桌面构建 10 道检查通过 |

## 原生引擎和模拟模型

这些验证启动实际编辑器。模拟响应仅用于构造明确的工具调用和异常，不计作真实模型写作质量。

| 场景 | 实测 |
| --- | --- |
| 三端按需加载 | 正文只在需要后进入当轮系统提示，模型消息无规则正文。伪造工具被拒，回复声称“已修改并保存文档”时显示未收到修改回执。每端观测到两次分派、一次错误、零次修改 |
| 三端菜单 | 1040 像素深色与 1410 像素浅色均验证搜索入口、启停、手选、提示与共享技能。普通 Word 目录无两套专属技能 |
| 纪要 | 正确模板加载标准和例外，关闭后零次。手选审阅与模板规则各出现一次。手填 20 人、保存、重开及母版和另存稿结构检查通过 |
| 自己写与核对 | 输入不触发模型。拖入材料不改正文。模拟越权替换、批注、格式工具遭拒。仅提案不能形成决议。手改原句使建议失效。模拟另一窗口停用手选规则，未触发菜单更新事件时，旧建议仍被阻止写回。恢复后重新核对、采用、一次撤销、另存重开以及原件哈希检查通过 |
| Word 选区 | 越界工具拒绝，选区内替换、校对定位及忽略、同义词和排版反馈通过 |
| 开源评估 | 初次等待引擎就绪超过 14 秒。复验单独记录耗时，预览后约 2.9 秒可用。封面和 9 页预览、13 张可编辑表、修改、另存、重开和新副本通过。新建时有评估技能，切到空白后消失，重开后恢复，均无纪要技能 |
| Excel | 插行后公式范围跟随，保存重开。人工把 B4 改为 7 后，迟到的 99 未覆盖。另测已应用计划的标记、定位和撤销 |
| PPT | 原测试使用失效选择器。改为检查当前画布及缩略图的测试标识。干净页面无额外审校调用，故意重叠页面触发受限审校。新增页、对象定位、撤销、人工改备注后阻止旧回滚、保存重开均通过 |

## 外部 Office 验证

以只读方式打开本轮生成的合成文件，编辑测试只在内存执行，关闭时不保存。三份文件打开前后的 SHA-256 一致。

- Microsoft Word 16.0 打开核对后另存的纪要，2 页 12 段，原句、相邻文字和待填字段符合预期。
- Microsoft Excel 16.0 重算 D5 的 SUM(D2:D4) 为 85。B4 改为 4 后重算为 105。
- Microsoft PowerPoint 打开干净样本共 3 页，末页 2 个文本形状，改写标题后读回一致。

## 复验入口

在本插件独立候选目录中使用与候选版本匹配的两个原生程序和现有离线缓存。脚本依赖锁定参考工程。真实模型仅用于隔离的获准环境和中性样本。

```powershell
npm.cmd run engine
npm.cmd run build
npm.cmd test
npm.cmd run pack:offline
node scripts/native-test.mjs --skills --demand --run-policy
node scripts/native-test.mjs --skills --demand --run-policy --sheets
node scripts/native-test.mjs --skills --demand --run-policy --slides
node scripts/native-test.mjs --skills --hints
node scripts/native-test.mjs --skills --hints --sheets
node scripts/native-test.mjs --skills --hints --slides
node scripts/home-test.mjs --committee
node scripts/home-test.mjs --open-source-review
node scripts/home-test.mjs --word-evidence
node scripts/native-test.mjs --proof
node scripts/native-test.mjs --sheets --rapid --conflict --review-edits
node scripts/native-test.mjs --slides --review-edits
node scripts/native-test.mjs --slides
```

## 使用限制

本次不估计长文稳定率。模板结构和内容依据需要独立验收。选取文件时使用系统对话框自动代选，未验证纯人工路径。未覆盖企业生产网络、真实员工权限、真实会议内容、签发审批与长期运行。个人技能不能提供程序执行权限。
