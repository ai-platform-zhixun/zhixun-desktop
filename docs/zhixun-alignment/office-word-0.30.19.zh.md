# Word 0.30.19 选区格式与 Windows 文件框增量台账

[English](office-word-0.30.19.md) | 中文

2026-12-24。公共插件 `zhixun-plugin` 的 `feat/office-dual-host` 提交 `12fb589`。先构建双端归档，再在桌面 `6832bd093` 基线上生成独立 RC2 候选。构建时工作区另含并行改动，插件提交只收录本次修复。[公共插件验证记录](../../plugin-project/zx-office/docs/verification/WORD-FONT-PICKER.md) 说明原因、复验命令和边界。

| 编号 | 归属 | 阶段 | 文件 | 定位 | 行为与复验 |
| --- | --- | --- | --- | --- | --- |
| K188 | P07 | 开发 | `plugin/plugins/zx-office/scripts/catalog.mjs` | `ZX_DESKTOP_PICKER` | 仅 Windows 桌面、值为 1 且无可见父窗时临时置前。2.5 秒后解除，退出时释放。用 --word-picker 检查首次层级、所有者和取消。 |
| K189 | P08 | 开发 | `plugin/plugins/zx-office/scripts/word-font.mjs` | `setFont` | 仅明确单字体要求直接操作冻结选区。升级保留写入授权、范围校验、撤销和中西文字体槽。用 --word-font --word-evidence 检查重复句、修订、另存与重开。 |

独立运行，无其他工作台依赖。底座和宿主接口无变化，仍由现有会话、选区及本地文件权限限定。Windows 单元测试 448 项通过、3 项跳过。双端包与本机 WSL Web 回归通过。Microsoft Word 16.0 只读回验 234 字的中西文仿宋，选区外两侧仍为宋体，文字、字号和加粗不变。

原始桌面归档 SHA256 `bdabc2904fc43be25bc7a0aab583ee384030607a0468f91b39271a9eff9a7c89` 的版本范围不含 RC2。仅独立开发候选使用 RC2 适配包 `d47040349defdcabd177546800dec36cb1e32d3cc6c72939f4a0e7b6e5ce5c58`。撤出候选时沿用原预览。默认预览、预装与生产环境未变更，未发布。

Windows x64 未签名候选 SHA256 `46c289356512e3f5ef17b855935d5d4f54f285ffae415416f850d558942a91f7`

在安装包启动的 RC2 独立预览中，首次打开时系统文件框位于前台、临时置顶且有可见所有者，自动解除与取消通过。后台运行时 Windows 可能保留其他应用的键盘焦点。选区测试复用了 desktop-test 的独立资料目录，在内存中接入 selection-font-test。重复设置、撤销重做、跨段范围、格式修订、已有修订拒写、另存重开与 Word 回读通过。明确字体指令未调用模型。成品依赖、运行描述、归档及本地市场均通过退役插件核查。

使用合成文稿和 MiMo 实测深浅纸张、选区校对及手工补写。原 --word-review 在修订默认关闭时仍等待翻译修订，因而超时。核实选区已翻译、相邻句保留。按现行交互在测试中显式开启修订后，选区翻译、修订和保存通过。原通用脚本的开关前置条件仍待同步。员工环境及浏览器连接 Linux 正式后端待验。
