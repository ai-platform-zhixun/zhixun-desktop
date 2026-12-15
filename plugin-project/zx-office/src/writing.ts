/** Only complete, protocol-free HTML blocks can be previewed or adopted. */
const block = /^(?:h[1-6]|p|ul|ol|table|pre|blockquote|formula)$/i
const inline = /^(?:li|strong|em|u|s|a|br|thead|tbody|tr|th|td|code|img|span|b|i)$/i
const protocol = /(?:<|&lt;|\\u003c|＜)\s*\/?\s*(?:[|｜]\s*)?(?:[\w.-]+:)?(?:tool(?:[\s_｜|.-]*(?:calls?|use|response|results?))?|function(?:[\s_-]*call)?|invoke|parameter|arguments|think|assistant|system|im_start|DSML)\b|["'](?:tool_calls?|function_call)["']\s*:|["']name["']\s*:\s*["'](?:write_document|insert_content|apply_ops|replace_blocks)["']/i

/** @param text Generated content. @returns Whether a tool envelope leaked into the reply. */
export function hasProtocol(text: string): boolean {
  return protocol.test(text)
}

/** @param raw Cumulative writer deltas. @returns Safe prefix and a forced partial flag for an unfinished tail. */
export function writerFragment(raw: string, original: readonly string[] = []): { text: string; complete?: false } {
  const html = raw.trim().replace(/^\x60\x60\x60(?:html)?\s*/i, '').replace(/\s*\x60\x60\x60$/, '')
  const stack: string[] = []
  let end = 0
  let cursor = 0
  // Hold a matching prefix until it diverges. Drop only an exact echo of the
  // entire multi-paragraph source at the beginning of a new continuation.
  let matching = original.length >= 2
  let matched = 0
  let start = 0
  for (const match of html.matchAll(/<([^<>]*)>/g)) {
    const gap = html.slice(cursor, match.index)
    if ((!stack.length && gap.trim()) || gap.includes('<')) break
    const tag = /^([/]?)([a-z][a-z0-9]*)(?:\s[^<>]*)?\/?$/i.exec(match[1]!)
    if (!tag) break
    const name = tag[2]!.toLowerCase()
    if (tag[1]) {
      if (stack.pop() !== name) break
    } else {
      if (!block.test(name) && (!stack.length || !inline.test(name))) break
      if (name !== 'br' && name !== 'img') stack.push(name)
    }
    cursor = match.index + match[0].length
    if (stack.length === 0) {
      const part = html.slice(end, cursor)
      if (hasProtocol(part)) break
      if (matching) {
        const paragraph = /^\s*<(p|h[1-6])>([^<>]+)<\/\1>$/i.exec(part)
        if (!paragraph || paragraph[2] !== original[matched]) matching = false
        else if (++matched === original.length) {
          start = cursor
          matching = false
        }
      }
      if (part.replace(/<[^>]*>/g, '').trim() || /<img\s/i.test(part)) end = cursor
    }
  }
  if (matching || start >= end) return { text: '', complete: false }
  const text = html.slice(start, end).trimStart()
  // Do not return complete:true. The transport may still report a token limit.
  return end && end === html.length ? { text } : { text, complete: false }
}

/** @param error Transport error. @returns True for a transient failure before any usable block arrived. */
export function retryWriter(error: string): boolean {
  return /empty (?:reply|stream)|timeout|timed out|network|ECONNRESET|fetch failed|网络|超时|格式异常|无有效正文/i.test(error)
    && !/401|403|429|quota|额度|密钥|授权|限流|鉴权|认证/i.test(error)
}

/** Chinese messages use the existing native assistant reply and partial-draft actions. */
export const writingNotice = {
  conflict: '你修改了正在生成的内容，智询已停写。当前正文已保留，请检查后保存，续写时请指定起点。',
  rewrite: '整篇改写期间原文有变化，智询已停写。请核对当前正文后再修改。',
  discarded: '已放弃本次未完成的草稿。你可以重新生成。',
  adopted: '已采用部分草稿。请检查末段，继续时请说明从哪里续写。',
  position: '未能确认插入位置，正文未改动。请说明要在文末续写，或指定具体段落。',
  changed: '原文已变化，本次写入已停止。请核对内容后重新指定位置。',
  plan: '模型未提供写作提纲。请重新生成。',
  failed: '未收到有效正文，请检查写作记录后重试。',
  invalid: '未收到有效正文，已拦截异常格式。请重新生成。',
  stopped: '已停止生成，未写入新草稿。',
} as const
