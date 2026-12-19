/** Host-only HTTP access to a single local WeKnora knowledge base. */
import { request as http, type IncomingMessage } from 'node:http'
import { request as https } from 'node:https'
import { Notice } from './shared.ts'

/** Only local, display-safe messages may cross the host bridge. */
export class WeKnoraError extends Notice {
  override name = 'WeKnoraError'
}

const invalidResponse = 'WeKnora 返回的数据与授权库或文档不符，请核对版本及权限。'

function object(data: unknown): Record<string, unknown> {
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new WeKnoraError(invalidResponse)
  return data as Record<string, unknown>
}

function checkId(value: unknown): asserts value is string {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(value)) {
    throw new WeKnoraError('请核对 WeKnora 知识库或文档编号。')
  }
}

async function receive(response: IncomingMessage): Promise<unknown> {
  try {
    if (response.statusCode === 401 || response.statusCode === 403) {
      throw new WeKnoraError('WeKnora 拒绝访问，请核对宿主密钥和知识库权限。')
    }
    if (response.statusCode !== 200 && response.statusCode !== 201) {
      throw new WeKnoraError('WeKnora 请求失败，请检查本机服务和接口地址。')
    }
    const chunks: Buffer[] = []
    let size = 0
    for await (const chunk of response) {
      size += chunk.length
      if (size > 2 * 1024 * 1024) throw new WeKnoraError('WeKnora 响应过大，请缩小资料范围。')
      chunks.push(chunk)
    }
    const text = new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks))
    const result = object(JSON.parse(text))
    if (result.success !== true || !('data' in result)) throw new WeKnoraError(invalidResponse)
    return result.data
  } finally {
    response.destroy()
  }
}

/**
 * @param env Host settings. The renderer cannot supply credentials or an origin.
 * @returns A restricted client, or undefined when the connection is unconfigured.
 */
export function createWeKnora(env: Record<string, string | undefined> = process.env) {
  const { WEKNORA_BASE_URL: base, WEKNORA_API_KEY: key, ZX_GOVERNANCE_KB: allowed } = env
  if (!base || !key || !allowed) return undefined
  checkId(allowed)
  const match = /^(https?:\/\/(?:127\.0\.0\.1|\[::1\])(?::([1-9]\d{0,4}))?)(?:\/api\/v1)?\/?$/.exec(base)
  if (!match || Number(match[2]) > 65535 || !/^[!-~]{1,4096}$/.test(key)) {
    throw new WeKnoraError('请核对 WeKnora 本机回环地址、端口和宿主密钥。')
  }
  const api = match[1] + '/api/v1'
  const send = api.startsWith('https:') ? https : http
  const headers = { 'X-API-Key': key, 'Content-Type': 'application/json' }
  const kbPath = '/knowledge-bases/' + allowed

  async function request(path: string, signal: AbortSignal, body?: object) {
    signal.throwIfAborted()
    try {
      // A direct one-shot connection avoids inherited proxy settings and redirect handling.
      const response = await new Promise<IncomingMessage>((resolve, reject) => {
        const req = send(api + path, {
          agent: false, method: body ? 'POST' : 'GET',
          signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
          headers,
        }, resolve)
        req.on('error', reject)
        req.end(body ? JSON.stringify(body) : undefined)
      })
      const data = await receive(response)
      signal.throwIfAborted()
      return data
    } catch (error) {
      signal.throwIfAborted()
      if (error instanceof WeKnoraError) throw error
      throw new WeKnoraError('无法读取 WeKnora 响应，请检查本机服务是否可用。')
    }
  }

  async function detail(id: string, signal: AbortSignal) {
    checkId(id)
    const data = object(await request('/knowledge/' + id, signal))
    if (data.id !== id || data.knowledge_base_id !== allowed || data.type !== 'manual') {
      throw new WeKnoraError(invalidResponse)
    }
    return data
  }

  return {
    async list(signal: AbortSignal) {
      const data = object(await request(kbPath, signal))
      if (data.id !== allowed || typeof data.name !== 'string' || !data.name.trim() || data.name.length > 512) {
        throw new WeKnoraError(invalidResponse)
      }
      return [{ id: allowed, name: data.name }]
    },

    async ingest(kb: string, title: string, content: string, signal: AbortSignal) {
      if (kb !== allowed) throw new WeKnoraError('只能写入宿主已授权的知识库。')
      if (!title.trim() || title.length > 512 || !content.trim() || content.length > 400000 ||
        Array.from(content).length > 200000) throw new WeKnoraError('请核对入库标题及正文长度。')
      const data = object(await request(kbPath + '/knowledge/manual', signal, { title, content, status: 'publish' }))
      checkId(data.id)
      if (data.knowledge_base_id !== allowed || data.type !== 'manual') throw new WeKnoraError(invalidResponse)
      return data.id
    },

    async status(id: string, signal: AbortSignal): Promise<'ready' | 'pending' | 'failed'> {
      const data = await detail(id, signal)
      switch (data.parse_status) {
        case 'completed':
          return data.enable_status === 'disabled' || object(data.metadata).status !== 'publish' ? 'failed' : 'ready'
        case 'pending':
        case 'processing':
        case 'finalizing':
          return 'pending'
        default:
          return 'failed'
      }
    },

    async read(id: string, signal: AbortSignal) {
      const data = await detail(id, signal)
      const metadata = object(data.metadata)
      if (data.parse_status !== 'completed') throw new WeKnoraError('文档尚未解析完成，请稍后重试。')
      if (data.enable_status === 'disabled') throw new WeKnoraError('该文档已停用，请核对候选库。')
      if (metadata.status !== 'publish' || typeof metadata.content !== 'string' || !metadata.content.trim()) {
        throw new WeKnoraError(invalidResponse)
      }
      return metadata.content
    },

    async search(kb: string, id: string, query: string, signal: AbortSignal) {
      checkId(id)
      if (kb !== allowed || !query.trim() || query.length > 4096) throw new WeKnoraError('请核对检索范围和问题长度。')
      const data = await request(kbPath + '/hybrid-search', signal, {
        query_text: query, knowledge_ids: [id], match_count: 5,
      })
      if (!Array.isArray(data) || data.length > 5) throw new WeKnoraError(invalidResponse)
      return data.map(item => {
        const hit = object(item)
        if (hit.knowledge_id !== id || (hit.knowledge_base_id !== undefined && hit.knowledge_base_id !== kb) ||
            typeof hit.content !== 'string' || !hit.content.trim() ||
            typeof hit.score !== 'number' || !Number.isFinite(hit.score)) throw new WeKnoraError(invalidResponse)
        return { knowledgeId: id, content: hit.content, score: hit.score }
      })
    },
  }
}
