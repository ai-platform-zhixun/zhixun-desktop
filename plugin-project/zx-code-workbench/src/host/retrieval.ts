import { DatabaseSync } from 'node:sqlite'
import { moduleName } from './knowledge.ts'
import type { CodeSymbol, IndexedSymbol } from '../shared/contracts.ts'

const segmenter = new Intl.Segmenter('zh-CN', { granularity: 'word' })
const hanRun = /\p{Script=Han}+/gu
const words = /[\p{Letter}\p{Number}]+/gu

function codeWords(text: string): string {
  return text.normalize('NFKC')
    .replace(/(\p{Ll}|\p{Number})(\p{Lu})/gu, '$1 $2')
    .replace(/(\p{Lu})(\p{Lu}\p{Ll})/gu, '$1 $2')
    .toLowerCase()
}

function tokens(text: string): string[] {
  return codeWords(text).replace(hanRun, run => Array.from(segmenter.segment(run), item => item.segment).join(' '))
    .match(words) ?? []
}

/**
 * Create one in-memory index for a verified project catalog.
 * @param symbols - Authorized definitions from a single index generation.
 * @returns The search handle. Its owner must close it on index replacement or disposal.
 */
export function createSymbolSearch(symbols: readonly IndexedSymbol[]) {
  const db = new DatabaseSync(':memory:')
  const byUid = new Map<string, CodeSymbol>()
  try {
    db.exec(`CREATE VIRTUAL TABLE symbols USING fts5(
      uid UNINDEXED, exact_name, searchable_name, path, source, scope UNINDEXED, tokenize='porter unicode61'
    )`)
    // Batch FTS writes to avoid repeatedly merging partial search indexes.
    db.exec('BEGIN')
    const insert = db.prepare('INSERT INTO symbols VALUES (?, ?, ?, ?, ?, ?)')
    for (const { text, ...symbol } of symbols) {
      if (byUid.has(symbol.uid)) throw new Error('索引中存在重复的符号标识。')
      byUid.set(symbol.uid, symbol)
      insert.run(symbol.uid, symbol.name.normalize('NFKC').toLowerCase(),
        tokens(symbol.name).join(' '), tokens(symbol.relativePath).join(' '), tokens(text).join(' '), moduleName(symbol.relativePath))
    }
    db.exec('COMMIT')
  } catch (error) {
    db.close()
    throw error
  }
  const search = db.prepare(`SELECT uid FROM symbols WHERE symbols MATCH ? AND (? IS NULL OR scope = ?)
    ORDER BY exact_name IN (SELECT value FROM json_each(?)) DESC, bm25(symbols, 0, 15, 8, 2, 1), uid LIMIT ?`)

  return {
    /**
     * Retrieve candidates without exposing the indexed source text.
     * @param question - The original question.
     * @param suggestedTerms - Optional short terms supplied by the current session.
     * @param limit - Maximum number of distinct candidates from this index.
     * @returns Ranked symbols. An empty list means no candidate was retrieved.
     */
    find(question: string, suggestedTerms: readonly string[] = [], limit = 3, scope: string | null = null): CodeSymbol[] {
      if (!Number.isSafeInteger(limit) || limit < 1 || limit > 30) throw new RangeError('检索结果上限须为 1 至 30。')
      const hints = suggestedTerms.slice(0, 12).map(term => term.trim().slice(0, 300))
      const input = [question.slice(0, 300), ...hints]
      const literal = input[0].normalize('NFKC').match(/[A-Za-z][A-Za-z0-9_]*/g) ?? []
      const exactHints = hints.filter(term => /^[A-Za-z][A-Za-z0-9_]*$/.test(term) && /[a-z][A-Z]|_/.test(term))
      const exact = Array.from(new Set([...literal, ...exactHints]
        .filter(term => term.length > 1).map(term => term.toLowerCase()))).slice(0, 40)
      const segmented = new Set(input.flatMap(tokens).filter(term => Array.from(term).length > 1))
      const hintTokens = hints.map(tokens)
      const closePhrases = new Set(hintTokens.filter(phrase => phrase.length >= 2 && phrase.length <= 5)
        .map(phrase => `NEAR(${phrase.map(term => `"${term}"`).join(' ')}, 5)`))
      const clauses = [...exact.map(term => `exact_name:"${term}"`), ...closePhrases, ...Array.from(segmented, term => `"${term}"`)].slice(0, 80)
      if (clauses.length === 0) return []
      const frequency = new Map<string, number>()
      for (const hint of hintTokens) {
        for (const term of new Set(hint)) {
          if (Array.from(term).length >= 3) frequency.set(term, (frequency.get(term) ?? 0) + 1)
        }
      }
      const common = Array.from(frequency).filter(([, count]) => count >= Math.max(2, Math.ceil(hints.length / 3)))
        .sort((left, right) => right[1] - left[1]).slice(0, 3).map(([term]) => `"${term}"`)
      if (common.length === 0) {
        return search.all(clauses.join(' OR '), scope, scope, JSON.stringify(exact), limit).map(row => byUid.get(String(row.uid))!)
      }
      // A concept repeated across several suggestions deserves its own retrieval pass.
      // This keeps one-off model guesses from displacing the main concept.
      const scores = new Map<string, number>()
      const pool = Math.max(12, limit * 4)
      for (const [expression, weight] of [[clauses, 1], [common, 2]] as const) {
        search.all(expression.join(' OR '), scope, scope, JSON.stringify(exact), pool).forEach((row, rank) => {
          const uid = String(row.uid)
          scores.set(uid, (scores.get(uid) ?? 0) + weight / (3 + rank))
        })
      }
      const explicit = new Set(literal.map(term => term.toLowerCase()))
      const explicitMatch = (uid: string) => Number(explicit.has(byUid.get(uid)!.name.toLowerCase()))
      return Array.from(scores).sort(([left, scoreLeft], [right, scoreRight]) =>
        explicitMatch(right) - explicitMatch(left) || scoreRight - scoreLeft)
        .slice(0, limit).map(([uid]) => byUid.get(uid)!)
    },
    close() {
      db.close()
    },
  }
}
