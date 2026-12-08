import type { Context } from '@deepseek-ai/cordis'
import { createContextActivityDefinition } from './host/activity'
import { watchAttachmentChannel } from './host/attachment'
import { createToolAttribution } from './host/attribution'
import { watchActivityBackfill } from './host/backfill'
import { makeColdReadGate } from './host/coldRead'
import { watchCommandPageChannel } from './host/commandPages'
import { Config, historyBounds, resolveBounds } from './host/config'
import { createColdTimelineStates } from './host/coldTimeline'
import { watchDetailChannel, createDetailGate, type DetailChannelGate } from './host/detail'
import { watchDeltaChannel } from './host/delta'
import { DetailShadow } from './host/detailShadow'
import type { TimelineState } from './host/foldState'
import { observeOf } from './host/postRoute'
import { createFallbackActivityDefinition, createFallbackHeadersDefinition, createFallbackTimelineDefinition } from './host/fallback'
import { watchFactsChannel } from './host/facts'
import { watchHistoryChannel } from './host/history'
import { watchHeadsChannel } from './host/headsRoute'
import { watchFleetChannel } from './host/fleet'
import { createContextHeadersDefinition } from './host/headers'
import { watchOverviewRoute } from './host/overview'
import { watchPromptInjection } from './host/promptInjection'
import { watchStepIdentity } from './host/stepIdentity'
import { watchSkillCatalog } from './host/skills'
import { watchSnapshotRoute } from './host/snapshotRoute'
import { watchTimelineRowSweep } from './host/sweep'
import { createContextTimelineDefinition } from './host/timeline'
import { detectHarnessVersion } from './host/version'
import { meetsBaseline } from './shared/version'
import { createOverviewCache } from './host/overviewCache'
import { startFoldWorkerChannel } from './host/foldWorker'

export const name = 'dsh-context'

const OVERVIEW_WARM_DELAY_MS = 100

export const inject = ['sessionProjections']

export { Config } from './host/config'
export function apply(ctx: Context, config: Config): void {
  const coldReads = makeColdReadGate()
  const harnessVersion = detectHarnessVersion(ctx)
  watchSkillCatalog(ctx)
  watchFleetChannel(ctx, coldReads)
  watchAttachmentChannel(ctx, coldReads)
  if (harnessVersion !== undefined && !meetsBaseline(harnessVersion)) {
    ctx.sessionProjections.register(createFallbackTimelineDefinition(harnessVersion) as never)
    ctx.sessionProjections.register(createFallbackHeadersDefinition() as never)
    ctx.sessionProjections.register(createFallbackActivityDefinition() as never)
    return
  }
  const attribution = createToolAttribution(ctx, harnessVersion)
  watchStepIdentity(ctx)
  const gate = createDetailGate(ctx)
  const bounds = resolveBounds(config)
  const shadow = new DetailShadow(ctx, historyBounds(bounds), coldReads, () => observeOf(ctx))
  watchDetailChannel(ctx, bounds, coldReads, gate, shadow)
  const deltaGate: DetailChannelGate = { ...gate, live: false }
  const ownerOf = attribution.ownerOf.bind(attribution)
  const coldStates = createColdTimelineStates(ctx, bounds, { coldReads, resolve: ownerOf })
  watchDeltaChannel(ctx, bounds, coldReads, deltaGate, shadow, ownerOf, coldStates)
  const detailStateOf = (id: string): Promise<TimelineState | null> => shadow.stateOf(id)
  watchFactsChannel(ctx, bounds, { gates: gate, coldStates, detailState: detailStateOf })
  watchHistoryChannel(ctx, bounds, { coldReads, detailState: detailStateOf })
  watchCommandPageChannel(ctx, resolveBounds(config), coldReads)
  const cache = createOverviewCache({ config })
  watchHeadsChannel(ctx, { bounds, coldReads, cache })
  gate.retain('contextTimeline', ctx.sessionProjections.register(createContextTimelineDefinition(config, () => gate.live)))
  ctx.sessionProjections.register(createContextHeadersDefinition(name => attribution.ownerOf(name)))
  ctx.sessionProjections.register(createContextActivityDefinition())
  watchTimelineRowSweep(ctx)
  let overview: ReturnType<typeof watchOverviewRoute> | null = null
  let warmTimer: ReturnType<typeof setTimeout> | null = null
  ctx.effect(() => () => {
    if (warmTimer !== null) clearTimeout(warmTimer)
    warmTimer = null
  }, 'dsh-context: overview warm schedule')
  const backfill = watchActivityBackfill(ctx, coldReads, undefined, {
    ownCache: cache,
    config,
    autoStart: true,
    onChange: () => {
      if (warmTimer !== null) return
      warmTimer = setTimeout(() => {
        warmTimer = null
        void overview?.warm()
      }, OVERVIEW_WARM_DELAY_MS)
      ;(warmTimer as { unref?: () => void }).unref?.()
    },
  })
  watchSnapshotRoute(ctx, backfill, cache)
  overview = watchOverviewRoute(ctx, undefined, backfill, { cache })
  watchPromptInjection(ctx, config)
}

export { startFoldWorkerChannel }

export type { Category, ContextEventRecord, RequestRecord, Snapshot, ContextTimeline, SurfaceNode } from './shared/types'
export type { ActivityDay, ContextActivity, ContextHeaders, HeaderRecord, HeaderTool, ContextTimelineDetail, TimelineCounts, TimelineLast } from './shared/types'
export type { PlatformBalance, PlatformBalanceEntry, SkillInfo } from './shared/types'
export type { ActivityState } from './host/activity'
export type { TimelineState } from './host/foldState'
export type { HeadersState } from './host/headers'
