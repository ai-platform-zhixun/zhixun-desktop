/** Apply signed enterprise market policy through the loaded Desktop market contribution. */
import type { Context } from '@deepseek-ai/cordis'

interface MarketEmergencyResult {
  sequence: number
  stopped: boolean
  targets: Array<{ pluginId: string; version: string }>
}

/** Wait for Desktop to place an enterprise Windows Host under job supervision before loading plugins. */
export async function waitForMarketSupervision(): Promise<void> {
  if (process.env.ZHIXUN_MARKET_SUPERVISED !== '1') return
  await new Promise<void>((resolve, reject) => {
    function finish(error?: Error) {
      clearTimeout(deadline)
      process.off('disconnect', onDisconnect)
      process.off('message', onMessage)
      if (error) reject(error)
      else resolve()
    }
    function onDisconnect() { finish(new Error('Desktop disconnected before confirming market Host supervision.')) }
    function onMessage(message: unknown) {
      if (typeof message === 'object' && message !== null && 'type' in message && message.type === 'market-supervision-ready') finish()
    }
    const deadline = setTimeout(() => finish(new Error('Desktop did not confirm market Host supervision.')), 10_000)
    process.once('disconnect', onDisconnect)
    process.on('message', onMessage)
    if (!process.connected) onDisconnect()
  })
}

declare module '@deepseek-ai/cordis' {
  interface Context {
    zhixunMarketRuntime: { applyEmergency(): Promise<MarketEmergencyResult> }
  }
}

/**
 * Wait for owned market entries to stop before replying to the Desktop supervisor.
 * @param ctx The running managed Desktop Host context.
 * @returns The applied policy sequence and affected local releases.
 */
export function applyMarketEmergency(ctx: Context): Promise<MarketEmergencyResult> {
  const market = ctx.get('zhixunMarketRuntime')
  if (market === undefined) throw new Error('The managed market runtime is unavailable.')
  return market.applyEmergency()
}
