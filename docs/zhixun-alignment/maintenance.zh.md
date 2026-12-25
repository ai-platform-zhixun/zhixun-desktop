# 维护定制台账

[English](maintenance.md) | 中文

**桌面开发与默认预览**　自 2026-12-23 起，在 `D:/AI_Project/zhixun-desktop` 的 `upgrade/desktop-web-rc2-20261222` 分支开发 DSH 0.3.0-rc.2。0.2.2-rc.5 位于 `D:/AI_Project_Dev/zhixun-desktop-legacy`，只供回滚和对照。

RC2 主台账维护当前编号。旧检出只同步台账镜像，不移植开发代码。每次替换默认包前核对 catalog.desktopDevelopment、两版 SHA256、启动入口、独立数据目录和退出清理。

## 统一编号与升级继承

2026-12-24 合并后，63 个主项关联 590 条明细。主项管需求、版本和验收，三张清单的明细管实现、继承和自动化。每项只分配一个明细号，可关联多个主项。两条桌面线共用编号、明细和迁移关系，各自保留源码树、历史差异和实测结论。

| 旧分支 feat/office-dual-host | 旧定位词 | 统一编号 | RC2 同号保留用途 |
| --- | --- | --- | --- |
| K162 | xlsx-windows | K180 | K162 办公首页品牌 adaptOfficeBrand |
| K163 | sourceHash | K181 | K163 表格和演示标题 adaptOfficeTitle |
| K164 | buildLinuxSheets | K182 | K164 上下文多语言指南 guides/README_*.md |

历史引用先查分支和定位词。禁用全局替换。仅旧分支办公打包三项改号。账内 catalog.migrations 保存来源，catalog.officeIncrements 标记公共办公增量。targetOnly 标记 RC2 新增项，targetMoves 保留新版路径和符号。新号按 catalog.highWater 同类最大值加一，更新两份台账并核对分支差异。退役仍留原行，写清替代、版本与退出依据。

1. 按每个开关、入口、限制和修改分别写明实现机制、条件、取值及代码定位。界面隐藏和直接调用权限分开。分别注明插件装配及宿主提供方、调用方和释放路径。
2. 升级时逐行对照原生能力。能用配置的重放配置，能由插件完成的复验独立安装，接口变动先改适配，必须保留的原生差异逐处迁移。原生已覆盖的功能在等价测试通过后登记退出。把路径和定位词的变化写回台账。
3. 自动化列的字段、配置、定位分别代表 70 个试点字段、18 个受管设置键或调用规则、482 个源码定位。字段对部署参数和长提示只核验存在。点号后是本行需要验证的行为，括号标出相关脚本。每次改动都补充可执行断言或明确缺口和待测场景。现场验收独立按版本记录环境、命令、结果和证据。

使用 Node 24 和仓库锁定的 js-yaml，在任一桌面仓根目录查明细、主项和两份清单差异。两份检出共存时传入另一份根目录。

```powershell
node scripts/zhixun-alignment/catalog.ts --id K180
node scripts/zhixun-alignment/catalog.ts --id P07
node scripts/zhixun-alignment/catalog.ts --compare 'D:/AI_Project_Dev/zhixun-desktop-legacy'
node --test scripts/zhixun-alignment/tests/catalog.spec.ts
```

省略参数可检查本份清单。--json 导出中文明细，包含关联主项、迁移和范围。全量源码核查在 RC2 检出根目录执行 node scripts/zhixun-alignment/verify-ledger.ts。它只读取本机源码与锁定对象。用例文件路径按台账仓库别名解析，desktop 指 RC2。对照用例断言后，从对应仓执行 node --test 加 .test.mjs 路径，或 pnpm exec vitest run 加 .spec.ts 路径。单独的夹具脚本按模块验收文档运行。

本页保留历史依据。新版的版本边界、复核命令和待验收项见[桌面 0.3.0-rc.2 升级记录](desktop-rc2.zh.md)。

[总目录](README.zh.md) · [台账](customization-ledger.yaml) · [按功能查](product-capabilities.zh.md) · [设计同步规则](../../README.zhixun.md#功能交付验收)

在 RC2 根目录执行以下命令，同时核对两个检出的历史路径、反向引用和统一明细。历史参照分别为 652 和 607 条桌面路径。

```powershell
node scripts/zhixun-alignment/verify-ledger.ts --compare 'D:/AI_Project_Dev/zhixun-desktop-legacy'
```

## 每轮交付

每次开发同时查[底座定制清单](base-customizations.zh.md)、[插件能力清单](plugin-capabilities.zh.md)和[宿主接口清单](host-interfaces.zh.md)。在定制台账 details 字段列明所有适用的 F、K、H 编号，每行第二列反向列出原编号。新增明细用同类下一个未使用的编号。多对多复用同一行。插件注册的服务不能直接写成宿主保证。

每个开关、屏蔽位置、权限限制及修改点分行，写触发条件、当前值、适用版本、源码文件、可搜索字段和复验。插件注明来源、包身份、装配、独立运行和可选联动。接口注明提供方、使用方、调用条件、失败和释放。迁移保留新旧路径及生效状态。退役保留编号并指向替代位置或退役依据，核查定位改用保留的依据。无影响的清单在交付记录写明理由。变更英文、中文及对应一致性记录，连同台账一次提交。

1. **开发前定位。** 按功能名、插件 ID 或路径查台账。核对模块当前需求、现有实现、上次验收和已知缺口。沿用稳定编号。没有对应项时用同组未使用的下一个编号。描述员工任务和禁止行为，不能只写文件名。方向、授权或重大范围改变时先重新确认。
2. **开发中同步。** 更新模块 PRD 或现行设计、台账和功能索引。覆盖新增、变更、删除、默认值、权限、升级、恢复与兼容性。文件移动要保留旧路径及替代编号。撤销功能保留原编号、退出原因和旧数据处理，不把编号分配给新功能。纯内部重构、测试、依赖和工具也要在相关编号的记录中说明变更与不影响行为的依据。仅维护文档时直接更新原记录。
3. **分清版本。** 开发中的路径登记为 U 组或关联增量，标出项目、分支、实际状态和下一项待验收。提交后在本机记录提交，桌面维护文档用源码树标识并转入所属能力，保留历史证据。预装、独立候选、实际安装和生产分开记录。更换目标环境或基线时，更新[版本页](versions.zh.md)和受影响的对照表。台账中的源码树与提交指向已核查的内容版本，禁止拿浮动 HEAD 覆盖历史结论。
4. **验收后补证。** 更新[验收记录](verification.zh.md)及模块证据。用同一编号关联场景、环境、结果和失败恢复。跨端核对[场景表](parity-cases.zh.md)，插件同时核对[装配边界](plugin-contracts.zh.md)。跨仓分别记录版本标识、先后顺序及尚未部署的一侧。产品代码先提交时，后续台账引用其源码树，产品提交或交付说明关联台账编号。
5. **提交前复核。** 用 `git diff --cached --name-status`、`git diff --name-status` 和 `git ls-files --others --exclude-standard` 分开检查暂存、工作区和未跟踪项，逐项归到本任务或明确排除并行任务。只暂存本次范围。桌面和服务端按各仓规则运行 `node scripts/check-design-sync.ts --staged`；交付前用 `--base` 和本轮首个提交的父提交复核。Web、插件按各自现有入口执行，不假定同名脚本存在。
6. **收尾。** 逐条对照当前行为。缺少台账、路径归属或必要证据时保持待补或待验收。确认 GitHub 身份为 Phil-Ko 后按授权备份。不得为通过检查修改无关模块、上传原始验收材料、员工文件或秘密信息。

## 字段与差异口径

- `id` 与 `title` 是检索键。`category` 是业务分组，`repo` 对应顶层 scopes，`targetOwner` 是责任模块。`requirement` 写任务目的，`behavior` 写实测或已查到的实现范围，历史动机没有依据时不得虚构。`verification` 是待验证动作，`evidence` 是定位入口，`status` 表示证据边界。
- `paths` 使用所属仓的相对路径。A、B、C、D、T 覆盖桌面原版差异，每条一个主查编号，跨能力引用用 `related`。P 组按 `plugins` 登记整个源码目录，另列操作入口。W 组覆盖两处 src，`patches` 单列 Web 补丁内部的原生路径。S 组覆盖治理服务和协议源码。U 组是历史工作区观察，不保证路径永久存在。
- `disposition` 是维护建议。reuse-upstream 优先查原生能力，config 优先查配置或策略，desktop-only 和 web-only 指现有宿主专属，shared-plugin 和 shared-patch 须有跨宿主依据，retire 须写明替代或退出条件。不得根据该字段自动执行升级、迁移或删除。
- [差异表](upstream-diff.json) 是固定参照。换基线时读取官方和智询对应 Git 树，以路径、模式、对象号比较，插件工程另列，重命名核对新旧去向。同步台账和适用版本。两次生成的路径和状态应一致。旧表不能直接沿用为未来版本的完整差异。

## 只读覆盖核查

在四仓同级工作区的 zhixun-desktop 下执行。使用 Node 24、Git 和仓库已锁定的 js-yaml，仅读本机对象。机器需持有台账标注的源码树与提交。对象缺失时停止并记录缺项，不自动拉取。新增或退役能力涉及范围变更时，先更新下方范围定义，并用漏项样例复查。 细化检查还读取四仓当前工作区的源码定位，包含未提交增量。没有本地配套文件时记为缺项，不能用固定版本的路径核查通过代替。

```powershell
node scripts/zhixun-alignment/verify-ledger.ts
if ($LASTEXITCODE -ne 0) { throw 'Ledger verification failed' }
```

首次基线预期输出 `OK 62 entries 652 desktop paths 116 Web patch paths`。重复编号、遗漏路径、未知去向和索引不一致应失败。此检查覆盖固定参照；开发增量和未纳入固定参照的本轮新路径必须另对 Git 差异。检查结果不证明接口语义、界面行为或生产可用。现有设计同步脚本也不自动判断台账语义。

首次拆分另输出 `OK 512 details 69 pilot fields 769 links`。检查双语明细编号、原编号、路径及定位是否对应，原编号与明细是否双向匹配，试点补丁字段、个人白名单与远程拒绝项是否完整。部署字段及长提示只检查存在，其他源码只核对定位词。源码分支、默认值、未列入的控制点和真实权限须逐项人工复核。禁止将本检查写成持续集成已强制执行。
