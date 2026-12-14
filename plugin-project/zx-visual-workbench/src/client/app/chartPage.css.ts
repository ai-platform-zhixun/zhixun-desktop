export const CHART_PAGE_CSS = `
.vw-gallery-shell .zx-studio[data-kind=chart] {
  width:100%; max-width:none; padding:0; box-sizing:border-box;
  font:inherit; color:var(--wg-ink); background:var(--wg-panel);
}
.zx-studio[data-kind=chart] .zx-studio-heading { margin:0; padding:12px 20px; gap:12px; }
.zx-author-name { display:flex; align-items:center; gap:16px; min-width:0; flex:1 1 140px; }
.zx-author-name h1 { font-size:25px; font-weight:600; white-space:nowrap; }
.zx-author-name > span { font-size:15px; border-inline-start:1px solid var(--wg-border); padding-left:16px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.zx-author { display:grid; grid-template-columns:clamp(318px,32%,462px) minmax(0,1fr); min-height:570px; height:calc(100dvh - 165px); }
.zx-author-left { display:flex; flex-direction:column; min-height:0; border-right:1px solid var(--wg-border); min-width:0; }
.zx-author .zx-chart-data { padding:16px; flex:none; max-height:40%; overflow:auto; }
.zx-author-source,.zx-author-link { display:flex; align-items:center; gap:8px; min-width:0; }
.zx-author-source strong { overflow:hidden; white-space:nowrap; text-overflow:ellipsis; font-size:14px; font-weight:500; }
.zx-author-source small { color:var(--wg-muted); white-space:nowrap; }
.zx-author-source .vw-gallery-button { margin-left:auto; flex:none; }
.zx-author-link { justify-content:space-between; }
.zx-author .zx-chart-chat { height:auto; min-height:0; max-height:none; flex:1; }
.zx-author .zx-chart-chat h2 { padding:16px 16px 4px; font-size:15px; font-weight:500; margin:0; }
.zx-author .zx-chart-chat > p { padding:16px; font-size:14px; }
.zx-author .vw-project-conversation { display:flex; flex-direction:column; height:100%; min-height:0; flex:1; }
/* Keep the preview width constant when scaling a square plot crosses the scroll threshold. */
.zx-author-paper { min-width:0; display:flex; flex-direction:column; padding:0 16px 16px; overflow:auto; scrollbar-width:thin; scrollbar-gutter:stable; }
.zx-author-tools { display:flex; gap:8px; align-items:start; padding:12px 0; position:relative; }
.zx-author-tools > button { flex:none; position:absolute; top:16px; right:0; z-index:1; }
.zx-author .zx-chart-tray { flex:1; min-width:0; border:0; padding:0; border-radius:0; }
.zx-author .zx-chart-tray-heading { padding:4px 94px 4px 0; min-height:32px; }
.zx-author .zx-chart-tray-current { font-size:13px; }
.zx-author .zx-chart-start { display:flex; flex:1; align-items:center; justify-content:center; flex-direction:column; text-align:center;
  min-height:340px; padding:24px; background:var(--wg-base); border-radius:12px; border:1px solid var(--wg-border); }
.zx-chart-start h2 { font-size:22px; line-height:1.4; margin:0; font-weight:500; }
.zx-chart-start p { margin:8px 0 20px; font-size:14px; color:var(--wg-muted); overflow-wrap:anywhere; max-width:100%; }
.zx-chart-start .vw-gallery-button { color:var(--studio-accent); padding:8px 16px; }
.zx-sample-plot { width:min(328px,100%); box-sizing:border-box; padding:20px 24px; background:#11352d; color:#f5fffb; margin-bottom:28px;
  border-radius:12px; display:grid; gap:14px; font-size:13px; }
.zx-sample-plot > div { display:flex; gap:12px; align-items:center; justify-content:space-between; }
.zx-sample-plot strong { font-weight:500; font-size:16px; }
.zx-sample-plot > div:first-child span { font-size:12px; color:#a9e6cc; }
.zx-sample-plot > div:not(:first-child) span:nth-child(2) { flex:1; height:10px; border-radius:2px; background:#254c40; }
.zx-sample-plot i { display:block; background:#7bd6b4; height:100%; border-radius:inherit; }
.zx-sample-plot b { font-weight:500; }
.zx-chart-brief { padding:16px 20px; margin:0 0 20px; background:var(--wg-panel); max-width:380px; text-align:start; border:1px solid var(--wg-border); border-radius:10px; }
.zx-chart-brief span { font-size:12px; color:var(--wg-muted); }
.zx-chart-brief p { font-size:16px; color:var(--wg-ink); margin:6px 0; line-height:1.65; }
.zx-author-fields { border-block:1px solid var(--wg-border); padding:12px 0; margin-bottom:16px; }
.zx-author-fields h3 { font-size:14px; margin:0; }
.zx-author-fields .zx-studio-data-form { grid-template-columns:minmax(0,1fr); }
.zx-author .zx-chart-preview-grid { grid-template-columns:minmax(0,1fr) 172px; gap:16px; flex:1; }
.zx-author .zx-chart-preview { padding:16px 8px; background:var(--wg-base); border:1px solid var(--wg-border); border-radius:10px; }
.zx-author .zx-chart-preview .zx-studio-stage-frame { background:transparent; border:0; }
.zx-author .zx-chart-preview .zx-studio-viewport { overflow:hidden; }
.zx-author .zx-chart-options { border:none; border-radius:0; }
.zx-author .zx-chart-option-section { padding:12px 0; gap:10px; }
.zx-author .zx-chart-option-section:first-child { padding-top:0; }
.zx-author .zx-chart-option-section h3 { font-size:14px; }
.zx-author .zx-chart-view-choices { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:8px; }
.zx-author .zx-chart-view-choices .zx-studio-component-card { min-height:74px; grid-template-rows:36px auto; gap:4px; padding:6px 2px; }
.zx-author .zx-chart-view-choices .zx-studio-component-art { height:36px; }
.zx-author .zx-chart-view-choices .zx-studio-thumbnail { width:68px; height:34px; }
.zx-author .zx-chart-view-choices .zx-studio-thumbnail > :first-child { transform:scale(.31); }
.zx-author .zx-chart-view-choices strong { font-size:12px; text-align:center; }
.zx-chart-readout { margin:0 14px; border-top:1px solid var(--wg-border); padding-top:12px; min-width:0; font-variant-numeric:tabular-nums; }
.zx-chart-readout p { margin:0 0 10px; font-size:14px; line-height:1.75; }
.zx-chart-readout summary { font-size:13px; color:var(--studio-accent); cursor:pointer; overflow-wrap:anywhere; }
.zx-chart-records { min-width:0; padding:8px 0; font-size:13px; }
.zx-chart-records > div { display:flex; gap:8px; margin-bottom:8px; align-items:center; }
.zx-chart-records > section { max-height:210px; overflow:auto; }
.zx-chart-records table { border-collapse:collapse; width:100%; white-space:nowrap; }
.zx-chart-records :is(th,td) { padding:6px 12px; text-align:left; border-bottom:1px solid var(--wg-border); }
.zx-chart-records th { position:sticky; top:0; background:var(--wg-panel); }
.zx-studio[data-kind=chart] > :is(.zx-studio-notice,.vw-gallery-error) { padding:6px 16px; margin:0; }
@container chart-studio (max-width:948px) {
  .zx-author .zx-chart-preview-grid { grid-template-columns:minmax(0,1fr); }
  .zx-author .zx-chart-options { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr)); gap:16px; }
  .zx-author .zx-chart-option-section { align-content:start; border:none; padding:0; }
}
@container chart-studio (max-width:740px) {
  .zx-author { grid-template-columns:minmax(0,1fr); height:auto; }
  .zx-author-left { min-height:370px; height:46dvh; border:none; border-bottom:1px solid var(--wg-border); }
  .zx-author .zx-chart-data { max-height:48%; }
  .zx-author .zx-chart-start { min-height:280px; }
  .zx-author-paper { overflow:visible; padding:0 12px 12px; }
  .zx-author .zx-chart-tray-current { display:none; }
}
`
