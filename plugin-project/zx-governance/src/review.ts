import type { Question } from './corpus.ts'
import type { Row, State } from './shared.ts'

type Selection = Question & { answeredRef: string }
export interface Snapshot {
  mode: State['mode']
  fingerprint: string
  engine: string
  at: string
  rows: Selection[]
}

/** Preserve only the last complete run. Never transfer a human grade into a rerun. */
export function snapshot(s: State): Snapshot | undefined {
  if (!s.rows.length || s.rows.length !== s.questions.length) return
  const rows = s.rows.map(({query, ref, expected, answeredRef}) => ({query, ref, expected, answeredRef}))
  return { mode: s.mode, fingerprint: s.fingerprint, engine: s.engine, at: new Date().toISOString(), rows }
}

function identity(q: Question) {
  return JSON.stringify([q.query, q.ref, q.expected])
}

export function compareRuns(s: State) {
  const previous = s.previous
  if (!previous || previous.mode !== s.mode || previous.fingerprint !== s.fingerprint) return
  const old = new Map(previous.rows.map(q => [identity(q), q.answeredRef === q.ref]))
  const delta = { improved: [] as number[], regressed: [] as number[], same: 0, unmatched: 0 }
  s.rows.forEach((q, i) => {
    const before = old.get(identity(q))
    if (before === undefined) delta.unmatched++
    else if (before === (q.answeredRef === q.ref)) delta.same++
    else if (before) delta.regressed.push(i)
    else delta.improved.push(i)
  })
  return delta
}

export function issue(row: Row) {
  if (!row.ref && row.answeredRef) return '应拒未拒'
  if (row.ref && !row.hits.some(c => c.ref === row.ref)) return '漏召回'
  if (row.ref && !row.answeredRef) return '误拒答'
  if (row.answeredRef !== row.ref) return '选错条款'
  return row.correct === false ? '人工判错' : ''
}

const severity = ['应拒未拒', '选错条款', '漏召回', '误拒答', '人工判错', '']

export function reviewOrder(rows: Row[], regressed: number[] = []) {
  const worse = new Set(regressed)
  return rows.map((row, i) => ({
    i, priority: worse.has(i) ? -1 : severity.indexOf(issue(row)),
  })).sort((a, b) => a.priority - b.priority).map(entry => entry.i)
}

export function nextReview(rows: Row[], regressed: number[] = []) {
  const order = reviewOrder(rows, regressed)
  return order.find(i => rows[i].correct === null) ?? order[0] ?? 0
}

/** One acknowledged request at a time, so a reload can continue from the persisted cursor. */
export async function runBatch(initial: State, restart: boolean,
  send: (restart: boolean) => Promise<State>, pause: () => boolean) {
  let state = initial
  while (!pause() && (restart || state.rows.length < state.questions.length)) {
    const before = restart ? 0 : state.rows.length
    const next = await send(restart)
    if (next.mode !== initial.mode || next.step !== 4 || next.fingerprint !== initial.fingerprint ||
        next.revision !== state.revision + 1 || next.questions.length !== initial.questions.length ||
        next.rows.length <= before || next.rows.length > next.questions.length) {
      throw new Error('评测进度异常，已停止。请刷新核对最新记录。')
    }
    state = next
    restart = false
  }
  return state
}
