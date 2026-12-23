# 文档工作台的公共源码与桌面入口

文档工作台 K019 的唯一开发工程是同级 zhixun-plugin 仓库的 plugins/zx-office。员工仍从工作台抽屉进入同一主面板，仍在本机处理文件。正式预装清单继续选择 0.21.8，离线归档位置仍为 plugin-project/zx-office/release。开发候选使用公共工程的 package.json 版本，不覆盖正式预装选择。

## 检出与构建

用 Phil-Ko 检出两个配套仓库。新机器在桌面根运行 `node scripts/link-office.mjs`。预览、打包工作区脚本和生命周期检查会先核对该入口。脚本只在空位置创建目录联接，遇到旧实体目录或指向别处的链接停止，不复制、覆盖或删除本地文件。已有旧版 Git 工作区应先保全其未提交变更、离线输入、旧归档和验收记录，再在干净的新工作区切换；禁止直接在含开发数据的旧目录切分支。向旧分支切换也应使用独立检出，避免 Git 在联接下写入历史文件。

在公共工程按[构建与验收约定](../../zhixun-plugin/plugins/zx-office/docs/architecture/SHARED-PACKAGES.md)执行。原本机 plugin-project/zx-office 的 npm.cmd test、npm.cmd run dev 以及 scripts/desktop-test.mjs 通过同一联接运行。桌面安装包仍由原有 Windows 打包工具生成。正式发布需另行验收和更新预装清单。回退使用保留的已验收安装包。安装后的应用不需要公共仓库、Linux 引擎或其他工作台。

## 兼容检查

同一轮先运行 `node scripts/link-office.mjs`、`node scripts/verify-workbench-lifecycle.mjs`，并在公共工程核对离线包、首页、三个原生编辑器和 Windows 安装候选。客户端与插件分别执行设计同步检查。原目录的删除按此迁移说明核对；预装机制仍由[工作台生命周期规范](zhixun-workbench-lifecycle.md)约束。

## 单用户开发候选 0.30.16

[本轮台账](zhixun-alignment/office-dual-0.30.16.zh.md)对应 P07、P09、U01。公共插件 feat/office-dual-host 的 160296f3846462c562ae96b8e2c28a7efa87ab9b 配套 ai-web fb22d56。双包回归与归档表格程序对照通过。开发机在公共插件目录执行 npm.cmd run pack:all，再执行 node tests/xlsx-pair.mjs 和 npm.cmd run verify:dual -- --office。桌面正式预装未改。

运行 node tests/preview-web.mjs 0.30.16 可在独立浏览器试用单用户文件操作。测试页面使用模拟 Java 和简化界面内核，不代表已通过完整 DSH Web 或生产授权验收。打印已按用户要求排除。

## 单用户开发候选 0.30.17

2026-12-23，P07、P09、U01，K169 至 K173 和 H083、H084。[独立内核对应台账](zhixun-alignment/office-independent-0.30.17.zh.md)。先取公共插件 feat/office-dual-host 的 6764c3cc2e6488c25728d410b24ad4be8d955672，旧桌面路径仍联接唯一源码。打包无需桌面仓、Web 仓或三个外部办公工程。首次执行 npm.cmd run setup:engine 配置离线依赖，再执行 npm.cmd run pack:all。企业模板与工具链按公共工程 docs/architecture/OFFICE-INDEPENDENT.md 准备。实际宿主验收与隔离构建分开。正式预装和发布状态未变。
