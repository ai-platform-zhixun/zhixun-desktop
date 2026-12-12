/** Starter knowledge for the Zhixun server. Each entry resolves against the active source index. */
export const serverTopics = [
  {
    id: 'market',
    title: '插件市场与审批',
    summary: '市场模块管理制品登记、上传、审核和发布。审批模块准备操作预览，确认时在存储提交过程中重新读取审批并执行。服务入口分别装配市场、配置和审批对象。',
    terms: ['插件', '市场', '审核', '审批', '发布', '下架', '制品', 'market', 'approval'],
    refs: [['src/market-approvals.ts', 'createMarketApprovals'], ['src/market.ts', 'createMarket'], ['src/server.ts', 'createMarketServer']],
  },
  {
    id: 'configuration',
    title: '员工配置与回退',
    summary: '配置模块按员工所属部门计算生效配置。发布会核对资源并登记配置版本。回退从历史快照读取此前的配置，处理资源解析后再生成当前配置。',
    terms: ['配置', '回退', '回滚', '部门', '员工', '签名', 'configuration', 'rollback'],
    refs: [['src/configuration.ts', 'applyRollback'], ['src/configuration.ts', 'resolveProfile'], ['src/configuration.ts', 'createConfiguration']],
  },
  {
    id: 'resource',
    title: '技能与 MCP 资源',
    summary: '服务启动时读取已批准资源并装配受管资源发布模块。运行时目录将已批准、受管和原生来源合并，并根据资源身份、权限和制品大小筛选。',
    terms: ['资源', '技能', 'MCP', '目录', 'skill', 'resource'],
    refs: [['src/server.ts', 'resourceCatalog'], ['src/resources.ts', 'loadApprovedResources'], ['src/resource-releases.ts', 'createResourceReleases']],
  },
  {
    id: 'updates',
    title: '客户端版本与更新',
    summary: '服务入口按配置打开更新库和最低版本策略。更新模块解析客户端版本及发布渠道，并提供文件读取和 HTTP Range 响应。',
    terms: ['客户端', '更新', '升级', '下载', '版本', '终端', 'update'],
    refs: [['src/software-updates.ts', 'softwareClient'], ['src/software-updates.ts', 'openSoftwareUpdatePolicy'], ['src/software-updates.ts', 'serveSoftwareFile']],
  },
] as const
