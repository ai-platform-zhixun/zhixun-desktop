# CodeWiki 2.0 文档联动试验

## 已验证的范围

本机试装 [FSoft-AI4Code/CodeWiki](https://github.com/FSoft-AI4Code/CodeWiki/blob/main/README.md) 2.0.0，核对源码 LICENSE 为 MIT。Python 3.13.5 隔离环境位于研发资料 RepoWiki-research/runtimes/codewiki-2。只安装本轮依赖分析所需组件，未部署 Web、MCP、模型代理和远程渲染。员工插件不依赖 Python。没有把项目源码或笔记发往外网。

本机由源码构建的 wheel 可直接导入 DependencyParser，但 pyproject.toml 包清单缺少 codewiki.src.be.updater。增量试验比对已安装解析器与同版源码的字节后，将该版后端源码目录追加到 Python 包路径，读取 graph_diff。正式部署应先固定完整包和依赖清单。原项目还有基于 Git 分支的依赖及联网渲染路径，不能直接拷贝当前开发环境到生产机。

## 实测证据

[离线分析](../scripts/research/codewiki.py) 在临时目录生成 approval.ts 与 policy.ts。Python 审计钩子阻止套接字连接、解析、监听及启动子进程。解析出两个模块、四个函数，三个依赖。按依赖优先排列，先处理 valid，再处理 rollback，最后处理 approve 和 indirect。将判断条件从大于零改成大于等于零后，diff_graphs 只标记 valid 的函数体变化，接口和边集未变。

[知识联调](../scripts/research/codewiki-bridge.mjs) 用同一份合成输入建立插件项目索引，核验 current.json 指定的图谱摘要。文件、声明行和名称完全匹配才绑定。四个定义均唯一匹配。approve → rollback、rollback → valid 两条关系得到插件支持。CodeWiki 把 any 类型的 api.rollback 也指向同名函数，该条单列待复核。

试验在临时知识目录 drafts 下按代次保存并读回更新建议。建议复查 valid、rollback、approve 三个页面。图谱未合并推断，笔记数仍为零。试验结束自动清理。变更传播规则由桥接脚本实现，尚未生成或发布模型撰写的文档。

## 服务端实际快照

[同源核对脚本](../scripts/research/codewiki-server.mjs) 校验本机 zhixun-server 项目 ID、代次、图谱摘要与当前源码指纹。试点代次 770d465516，读取 54 个授权文件，临时目录仅放相同源码内容，不带原始 Git 仓库、配置或笔记。执行官方解析器后清除副本，保留汇总数字。

CodeWiki 返回 53 个模块、483 个节点。按相对文件名、定义行和符号名严格匹配到 363 个节点。1275 条依赖里有 924 条两端都能定位，512 条同时在插件中有同向静态调用。剩余关系可能来自依赖语义、回调归属、推断或提取差异，不能直接按准确率解释。建议文档页绑定这批可映射符号，其他位置等待人工核实。此试验没有向项目知识目录发布页面。

## 复现与后续部署

已准备环境下从插件根运行以下命令。

```powershell
$homeDir = 'D:\AI_Project_Dev\RepoWiki-research\runtimes\codewiki-2'
& "$homeDir\.venv\Scripts\python.exe" -I -X utf8 scripts/research/codewiki.py
node scripts/research/codewiki-bridge.mjs
node scripts/research/codewiki-server.mjs
```

新开发机须准备同版源码 upstream、uv 和 Python 3.13。当前源码 pyproject.toml 的 SHA256 为 c8cca575da265f2b48de20508442bc853ac7852ebccd90f1978b608c36217154。联网准备时仅下载解析依赖和分词词表，部署前复核来源和摘要。已保留本机安装清单 analysis.lock。

```powershell
$homeDir = 'D:\AI_Project_Dev\RepoWiki-research\runtimes\codewiki-2'
$python = "$homeDir\.venv\Scripts\python.exe"
uv venv --python 3.13 --no-python-downloads "$homeDir\.venv"
uv pip install --python $python --no-deps "$homeDir\upstream"
uv pip install --python $python --only-binary :all: -r "$homeDir\analysis.lock"
$env:TIKTOKEN_CACHE_DIR = "$homeDir\encoding"
& $python -I -c "import tiktoken; tiktoken.encoding_for_model('gpt-4')"
```

后续建议按批准提交启动内网文档任务，阶段一只生成复核清单。阶段二使用已授权内网模型生成带来源的草稿，禁用外部图表渲染，逐段绑定代码位置。源码版本变化即停止发布。人工审核后再开放只读文档查询，MCP 仅返回项目范围内的数据。未经复核的文档不进入确定调用边，也不推断测试已覆盖。
