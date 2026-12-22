export const DRAFT_DESIGN_CSS = `
.vw-flow {
  display: grid; grid-template: auto auto minmax(0, 1fr) auto / minmax(0, 1fr);
  width: 100%; height: 100%; min-width: 0; min-height: 0; color: var(--wg-ink); font-size: 13px;
}
.vw-flow-bar {
  min-width: 0; display: flex; align-items: center; justify-content: space-between; gap: 8px; padding-inline: 16px;
  border-bottom: 1px solid var(--wg-border); background: var(--wg-base);
}
.vw-flow-tabs, .vw-flow-tools { display: flex; min-width: 0; align-items: center; gap: 8px; }
.vw-flow-tabs { flex: none; gap: 16px; }
.vw-flow-tabs button {
  display: block; min-height: 40px; padding: 0; border: 0; border-block-end: 2px solid transparent;
  color: var(--wg-muted); background: transparent; white-space: nowrap; cursor: pointer; font-weight: 500;
}
.vw-flow-tabs button[aria-pressed=true] { color: var(--wg-ink); border-block-end-color: var(--wg-accent); }
.vw-flow-tabs button:hover { color: var(--wg-ink); }
.vw-flow-meta {
  min-width: 0; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap;
  gap: 4px 12px; min-height: 32px; padding: 4px 16px; background: var(--wg-panel);
  color: var(--wg-muted); font-size: 12px; font-variant-numeric: tabular-nums; border-bottom: 1px solid var(--wg-border);
}
.vw-draft-actions-menu { position: relative; min-width: 0; flex: 0 1 auto; color: var(--wg-ink); }
.vw-draft-actions-menu > summary {
  display: flex; min-height: 28px; align-items: center; gap: 5px; padding: 4px 8px; border-radius: 6px;
  color: var(--wg-muted); font: inherit; font-size: 12px; cursor: pointer; list-style: none; white-space: nowrap;
}
.vw-draft-actions-menu > summary > span { overflow: hidden; text-overflow: ellipsis; }
.vw-draft-actions-menu > summary svg { flex: none; }
.vw-draft-actions-menu > summary::-webkit-details-marker { display: none; }
.vw-draft-actions-menu > summary[aria-disabled=true] { cursor: default; opacity: .55; }
.vw-draft-actions-menu:not(:has(> summary[aria-disabled=true])) > summary:hover,
.vw-draft-actions-menu[open] > summary { background: var(--wg-hover); color: var(--wg-ink); }
.vw-draft-actions-list {
  position: absolute; z-index: 9; inset-block-start: calc(100% + 4px); inset-inline-end: 0;
  min-width: 140px; max-width: min(248px, calc(100vw - 24px)); padding: 4px; border-radius: 8px;
  background: var(--dsw-alias-bg-layer-2, var(--wg-panel)); border: 1px solid var(--wg-border);
  box-shadow: 0 6px 18px color-mix(in srgb, #000 12%, transparent);
}
.vw-draft-actions-menu[data-align=start] .vw-draft-actions-list { inset-inline: 0 auto; }
.vw-draft-actions-list button {
  display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; min-height: 30px;
  border: 0; border-radius: 5px; padding: 4px 8px; background: transparent; color: var(--wg-ink);
  text-align: start; cursor: pointer; font: inherit; font-size: 13px;
}
.vw-draft-actions-list button:hover:not(:disabled) { background: var(--wg-hover); }
.vw-draft-actions-list button:disabled { cursor: default; opacity: .5; }
.vw-draft-actions-list button[aria-pressed=true] { color: var(--wg-accent); }
.vw-flow :is(button, summary):focus-visible { outline: 2px solid var(--wg-accent); outline-offset: -2px; }
.vw-flow-window {
  grid-row: 3; min-width: 0; min-height: 0; overflow: auto; display: flex; align-items: flex-start;
  overscroll-behavior: contain; scrollbar-gutter: stable both-edges; padding: 16px 12px 20px;
  background: var(--wg-fill);
}
.vw-flow-window[hidden] { display: none; }
.vw-flow-window > .vw-flow-paper { flex: none; }
.vw-flow-paper {
  position: relative; margin: auto; overflow: hidden; display: grid; place-items: center;
  border-radius: 8px; background: var(--wg-panel); box-shadow: 0 0 0 1px var(--wg-border);
}
.vw-flow-paper .vw-flow-empty { text-align: center; padding: 12px; }
.vw-flow-empty p { color: var(--wg-muted); margin: 0 0 8px; }
.vw-flow-box { container: flow-box / size; background: var(--wg-panel); border-radius: 8px; position: absolute; overflow: hidden; }
.vw-flow-box > button {
  position: absolute; inset: 0; width: 100%; height: 100%; display: flex; align-items: center; justify-content: center;
  gap: 6px; flex-direction: column; overflow: hidden; padding: 6px; color: inherit; border: 1px solid transparent;
  border-radius: inherit; background: transparent; cursor: pointer; font: inherit;
}
.vw-flow-box[data-empty=true] > button { border: 1px dashed var(--wg-border); background: color-mix(in srgb, var(--wg-fill) 50%, transparent); }
.vw-flow-box button span { display: flex; align-items: center; gap: 6px; font-size: 14px; font-weight: 500; }
.vw-flow-box button > span { max-width: 100%; min-height: 0; }
.vw-flow-box :is(strong, small) { max-width: 100%; font-weight: inherit; white-space: nowrap; text-overflow: ellipsis; overflow: hidden; }
.vw-flow-box small { font-size: 12px; color: var(--wg-muted); }
@container flow-box (max-width: 170px) {
  .vw-flow-box > button { padding: 2px; }
  .vw-flow-box button > span { font-size: 12px; gap: 2px; }
  .vw-flow-box button small { display: none; }
}
@container flow-box (max-width: 86px) { .vw-flow-box button .vw-flow-mark { display: none; } }
.vw-flow-box[data-selected=true] > button, .vw-flow-box > button:hover {
  border-color: var(--wg-accent); color: var(--wg-accent);
}
.vw-flow-render > div { padding: 0 !important; }
.vw-flow-render { pointer-events: none; transform-origin: top left; position: absolute; inset: 0 auto auto 0; }
.vw-flow-outline {
  grid-row: 3; min-width: 0; min-height: 0; display: grid; grid-template-columns: minmax(110px, 160px) minmax(0, 1fr);
  align-content: start; gap: 24px; padding: 20px 24px 48px; overflow: auto; background: var(--wg-base);
}
.vw-flow-waiting { display: flex; gap: 20px; flex-wrap: wrap; padding: 12px 8px; }
.vw-flow-waiting p, .vw-flow-brief { margin: 0; line-height: 1.6; color: var(--wg-muted); overflow-wrap: anywhere; }
.vw-flow-brief { margin-block-end: 12px; }
.vw-flow-progress h4, .vw-flow-waiting h4 { margin: 0 0 12px; font-size: 13px; font-weight: 500; }
.vw-flow-steps, .vw-flow-areas { list-style: none; padding: 0; margin: 0; }
.vw-flow-steps li { display: flex; align-items: center; gap: 10px; position: relative; min-height: 30px; color: var(--wg-muted); }
.vw-flow-steps li + li::before {
  position: absolute; inset-block-start: -7px; inset-inline-start: 7.5px; width: 1px; height: 14px; content: ''; background: var(--wg-border);
}
.vw-flow-steps li[aria-current=step], .vw-flow-steps li[data-state="3"] { color: var(--wg-ink); }
.vw-flow-steps li[aria-current=step] > span:last-child { font-weight: 500; }
.vw-flow-mark { display: inline-grid; place-items: center; width: 16px; height: 16px; flex: none; color: var(--wg-muted); }
.vw-flow-mark[data-state="1"], .vw-flow-mark[data-state="2"], .vw-flow-mark[data-state="3"] { color: var(--wg-accent); }
.vw-flow-mark[data-state="4"] { color: var(--dsw-alias-state-error-primary, var(--wg-ink)); }
.vw-flow-regions { min-width: 0; }
.vw-flow-areas > li { border-block-start: 1px solid var(--wg-border); padding-block: 6px; }
.vw-flow-area-link {
  width: 100%; min-width: 0; display: grid; grid-template-columns: 16px minmax(0, 1fr) auto;
  gap: 8px; align-items: start; padding: 6px 4px; border: 0; border-radius: 5px;
  text-align: start; color: var(--wg-ink); background: transparent; font: inherit; cursor: pointer;
}
.vw-flow-area-link:hover { background: var(--wg-hover); }
.vw-flow-area-link > span:nth-child(2) { overflow-wrap: anywhere; }
.vw-flow-area-link small { color: var(--wg-muted); font-size: 12px; }
.vw-flow-area-link > span:nth-child(2) small { display: block; margin-top: 2px; line-height: 1.5; }
.vw-flow-area-link span small:empty { display: none; }
.vw-flow-error { margin: 0; padding: 6px 16px; color: var(--dsw-alias-state-error-primary, var(--wg-ink)); }
@container review (max-width: 580px) {
  .vw-flow-bar, .vw-flow-meta { padding-inline: 10px; }
  .vw-flow-bar { gap: 4px; }
  .vw-flow-tabs { gap: 10px; }
  .vw-flow-tools { gap: 2px; }
  .vw-flow-window { padding-inline: 6px; }
  .vw-flow-outline { grid-template-columns: minmax(0, 1fr); padding: 12px 12px 48px; gap: 12px; }
  .vw-flow-progress { border-block-end: 1px solid var(--wg-border); padding-bottom: 8px; }
  .vw-flow-progress .vw-flow-steps { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .vw-flow-progress .vw-flow-steps li::before { content: none; }
}

.vw-gallery-shell[data-reviewing=true] .vw-gallery-top > :not(.vw-gallery-sidebar-toggle, .vw-gallery-toolbar),
.vw-gallery-shell[data-reviewing=true] .vw-gallery-toolbar > :not(.vw-gallery-create),
.vw-gallery-shell[data-reviewing=true] .vw-gallery-start,
.vw-gallery-shell[data-reviewing=true] .vw-gallery-start-chat-label,
.vw-gallery-shell[data-reviewing=true] .vw-gallery-chat-template { display: none; }
.vw-gallery-shell[data-reviewing=true] .vw-gallery-top { min-height: 44px; padding-block: 6px; }
.vw-gallery-shell[data-reviewing=true] .vw-gallery-chat > header { min-height: 40px; padding-block: 4px; }
.vw-gallery-shell[data-reviewing=true] .vw-gallery-chat-mount { background: var(--wg-base); }
.vw-gallery-draft-preview { container: review / inline-size; }
.vw-gallery-draft-preview > header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px;
}
.vw-gallery-draft-heading { display: grid; gap: 2px; min-width: 0; }
.vw-gallery-draft-title { margin: 0; color: var(--wg-muted); font-size: 12px; line-height: 16px; font-weight: 500; }
.vw-gallery-draft-preview h3 { font-size: 18px; font-weight: 500; }
.vw-gallery-draft-accessible-label { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }

.vw-gallery-draft-preview .vw-gallery-draft-tools span { padding: 0; color: var(--wg-muted); background: transparent; border: 0; font-size: 12px; }
.vw-gallery-draft-preview header .vw-gallery-draft-close {
  display: grid; place-items: center; padding: 0; min-height: 28px; border-color: transparent; color: var(--wg-muted);
}
.vw-gallery-draft-preview header .vw-gallery-draft-close:hover { color: var(--wg-ink); background: var(--wg-hover); }

.vw-gallery-draft-preview .vw-gallery-draft-scroll { padding: 12px 16px 20px; background: var(--wg-fill); }
.vw-gallery-draft-preview .vw-gallery-draft-scroll:has(> [data-design-flow]) { padding: 0; overflow: hidden; }
.vw-gallery-draft-preview .vw-gallery-draft-context { background: var(--wg-panel); margin: 0 0 8px; padding: 8px 12px; }
.vw-gallery-draft-preview .vw-gallery-draft-toolbar { justify-content: flex-end; padding: 4px 0; }
.vw-gallery-draft-preview .vw-gallery-draft-toolbar button { background: transparent; border-color: transparent; }
.vw-gallery-draft-preview .vw-gallery-draft-toolbar button:is([aria-pressed=true], :hover) { background: var(--wg-panel); border-color: var(--wg-border); }
.vw-gallery-draft-preview .vw-gallery-draft-toolbar output { color: var(--wg-ink); }
.vw-gallery-live-preview[data-draft=true] .vw-gallery-preview-viewport { justify-self: safe center; }
.vw-gallery-draft-preview > footer { display: flex; align-items: center; justify-content: flex-end; padding: 8px 16px; background: var(--wg-base); }
.vw-gallery-draft-preview > footer button { margin-inline-start: auto; font-weight: 500; }
.vw-gallery-draft-preview > footer button:not(:disabled) {
  background: var(--dsw-alias-label-primary, CanvasText); color: var(--dsw-alias-bg-base, Canvas); border-color: transparent; padding-block: 7px;
}
.vw-gallery-draft-preview > footer button:hover:not(:disabled) { opacity: .85; }
.vw-gallery-draft-preview .vw-draft-regions summary { font-weight: 500; }
.vw-draft-region-list { display: grid; gap: 4px; margin-top: 8px; }
.vw-gallery-draft-preview .vw-draft-region-list button { display: flex; align-items: center; justify-content: space-between; gap: 12px; text-align: left; border: none; background: transparent; min-width: 0; }
.vw-draft-region-list small { flex: none; font-size: 12px; color: var(--wg-muted); }
.vw-gallery-draft-preview .vw-draft-region-list button:hover { background: var(--wg-fill); }
.vw-gallery-draft-preview[data-draft-revision] .zx-infinite-card[data-review-active] { outline: 2px solid var(--wg-accent); outline-offset: -2px; border-radius: 8px; }
.vw-gallery-draft-preview:has(.vw-draft-regions) .vw-gallery-preview-viewport { cursor: pointer; }
.vw-draft-regions summary small { font-size: 12px; font-weight: 400; color: var(--wg-muted); margin-inline-start: 8px; }
@container review (max-width: 480px) {
  .vw-gallery-draft-preview > header, .vw-gallery-draft-preview > footer, .vw-gallery-draft-preview .vw-gallery-draft-scroll { padding: 8px; }
  .vw-gallery-draft-preview h3 { font-size: 16px; }
  .vw-gallery-draft-preview > footer span { display: none; }
}

.vw-gallery-shell[data-reviewing=true] .vw-gallery-main { grid-template-rows: 44px minmax(0, 1fr); }
.vw-gallery-shell[data-reviewing=true] .vw-gallery-library-filters { display: none; }
.vw-gallery-shell[data-reviewing=true] .vw-gallery-chat { grid-area: 2 / 1; }
.vw-gallery-shell[data-reviewing=true] .vw-gallery-chat > header {
  position: absolute; inset: 0 12px auto auto; min-height: 44px; padding: 0; border: 0; pointer-events: none;
}
.vw-gallery-shell[data-reviewing=true] .vw-gallery-chat > header button { pointer-events: auto; }
.vw-gallery-shell[data-reviewing=true] .vw-gallery-toolbar { margin-inline: auto 40px; }
.vw-gallery-shell[data-reviewing=true] .vw-gallery-top { flex-wrap: nowrap; }
.vw-gallery-draft-preview { grid-template-columns: minmax(0, 1fr); }
.vw-gallery-draft-preview .vw-gallery-draft-tools { flex-wrap: nowrap; }

@container gallery-main (max-width: 560px) {
  .vw-gallery-draft-review[data-draft-open=true] { grid-template: minmax(160px, 38%) minmax(180px, 1fr) / minmax(0, 1fr); }
  .vw-gallery-draft-review[data-draft-open=true] > .vw-gallery-draft-chat { grid-area: 1 / 1; border-inline-end: 0; border-bottom: 1px solid var(--wg-border); }
  .vw-gallery-draft-review[data-draft-open=true] > .vw-gallery-draft-preview { grid-area: 2 / 1; }
}
.vw-gallery-draft-preview .vw-gallery-draft-viewport-header { background: color-mix(in srgb, var(--wg-base) 94%, var(--wg-ink)); }
@container gallery-main (max-width: 420px) {
  .vw-gallery-shell[data-reviewing=true] .vw-gallery-top { gap: 5px; padding-inline: 6px; }
  .vw-gallery-shell[data-reviewing=true] .vw-gallery-toolbar { margin-inline-end: 34px; }
  .vw-gallery-shell[data-reviewing=true] .vw-gallery-chat > header { justify-content: end; }
}
`
