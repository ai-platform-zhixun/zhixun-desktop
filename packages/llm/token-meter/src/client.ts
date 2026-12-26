/**
 * Client-namespace projection of token-meter's browser-safe contracts and folds.
 *
 * @module @deepseek-ai/dsh-token-meter/client
 */

export type * from './projection.ts'
export { deriveScopedTokenUsage, deriveTurnTokenUsage } from './turn-usage.ts'
export type { ScopedTokenAttempt, TurnTokenUsage, TurnTokenUsageRoute } from './turn-usage.ts'
