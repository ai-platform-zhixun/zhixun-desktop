# Zhixun Desktop · DCE SUPER HARNESS

English | [中文](README.zh.md)

This Windows x64 development branch targets the same DSH 0.3.0-rc.2 tree as Web release-0.0.1. See the [migration record](docs/zhixun-alignment/desktop-rc2.md) for verification and outstanding checks. The installed version remains unchanged.

## Development and preview

The [development guide](README.zhixun.md) covers local dependencies, debugging and packaging. The [Windows build guide](apps/desktop/packaging/README.md) describes runtime assembly. Once an installer is available, open [preview.cmd](preview.cmd) and select option 1.

## Source and packages

[Desktop](apps/desktop/) contains Electron and packaging. [Desktop Host](apps/desktop-host/) and the [shared packages](packages/) run the application. The [plugin projects](plugin-project/) provide local extensions. Link the shared Office project before building. The [pilot manifest](apps/desktop/config/windows-packaging/pilot-preinstalled-plugins.json) pins six plugins. Their offline archives live under each project's `release/` directory.

## License

Based on [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness). See [LICENSE](LICENSE) and [third-party notices](THIRD_PARTY_NOTICES.md).
