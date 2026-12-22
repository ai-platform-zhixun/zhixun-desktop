/** 制度条款、演练检索及人工评测的纯函数。 */

/** 单一版本的来源登记。 */
export type Source = { title: string; version: string; origin: string; text: string; excerpt?: boolean; filename?: string; audience?: string; effective?: string }
/** 条号与正文分开保存，条号在同一版本内唯一。 */
export type Clause = { ref: string; text: string }
/** 空条号标记无依据题。参考答案只供复核。 */
export type Question = { query: string; ref: string; expected: string }

const article = /第\s*([0-9０-９一二三四五六七八九十百千零〇]+)\s*条/u
const heading = new RegExp('^' + article.source, 'u')

/** 用数值比对中文条号与阿拉伯数字条号，展示沿用原文写法。 */
export function articleNumber(numeral: string): number {
  if (/^\d+$/.test(numeral)) return Number(numeral)
  const digits = '零一二三四五六七八九'
  const units = new Map([['十', 10], ['百', 100], ['千', 1000]])
  let number = 0
  let digit = 0
  let limit = 10000
  for (const c of numeral.replaceAll('〇', '零')) {
    const unit = units.get(c)
    if (unit) {
      if (unit >= limit || (!digit && (unit !== 10 || number))) return NaN
      number += (digit || 1) * unit
      limit = unit
      digit = 0
    } else {
      if (digit || !digits.includes(c)) return NaN
      digit = digits.indexOf(c)
    }
  }
  return number + digit
}

/**
 * 按行首条号分条，忽略前言与单行章节标题，缺正文、重号时拒绝整份材料。
 * @param text 用户导入的单份制度文本。
 * @returns 依照原文顺序排列的条款。
 */
export function splitClauses(text: string): Clause[] {
  const clauses: Clause[] = []
  const seen = new Set<number>()
  let current: Clause | undefined
  for (const raw of text.split(/\r\n?|\n/)) {
    const line = raw.trim()
    if (!line) continue
    const match = heading.exec(line)
    if (match) {
      const numeral = match[1]!.normalize('NFKC')
      const id = articleNumber(numeral)
      if (!Number.isSafeInteger(id) || id <= 0) throw new Error('条号无效，请使用正整数。')
      if (seen.has(id)) throw new Error('条号重复，请核对来源和版本。')
      seen.add(id)
      current = { ref: '第' + numeral + '条', text: line.slice(match[0].length).trim() }
      clauses.push(current)
    } else if (/^第[一二三四五六七八九十百千零〇\d]+[章节编]/u.test(line)) {
      current = undefined
    } else if (current) {
      current.text += (current.text ? '\n' : '') + line
    }
  }
  if (!clauses.length) throw new Error('请将每条正文另起一行，以“第一条”等条号开头。')
  if (clauses.some(c => !/[\p{L}\p{N}]/u.test(c.text))) throw new Error('条款缺少正文，请补齐。')
  return clauses
}

function normalizeQuery(value: string): string {
  return value.normalize('NFKC').toLowerCase().replace(/[\s\p{P}]/gu, '')
}

/**
 * 要求正例覆盖至少两条，另含无依据题，拒绝重复问题及失效引用。
 * @param questions 本轮评测集。
 * @param clauses 当前版本已解析的条款。
 */
export function validateQuestions(questions: Question[], clauses: Clause[]): void {
  const allowed = new Set(clauses.map(c => c.ref))
  const queries = new Set<string>()
  const refs = new Set<string>()
  for (const { query, ref, expected } of questions) {
    const key = normalizeQuery(query)
    if (!key || !expected.trim()) throw new Error('请填写问题和预期答案。')
    if (queries.has(key)) throw new Error('评测问题重复，请修改。')
    if (ref !== '' && !allowed.has(ref)) throw new Error('评测题引用的条号不存在。')
    refs.add(ref)
    queries.add(key)
  }
  if (!refs.has('') || refs.size < 3) throw new Error('请覆盖至少两个不同条号，并添加一道无依据拒答题。')
}

function bigrams(text: string): Set<string> {
  const chars = Array.from(normalizeQuery(text))
  return new Set(chars.slice(1).map((char, i) => chars[i] + char))
}

/**
 * 本地演练按明确条号或相邻字对检索，用逆文档频率降低常见词权重。
 * @param query 员工问题。
 * @param clauses 待检索版本的条款。
 * @returns 最多五条候选，证据不足时返回空数组。
 */
export function retrieve(query: string, clauses: Clause[]): Clause[] {
  const explicit = article.exec(query.normalize('NFKC'))
  if (explicit) {
    const id = articleNumber(explicit[1]!)
    return clauses.filter(c => articleNumber(c.ref.slice(1, -1)) === id).slice(0, 1)
  }
  const terms = bigrams(query)
  if (!terms.size) return []
  const frequencies = new Map<string, number>()
  const candidates = clauses.map(clause => {
    const present = bigrams(clause.text)
    const matched = Array.from(terms).filter(term => present.has(term))
    for (const term of matched) frequencies.set(term, (frequencies.get(term) ?? 0) + 1)
    return { clause, matched }
  })
  const minMatch = Math.min(terms.size, Math.max(2, Math.ceil(terms.size / 4)))
  return candidates.filter(c => c.matched.length >= minMatch)
    .map(({ clause, matched }) => ({
      clause,
      score: matched.reduce((sum, term) => sum + Math.log(1 + clauses.length / frequencies.get(term)!), 0),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .map(c => c.clause)
}

function evidence(text: string): string {
  return text.normalize('NFKC').replace(/\s/gu, '')
}

/**
 * 只接受含完整条文的片段，避免把仅有条号或改动期限的旧版当作证据。
 * @param hits 已按服务相关度排序的片段。
 * @param clauses 当次核验的制度版本。
 * @returns 依次按片段排名、段内出现位置去重的前五条。
 */
export function matchHits(hits: { content: string }[], clauses: Clause[]): Clause[] {
  const bodies = clauses.map(clause => ({ clause, body: evidence(clause.text) }))
  const found = new Map<string, Clause>()
  for (const hit of hits) {
    const content = evidence(hit.content)
    const standalone = bodies.filter(item => item.body && content === item.body)
    const matches = bodies.map(({ clause, body }) => ({
      clause,
      index: standalone.length === 1 && content === body ? 0 : body ? content.indexOf(clause.ref + body) : -1,
    }))
      .filter(m => m.index !== -1).sort((a, b) => a.index - b.index)
    for (const { clause } of matches) {
      found.set(clause.ref, clause)
      if (found.size === 5) return Array.from(found.values())
    }
  }
  return Array.from(found.values())
}

/**
 * 正例按全部正例计分，未判定不记正确。反例以最终答复为准。
 * @param rows 条号、候选、人工判定及可选的最终回答条号。省略回答条号时按有无候选判断拒答。
 * @returns 召回率、人工正确率和拒答率，空分母取零。
 */
export function metrics(rows: { ref: string; hits: Clause[]; correct: boolean | null; answeredRef?: string }[]) {
  const positive = rows.filter(row => row.ref)
  const negative = rows.filter(row => !row.ref)
  return {
    recall: positive.filter(row => row.hits.slice(0, 5).some(hit => hit.ref === row.ref)).length / (positive.length || 1),
    accuracy: positive.filter(row => row.correct === true).length / (positive.length || 1),
    refusal: negative.filter(row => row.answeredRef === undefined ? !row.hits.length : row.answeredRef === '').length / (negative.length || 1),
  }
}
