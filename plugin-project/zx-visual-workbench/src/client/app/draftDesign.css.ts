export const DRAFT_DESIGN_CSS = `
.vw-flow { display:grid; gap:12px; color:var(--wg-ink); width:100%; min-width:0; font-size:13px; }
.vw-flow nav,.vw-flow-tools,.vw-flow-actions {display:flex;align-items:center;flex-wrap:wrap;gap:6px}
.vw-flow nav{background:var(--wg-panel);border-radius:10px;padding:10px 12px;gap:8px}
.vw-flow-steps,.vw-flow-areas{display:flex;align-items:center;flex-wrap:wrap;gap:4px;width:100%}
.vw-flow-steps{justify-content:space-between}
.vw-flow nav button,.vw-flow-tools button,.vw-flow-box button,.vw-flow-paper>button{color:inherit;background:transparent;border:none;padding:6px;border-radius:7px;cursor:pointer;font:inherit}
.vw-flow-brief{display:grid;gap:8px;padding:22px 6px;border-bottom:1px solid var(--wg-border)}
.vw-flow-brief strong{font-size:18px;font-weight:550}
.vw-flow-steps>span{display:flex;align-items:center;gap:6px;color:var(--wg-muted);padding:6px}
.vw-flow-steps button,.vw-flow-areas button{display:flex;align-items:center;gap:6px}
.vw-flow-steps button:not(:last-child){flex:1 0 auto}
.vw-flow-steps button:not(:last-child)::after{content:'';height:1px;flex:1;min-width:4px;background:var(--wg-border);margin-left:4px}
.vw-flow button:disabled{opacity:.55;cursor:default}
.vw-flow button:focus-visible {outline:2px solid var(--wg-accent);outline-offset:-2px}
.vw-flow-areas button[aria-pressed=true],.vw-flow nav button:not(:disabled):hover,.vw-flow-tools button:hover{color:var(--wg-accent);background:color-mix(in srgb,var(--wg-accent) 9%,transparent)}
.vw-flow-mark{color:var(--wg-accent);display:inline-grid;place-items:center;width:15px;height:15px;font:15px/1 "Segoe UI Symbol",sans-serif}
.vw-flow-mark[data-state="0"]{color:var(--wg-muted)}
.vw-flow-mark[data-state="3"]{background:var(--wg-accent);color:var(--wg-panel);border-radius:50%;font-size:11px}
.vw-flow-mark[data-state="4"]{color:var(--wg-ink)}
.vw-flow-tools{color:var(--wg-muted);font-size:12px}
.vw-flow-tools>span{margin-right:auto}
.vw-flow[data-design-flow]{height:100%;min-height:380px;grid-template-rows:auto auto minmax(180px,1fr) auto;gap:6px;grid-template-columns:minmax(0,1fr)}
.vw-flow-window{width:100%;min-width:0;min-height:0;overflow:auto;display:grid;align-items:safe center}
.vw-gallery-draft-review:has([data-design-flow]) .vw-gallery-draft-guide>p:first-child{display:none}
.vw-flow-steps button{white-space:nowrap}
.vw-flow-areas{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:thin}
.vw-flow-areas button{white-space:nowrap}
.vw-flow-paper{background:var(--wg-panel);position:relative;margin:auto;border-radius:10px;overflow:hidden;display:grid;place-items:center}
.vw-flow-box{background:var(--wg-panel);border-radius:9px;position:absolute;overflow:hidden}
.vw-flow-box>button{position:absolute;inset:0;width:100%;height:100%;display:flex;align-items:center;justify-content:center;gap:6px;flex-direction:column;overflow:hidden}
.vw-flow-box[data-empty=true]>button{border:1px dashed var(--wg-border);background:color-mix(in srgb,var(--wg-fill) 50%,transparent)}
.vw-flow-box button span{display:flex;align-items:center;gap:6px;font-size:14px;font-weight:500}
.vw-flow-box small,.vw-flow-actions span{font-size:12px;color:var(--wg-muted)}
.vw-flow-box[data-selected=true]>button,.vw-flow-box>button:hover{border:1.5px solid var(--wg-accent);color:var(--wg-accent);background:color-mix(in srgb,var(--wg-accent) 4%,transparent)}
.vw-flow-render>div{padding:0!important}
.vw-flow-render{pointer-events:none;transform-origin:top left;position:absolute;inset:0 auto auto 0}
.vw-flow-actions{padding:6px 0 0;min-height:36px}
.vw-flow-actions span{flex:1 1 140px;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}
.vw-flow-actions button:last-child:not(:disabled){color:var(--wg-panel);background:var(--wg-ink)}

.vw-gallery-details:has(.vw-plan) { width: min(1240px, calc(100% - 36px)); container-type: inline-size; }
.vw-gallery-details:has(.vw-plan) .vw-gallery-details-scroll { padding: 0; }
.vw-gallery-details:has(.vw-plan) .vw-gallery-preview-actions { display: flex; justify-content: end; gap: 8px; padding: 12px 20px; }
.vw-gallery-details:has(.vw-plan) .vw-gallery-preview-actions button { width: auto; min-width: 88px; padding: 6px 16px; }
.vw-plan { display: grid; grid-template-columns: 320px minmax(0, 1fr); height: min(680px, 73dvh); min-height: 380px; }
.vw-plan-controls { overflow: auto; padding: 20px; border-inline-end: 1px solid var(--wg-border); background: var(--wg-base); }
.vw-plan ol { display: flex; flex-wrap: wrap; gap: 4px 12px; list-style: none; padding: 0; margin: 0 0 20px; color: var(--wg-muted); font-size: 12px; }
.vw-plan li[aria-current] { color: var(--wg-accent); font-weight: 600; border-bottom: 2px solid currentColor; padding-bottom: 6px; }
.vw-plan h3 { font-size: 16px; font-weight: 600; margin: 16px 0 8px; overflow-wrap: anywhere; }
.vw-plan p { margin: 4px 0 16px; color: var(--wg-muted); line-height: 1.6; overflow-wrap: anywhere; }
.vw-plan p b { font-weight: 600; color: var(--wg-ink); }
.vw-plan details { max-height: 108px; overflow: auto; }
.vw-plan summary { cursor: pointer; color: var(--wg-muted); }
.vw-plan label { display: grid; gap: 4px; margin-bottom: 12px; }
.vw-plan :is(input, select) { min-width: 0; font: inherit; color: var(--wg-ink); background: var(--wg-panel); border: 1px solid var(--wg-border); padding: 7px 10px; border-radius: 6px; }
.vw-plan :focus-visible { outline: 2px solid var(--wg-accent); outline-offset: 1px; }
.vw-plan-formats { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 8px; }
.vw-plan-formats button[aria-pressed=true] { border-color: var(--wg-accent); background: color-mix(in srgb, var(--wg-accent) 8%, var(--wg-base)); color: var(--wg-accent); }
.vw-plan-section { display: grid; grid-template-columns: minmax(0, 1fr) repeat(3, 32px); gap: 4px; margin-top: 12px; }
.vw-plan-section p { grid-column: 1 / -1; font-size: 12px; }
.vw-plan-heading { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 12px; }
.vw-plan-heading h3 { margin: 0; font-size: 19px; }
.vw-plan-heading span { color: var(--wg-muted); white-space: nowrap; }
.vw-plan .vw-plan-paper { min-width: 0; background: var(--wg-fill); padding: 20px; }
.vw-plan-paper .vw-gallery-live-preview[data-draft=true] { height: auto; }
.vw-plan-paper .vw-gallery-draft-toolbar button { color: inherit; }
.vw-plan [role=alert] { color: var(--dsw-alias-state-error-primary, #b44727); margin-top: 12px; }
@container (max-width: 800px) {
  .vw-plan { display: flex; flex-direction: column; height: auto; }
  .vw-plan-controls { border: 0; padding: 16px; }
  .vw-plan .vw-plan-paper { min-height: 352px; padding: 12px; }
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
.vw-gallery-draft-preview > header { padding: 12px 20px; gap: 0; }
.vw-gallery-draft-preview .vw-gallery-draft-meta { gap: 12px; }
.vw-gallery-draft-preview h3 { font-size: 18px; font-weight: 600; }
.vw-gallery-draft-preview .vw-gallery-draft-tools span { background: var(--wg-fill); color: var(--wg-ink); border: none; font-size: 12px; }
.vw-gallery-draft-preview .vw-gallery-draft-scroll { padding: 12px 16px 20px; background: var(--wg-fill); }
.vw-gallery-draft-preview .vw-gallery-draft-context { background: var(--wg-panel); margin: 0 0 8px; padding: 8px 12px; }
.vw-gallery-draft-preview .vw-gallery-draft-toolbar { padding: 0 0 12px; gap: 4px; }
.vw-gallery-draft-preview .vw-gallery-draft-toolbar button { background: transparent; border-color: transparent; }
.vw-gallery-draft-preview .vw-gallery-draft-toolbar button:is([aria-pressed=true], :hover) { background: var(--wg-panel); border-color: var(--wg-border); }
.vw-gallery-draft-preview .vw-gallery-draft-toolbar output { color: var(--wg-ink); }
.vw-gallery-live-preview[data-draft=true] .vw-gallery-preview-viewport { justify-self: safe center; }
.vw-gallery-draft-preview > footer { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px; padding: 12px 16px; }
.vw-gallery-draft-preview > footer span { color: var(--wg-muted); font-size: 12px; }
.vw-gallery-draft-preview > footer button { margin-inline-start: auto; font-weight: 500; }
.vw-gallery-draft-preview > footer button:not(:disabled), .vw-gallery-details:has(.vw-plan) .vw-gallery-primary-action:not(:disabled) {
  background: var(--dsw-alias-label-primary, CanvasText); color: var(--dsw-alias-bg-base, Canvas); border-color: transparent; padding-block: 7px;
}
.vw-gallery-draft-preview > footer button:hover:not(:disabled), .vw-gallery-details:has(.vw-plan) .vw-gallery-primary-action:hover:not(:disabled) { opacity: .85; }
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
  position: absolute; inset: -44px 12px auto 128px; min-height: 44px; padding: 0; border: 0; pointer-events: none;
}
.vw-gallery-shell[data-reviewing=true] .vw-gallery-chat > header button { pointer-events: auto; }
.vw-gallery-shell[data-reviewing=true] .vw-gallery-toolbar { margin-inline: auto 40px; }
.vw-gallery-shell[data-reviewing=true] .vw-gallery-draft-meta { flex-wrap: nowrap; }
.vw-gallery-shell[data-reviewing=true] .vw-gallery-draft-preview > header:has(h3) { display: flex; flex-direction: row-reverse; align-items: center; justify-content: space-between; gap: 8px; }
.vw-gallery-shell[data-reviewing=true] .vw-gallery-draft-meta > span { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
.vw-gallery-shell[data-reviewing=true] [data-draft-planning] .vw-gallery-draft-meta > span { position: static; width: auto; height: auto; clip-path: none; }
.vw-gallery-draft-preview .vw-gallery-draft-viewport-header, .vw-plan-paper .vw-gallery-draft-viewport-header { background: color-mix(in srgb, var(--wg-base) 94%, var(--wg-ink)); }
.vw-gallery-draft-preview .vw-gallery-draft-scroll, .vw-plan .vw-plan-paper { background: color-mix(in srgb, var(--wg-base) 94%, var(--wg-ink)); }
.vw-plan-paper .vw-gallery-draft-toolbar button { background: transparent; border-color: transparent; }
.vw-plan-paper .vw-gallery-draft-toolbar button[aria-pressed=true] { background: var(--wg-panel); border-color: var(--wg-border); }
@container gallery-main (max-width: 420px) {
  .vw-gallery-shell[data-reviewing=true] .vw-gallery-chat > header h2 { display: none; }
  .vw-gallery-shell[data-reviewing=true] .vw-gallery-chat > header { justify-content: end; }
}
`
