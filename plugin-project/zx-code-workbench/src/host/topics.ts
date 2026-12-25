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

const navigation = 'plugin-project/zx-visual-workbench/src/client/sessionNavigation.ts'
const drawer = 'plugin-project/dsh-worktable/01_content/src/client/drawer-order.tsx'
const policy = 'apps/desktop/src/mandatory-update-policy.ts'
const sessions = 'packages/client/ui-session-status/src/client/status.ts'

// Office can be opened as its own authorized project or physically present in a desktop tree.
function officeTopics(src: string) {
  const word = src + 'word-context.ts'
  return [
    {
      id: 'word-history',
      title: 'Word 长对话如何保留上下文',
      summary: 'editorHistory 先为已确认的任务摘要和个人偏好分配空间，再从最近一轮向前保留完整对话。放不下时，earlierContext 从更早的内容提取临时摘录。',
      terms: ['Word', '文档工作台', '长对话', '上下文', '早期对话', '任务摘要', 'editorHistory'],
      refs: [[word, 'editorHistory'], [word, 'earlierContext']],
    },
    {
      id: 'office-search',
      title: '办公搜索与文件名匹配',
      summary: 'conversationHistory 调用 history-match.ts 中的 match，先匹配 Excel、PPT 标签和文件名，再检查用户与助手的可见消息。工具内容和附件路径不参与匹配。',
      terms: ['办公搜索','搜索','文件名','Excel','PPT','全角','conversationHistory'],
      refs: [[src + 'conversation-history.ts', 'conversationHistory'], [src + 'history-match.ts', 'match']],
    },
  ] as const
}

/** Each desktop topic starts at a caller and cites a definition it calls directly. */
export const desktopTopics = [
  {
    id: 'visual-history',
    title: '从会话历史找回数图',
    summary: '打开数图时，loadSessionWorkbench 用会话、作品和修订号请求指定版本。readWorkbenchReceipt 校验会话归属，随后加载函数比对作品 ID 和修订号，拒绝不匹配的结果。',
    terms: ['数图', '对话历史', '历史会话', '会话历史', '找回', '以前做的图', '修订号', 'revisionId', 'loadSessionWorkbench'],
    refs: [[navigation, 'loadSessionWorkbench'], [navigation, 'readWorkbenchReceipt']],
  },
  {
    id: 'drawer',
    title: '工作台抽屉的固定入口',
    summary: '在工作台管理中将入口置顶或拖动排序。move 调整可见入口的顺序，write 更新内存、尝试保存到本机，并通知其他抽屉视图。',
    terms: ['工作台抽屉', '抽屉', '固定入口', '快捷入口', '调整顺序', '置顶', 'drawer'],
    refs: [[drawer, 'move'], [drawer, 'write']],
  },
  {
    id: 'desktop-policy',
    title: '桌面端强制更新策略',
    summary: 'resolveDesktopPolicyConfig 校验更新策略的轮询间隔、退避上限和认证方式。origin 检查服务地址及允许打开的页面来源，拒绝携带凭据或查询参数的地址。',
    terms: ['强制更新', '更新策略', '轮询间隔', '退避', '更新地址', 'resolveDesktopPolicyConfig'],
    refs: [[policy, 'resolveDesktopPolicyConfig'], [policy, 'origin']],
  },
  {
    id: 'session-status',
    title: '会话状态与未读提醒',
    summary: 'publishStatus 汇总会话运行状态、待处理交互和完成未读标记。sameSessionStatus 逐项比较新旧快照，状态未变时跳过通知。',
    terms: ['未读', '会话状态', '未读提醒', '待处理交互', 'publishStatus', 'completionUnread'],
    refs: [[sessions, 'publishStatus'], [sessions, 'sameSessionStatus']],
  },
  ...officeTopics('plugin-project/zx-office/src/'),
] as const

const standaloneOfficeTopics = officeTopics('src/')

export function topicsFor(kind: 'desktop' | 'server' | 'generic') {
  if (kind === 'server') return serverTopics
  return kind === 'desktop' ? desktopTopics : standaloneOfficeTopics
}

/** Starter topics are available only after their source references resolve. */
export type TopicDefinition = (typeof serverTopics | typeof desktopTopics)[number]
