# 智询记忆管理

[桌面 0.3.0-rc.2 候选](../../docs/zhixun-alignment/desktop-rc2.zh.md)使用冻结的 0.5.45 归档。组装阶段校验原包摘要后，将 ProfileMnemonSettings 中的根上下文读取迁移为 Cordis 的 Context.root 符号，保留同一应用的设置导入状态。原始归档和 0.2 系列源码保持不变。验收同时检查主插件和三项配套服务是否激活。

ZX Mnemon 基于 MIT 许可的 `dsh-mnemon v0.5.44`，对应提交 `455dd1c017d82c4f75af1b9510d383c059b0690e`。发布包保留上游许可证和声明。

管理界面的绿点表示宿主已就绪且正在提供记忆服务。后台自动维护在精简版中默认关闭，界面只报告实际的连接和服务问题。

保留 Runtime Memory、Project Documents 和现有分层策略。个人记忆保存在当前 DSH 用户数据目录下的 `zx-mnemon` 中，存储上限为 8 KiB。工作记忆按工作区单独存储，每个工作区最多 2,500 字节。每轮自动注入的总预算为 1,500 字符，固定条目优先，项目档案正文通过检索工具按需取用。

仅分发核心和三个配套包。停用空闲 Review 和模型驱动的容量维护，限制管理接口为环回地址，移除 Git 同步、公开版本更新、技能和 Provider 注册。Lite 不需要 Mnemon CLI 与独立记忆服务。管理端对常见凭据格式进行阻挡，用户和项目记忆仍按 DSH 的工作区与本机权限处理。

## 离线构建与本机预览

从本目录运行以下命令。需要 Node.js 24.9 或以上版本、Windows 自带的 `tar.exe` 和工作树已有的 esbuild 0.28.2。构建校验 `vendor/mnemon-inputs-0.5.44.tgz` 的 SHA256，并从该归档读取固定版本的宿主辅助模块、类型声明和配套包。`vendor/transforms/` 保留从上游输入生成现有宿主和客户端源码所用的转换逻辑，供审阅。Memory Spaces 0.5.27 和 Skills 0.5.11 提供编译时引用，正式装配包含核心和三个配套包。

```powershell
node scripts/build.mjs
node --test test/*.test.mjs
```

根 `package.json` 声明智询记忆的版本、宿主、客户端和配置入口。`src/index.js` 和 `src/client.js` 保存智询版宿主和客户端源码，`src/assets/` 保存核心运行资源。构建把两端入口及核心资源写入 `dist/`，在 `release/` 生成主包和三个配套包的 `.tgz`。Runtime 和 Documents 的界面资源随各自归档的 `package/dist/assets/` 发布。

可用 `node scripts/build.mjs --out <新目录>` 在独立位置生成 `dist/` 和 `release/`。将 `ZX_MNEMON_OUTPUT_ROOT` 设为该目录后，可用同一测试命令检查独立产物。

## 本机预览与集成验证

先按[智询 Windows 开发与交付说明](../../README.zhixun.md)生成 Windows x64 安装包。脚本默认使用同一工作区的 `win-unpacked` 构造 Lite 预览；有独立的对照包时，可以在工作区根目录的 `tmp/mnemon-fixtures/preview-without-zx-mnemon` 提供解包输入。

```powershell
node scripts/install-preview.mjs
node scripts/verify.mjs
```

生成的 Lite 实验预览位于 `tmp/mnemon-fixtures/zx-mnemon-lite`。已有预览退出后，可使用 `node scripts/install-preview.mjs --replace` 重新生成。其本地用户数据沿用原先独立的预览数据目录。

验证脚本运行相同的桌面宿主和本机 OpenAI 兼容模拟模型。内网 LiteLLM、真实模型 Token 和长时间运行属于另外的验收项目。
