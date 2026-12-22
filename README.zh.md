# 智询桌面客户端 · DCE SUPER HARNESS

[English](README.md) | 中文

本分支面向 Windows x64，采用 Web release-0.0.1 锁定的 DSH 0.3.0-rc.2。已验证内容与待验收范围见[升级记录](docs/zhixun-alignment/desktop-rc2.zh.md)。原安装版本保持不变。

## 开发与预览

[开发与交付指南](README.zhixun.md)说明本机依赖、调试和打包方式。[Windows 构建说明](apps/desktop/packaging/README.zh.md)说明运行时组装。生成安装包后，打开 [preview.cmd](preview.cmd) 并选择 1 启动。

## 源码与安装包

[桌面端](apps/desktop/)包含 Electron 和打包脚本。[桌面宿主](apps/desktop-host/)与[共用模块](packages/)负责应用运行。[插件工程](plugin-project/)提供本地扩展，构建前先链接公共办公工程。[预装清单](apps/desktop/config/windows-packaging/pilot-preinstalled-plugins.json)锁定六个插件，各工程的 `release/` 目录存放离线归档。

## 许可

智询基于 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 构建。项目许可见 [LICENSE](LICENSE)，第三方许可见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
