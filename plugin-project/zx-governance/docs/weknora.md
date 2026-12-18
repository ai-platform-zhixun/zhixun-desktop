# WeKnora 候选库接入

仅将已获授权的内容写入独立候选库。入库会在 WeKnora 内发布并启动索引，库内其他有权检索的人可能立即看到资料。工作台的人工验收只控制本工作台的查询入口。上线前另行核对企业权限、模型、版本和访问隔离。

## 宿主配置

在启动智询的宿主进程中注入下列环境变量，修改后重启。三项缺一时仅可演练。密钥由管理员通过受控环境提供，勿写入聊天、安装包、前端配置或仓库。

| 变量 | 取值 |
| --- | --- |
| `WEKNORA_BASE_URL` | 仅接受 HTTP 或 HTTPS 的 `127.0.0.1` 和 `[::1]`，例如 `http://127.0.0.1:8080`。可带 `/api/v1`，不接受其它路径、凭据、查询参数或重定向。 |
| `WEKNORA_API_KEY` | 仅授权候选库详情、手工文档发布、详情及混合检索的专用密钥。 |
| `ZX_GOVERNANCE_KB` | 单一文档型候选库 ID。编号只含字母、数字、下划线和连字符，最多 128 位。 |

本机端口必须属于可信 WeKnora 服务或企业批准的本机代理。独立限制后端密钥的知识库权限，确保 WeKnora 解析、向量化和模型调用均在批准环境内。插件无法限制本机服务自身的出站网络。

## 接口核对

宿主直连固定的 `/api/v1` 路由，使用 `X-API-Key`。每次请求上限 15 秒，每份响应上限 2 MiB。返回必须包含 `success: true` 和 `data`。不自动重试写入。发生超时或断连时，先在候选库按标题、版本和摘要前缀核对。找到文档后用编号关联并核验正文，确认未写入后才解除写入锁。

| 操作 | HTTP 路由 | 校验 |
| --- | --- | --- |
| 确认候选库 | `GET /knowledge-bases/{kb}` | 只返回指定库的编号和名称。 |
| 入库 | `POST /knowledge-bases/{kb}/knowledge/manual` | 发送标题、Markdown 正文和 `status=publish`，校验返回的库、文档类型和编号。 |
| 核验 | `GET /knowledge/{id}` | 核对库、文档编号及类型，从 `metadata.content` 取回已发布正文。解析等待、处理中及收尾阶段均需等待，完成后再验收。 |
| 检索 | `POST /knowledge-bases/{kb}/hybrid-search` | 发送 `query_text`、单元素 `knowledge_ids` 和 `match_count=5`。跨文档、跨库或格式异常会使本次查询失败。 |

接口依据为腾讯 WeKnora 主线的[认证中间件](https://github.com/Tencent/WeKnora/blob/main/internal/middleware/auth.go)、[知识库处理器](https://github.com/Tencent/WeKnora/blob/main/internal/handler/knowledgebase.go)、[文档处理器](https://github.com/Tencent/WeKnora/blob/main/internal/handler/knowledge.go)、[文档字段](https://github.com/Tencent/WeKnora/blob/main/internal/types/knowledge.go)和[检索字段](https://github.com/Tencent/WeKnora/blob/main/internal/types/search.go)。主线可能变化，部署前需用实际版本和合成资料复核上述接口。

## 本地复验

在插件源码目录使用 Node.js 24.9 或更高版本执行 `node --test tests/weknora.test.mjs`。测试使用临时回环 HTTP 服务和合成凭据，覆盖发布、回读、解析、检索、拒绝越权、异常和取消。真实服务的权限、索引质量及断网运行需另行验收。
