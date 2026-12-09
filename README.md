# 智询桌面客户端 · DCE SUPER HARNESS

本仓库用于智询 Windows x64 桌面客户端的开发、调试和离线打包，包含 Electron 客户端、桌面宿主及侧栏、上下文、技能管理、记忆管理四个预装插件。

## 开发与预览

- [开发与交付指南](README.zhixun.md)说明依赖准备、编译、调试及安装包验收。
- [Windows 打包说明](apps/desktop/packaging/README.zh.md)说明安装包与运行时的构建方式。
- 生成 Windows 安装包后，双击 [preview.cmd](preview.cmd)，选择 `1 启动`，预览当前工作区生成的安装包。

## 源码位置

| 目录 | 内容 |
| --- | --- |
| [apps/desktop](apps/desktop/) | Electron 桌面端和 Windows 打包 |
| [apps/desktop-host](apps/desktop-host/) | 桌面宿主 |
| [packages](packages/) | 宿主共用模块 |
| [plugin-project](plugin-project/) | 四个预装插件及后续插件工程 |

插件源码位于各工程的 `src/`，离线 `.tgz` 归档生成到各自的 `release/`。安装包生成到 `dist/dce-super-harness/`。实际预装的插件版本见 [Windows 预装清单](apps/desktop/config/windows-packaging/pilot-preinstalled-plugins.json)。

## 上游与许可证

智询基于 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 构建。项目许可见 [LICENSE](LICENSE)，第三方许可见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
