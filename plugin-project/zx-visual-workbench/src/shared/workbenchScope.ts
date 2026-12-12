const developmentComponents = new Set(['process.data-lineage', 'dsh-context.agent-graph'])

export const allowsWorkbenchComponent = (id: string): boolean => !developmentComponents.has(id)

const developmentDiagram = /(?:系统|软件|微服务|技术|应用|部署)架构(?:图|设计|分层|\s*$)|架构图|部署拓扑|网络拓扑图|时序图|(?<!分)类图|用例图|实体关系图|接口调用图|数据血缘图|(?:接入层|服务层|数据层).{0,38}(?:调用|依赖|链路)|\b(?:uml|er diagram|architecture diagram|sequence diagram|deployment topology|class diagram|data lineage diagram)\b/iu
const businessArchitecture = /(?:组织|业务|部门|人员|团队)(?:结构|架构)(?:图)?/gu
const words = new Intl.Segmenter('zh', { granularity: 'word' })

/** Keep explicitly technical diagram requests out while retaining business reports and relationships. */
export function isDevelopmentDiagramRequest(brief: string): boolean {
  return brief.split(/[，,。；;\n]/u).some(clause => {
    const request = clause.replace(businessArchitecture, '')
    for (const match of request.matchAll(new RegExp(developmentDiagram.source, 'giu'))) {
      // In a phrase such as 各类图书, 图 belongs to the following noun.
      if (match[0] === '类图') {
        const token = words.segment(request).containing(match.index + 1)?.segment
        if (token && token !== '图' && token !== '类图') continue
      }
      if (!/(?:不要|不用|无需|不需要|先别|暂不|不画|不做|排除|别放|去掉|移除|删除|skip|without|exclude)\s*(?:生成|绘制|画|制作|展示|做|包含|the )?\s*$/iu.test(request.slice(0, match.index))) return true
    }
    return false
  })
}

export const DEVELOPMENT_DIAGRAM_MESSAGE = '数图工作台用于业务数据可视化。系统架构、部署拓扑和 UML 等开发图请使用独立的技术制图工具。'
