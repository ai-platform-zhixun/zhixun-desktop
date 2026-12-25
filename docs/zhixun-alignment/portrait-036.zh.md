# P15 分层画像与固定快照 0.1.36

[English](portrait-036.md) | 中文

## 行为与升级

公共插件 7fa1391，配套桌面 34fb78565。P15 与 K197 使用 src/Layered.tsx、layered-employee.ts、layered-organization.ts。两个概览和九个维度从精简、领导视角开始，全面补对照和明细，人力视角调整解读与跟进草稿。原有智询分析、专题、单卡及跨维联动保留。组织结构沿用多分支树，工时画布直接嵌入同级比较与部门成员分布，支持周工时、在岗、差旅、热力图和箱线图。组织关系和实际贡献以登记为限，缺直属上级、工作组、分管和采用记录时不推定。历史人员记录覆盖不等同月末名册。

F303 沿用独立归档，不改默认预装、用户数据和宿主开关。先从插件 scripts/hr-source.py 单独安装 hr-studio-036.py，核对摘要，再安装同版插件。旧候选继续配套旧连接器。H089 既有 POST 的 detail 只能取当前对象所属维度。H090 按 audience 和 revision 校验专业解读，固定证据与技能，切换角色不扩大权限。图下说明按本机计算，专业模型按需调用，失败保留统计与重试。H091 只限固定拟真角色，按范围锁定，首次抽取基础、维度和清单，命中后不轮询、不按时间或源表变动更新。点击日期显式重抽。容器内存目录重启丢失后按需重新建立。前端释放读请求和会话草稿，人员数据不持久化到 Windows。

## 验收

Windows RC2 独立 Electron，Node 24.22.2。npm.cmd run typecheck、npm.cmd test 共 119 项、npm.cmd run pack:release、node scripts/verify-evidence.mjs 共 32 张卡、node scripts/verify-skill-package.mjs release/zx-hr-profile-0.1.36.tgz 通过。scripts/portrait-electron.mjs 使用 HR_LAYOUT 的 layer-person、layer-org 和 tree 核对 22 页、双视角、草稿隔离、九个明细范围复用、组织下钻、工时切图、深浅主题和窄窗。MiMo 在拟真单位工时页复核人力视角解读及返回复用。仅单场景实测模型。候选归档 SHA256 A5791290456A65164C9925F33DC4891906994028CB4240C0CEFCFFA9A376BBEC。未替换综合预览，未验收真实员工权限、Web 或 Linux 生产，未发布。
