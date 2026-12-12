# Apache ECharts 官网示例快照

示例代码来自 [Apache ECharts Examples](https://github.com/apache/echarts-examples/tree/88ca004030e999073a15303e5fe32462b8fefae2)，沿用 Apache-2.0 许可证和上游示例 ID。清单对应官网主站可见的 329 个示例以及 39 个分类。样例在「组件库」的 9 个二级分类中展示，在「全部组件」中按样例 ID 去重。

本机首次构建前，在插件目录通过 Node.js 24 运行 `npm run sync:echarts-examples`。这一步增量取用最多约 156 MB 的图像、数据和扩展脚本，须按项目网络规则确认下载。下载脚本根据固定版本及 SHA-256 增量同步，后续 `npm run build` 和客户端运行均离线。

样例数据、缩略图、所需的第三方脚本及随附许可证一并打入安装归档。构建时移除样例的外部跳转并调整少量可见文案。主程序在独立的沙盒中运行样例，继承数图组件的色板、字体、坐标和提示框样式。运行 `npm run pack:release` 时通过本机 Chromium 生成 658 张浅色与深色缩略图，浏览器路径可由 `ZX_EDITOR_CHROMIUM` 指定。旧版纹理 URL 失效时，「铁质地球」和「参数方程玫瑰」使用同一上游快照中的纹理。业务数据绑定由数图组件提供。

运行 `npm test` 验证清单和回归用例。设置 `ZX_EDITOR_CHROMIUM` 为本机 Chromium 可执行文件后，`node --test tests/official-examples-browser.test.mjs` 会在禁用外网访问的情况下逐项验证示例。
