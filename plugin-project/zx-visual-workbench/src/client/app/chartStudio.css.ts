export const CHART_STUDIO_CSS = `
.zx-studio[data-kind=chart] { container: chart-studio / inline-size; }
.zx-studio-single { grid-template-columns:minmax(245px,300px) minmax(0,1fr); gap:16px; align-items:stretch; }
.zx-studio-single .zx-studio-left { align-items:stretch; padding:0; gap:0; }
.zx-chart-data { display:grid; gap:8px; padding:13px; min-width:0; }
.zx-chart-data > p,.zx-chart-option-section p { color:var(--wg-muted); font-size:12px; margin:0; }
.zx-chart-data .zx-chart-source-name { color:var(--wg-ink); overflow-wrap:anywhere; font-size:13px; }
.zx-chart-data .zx-studio-source-meta { margin:0; }
.zx-chart-data > button { justify-self:start; }
.zx-chart-data .zx-studio-data-form { max-height:330px; overflow:auto; padding:2px; scrollbar-width:thin; }
.zx-chart-data :is(.zx-studio-data-tabs,.zx-studio-data-grid) { grid-template-columns:repeat(auto-fit,minmax(min(100%,116px),1fr)); }
.zx-chart-data .zx-studio-upload { grid-column:1 / -1; }
.zx-table-tools,.zx-table-list { grid-column:1 / -1; min-width:0; }
.zx-table-tools { display:flex; flex-wrap:wrap; gap:8px; }
.zx-chart-data .zx-studio-data-form > .zx-studio-actions {
  position:sticky; bottom:-2px; padding:8px 0 2px; background:var(--wg-panel); border-top:1px solid var(--wg-border);
}
.zx-chart-data .zx-studio-actions .vw-gallery-error { margin:0; width:100%; }
.zx-chart-data .zx-studio-data-form { scroll-padding-bottom:52px; }
.zx-chart-data .zx-studio-actions .zx-studio-primary { width:100%; justify-content:center; }
.zx-table-tools .vw-gallery-button { flex:1; position:relative; justify-content:center; align-items:center; }
.zx-table-tools label:focus-within { outline:2px solid var(--studio-accent); outline-offset:1px; }
.zx-table-tools .zx-table-input { position:absolute; inset:0; width:100%; height:100%; opacity:0; cursor:pointer; }
.zx-table-tools [aria-expanded=true] { border-color:var(--studio-accent); color:var(--studio-accent); }
.zx-table-list,.zx-chart-data [role=status] { font-size:13px; line-height:1.5; }
.zx-table-list { max-height:160px; overflow:auto; scrollbar-width:thin; }
.zx-table-list p { margin:0; }
.zx-table-row { display:grid; grid-template-columns:minmax(0,1fr) auto; gap:4px; border-bottom:1px solid var(--wg-border); padding:4px; }
.zx-table-row > button:first-child { background:none; border:0; cursor:pointer; font:inherit; color:inherit; text-align:start; padding:4px 0; overflow-wrap:anywhere; }
.zx-table-row > button:first-child:hover { color:var(--studio-accent); }
.zx-table-row small { display:block; color:var(--wg-muted); font-size:12px; }
.zx-table-row > div { grid-column:1 / -1; }
.zx-chart-data :is(.zx-studio-data-source,.zx-studio-data-form) { min-width:0; overflow-wrap:anywhere; }
.zx-chart-data .zx-table-keep { justify-self:start; font-size:13px; }
.zx-chart-chat { display:flex; flex-direction:column; flex:1; min-height:350px; height:clamp(350px,53vh,670px); max-height:670px;
  min-width:0; border-top:1px solid var(--wg-border); overflow:hidden; }
.zx-chart-chat > h2 { padding:11px 13px 8px; }
.zx-chart-chat > .vw-project-conversation { min-width:0; min-height:0; flex:1; height:auto; background:var(--wg-panel); }
.zx-chart-chat .vw-chat-status { padding:8px 13px; }
.zx-studio-single .zx-studio-assistant { margin-top:0; padding:13px; }
.zx-chart-tray { padding:0; border:1px solid var(--wg-border); border-radius:8px; background:var(--wg-panel); }
.zx-chart-tray-heading { display:flex; align-items:center; gap:9px; padding:7px 10px; min-width:0; }
.zx-chart-tray-toggle { display:inline-flex; align-items:center; gap:7px; min-height:30px; white-space:nowrap;
  border:0; border-radius:5px; color:var(--wg-ink); background:transparent; cursor:pointer; font:inherit; font-weight:500; }
.zx-chart-tray-toggle:hover { background:var(--studio-tint); }
.zx-chart-tray-toggle span { color:var(--studio-accent); font-size:17px; line-height:1; }
.zx-chart-tray-current { color:var(--wg-muted); min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.zx-chart-tray-heading > .vw-gallery-button { margin-inline-start:auto; white-space:nowrap; }
.zx-chart-tray .zx-studio-library-content { border-top:1px solid var(--wg-border); padding:8px 10px 9px; }
.zx-chart-tray .zx-studio-library-content[data-expanded=true] { max-height:310px; overflow:auto; scrollbar-width:thin; }
.zx-chart-tray .zx-studio-component-grid { grid-template-columns:repeat(auto-fill,minmax(min(100%,103px),1fr)); }
.zx-chart-tray .zx-studio-rail-track { grid-template-columns:none; grid-auto-columns:106px; }
.zx-chart-tray .zx-studio-component-card { min-height:69px; grid-template-rows:34px minmax(16px,auto); padding:5px; gap:2px; }
.zx-chart-tray .zx-studio-component-art { height:34px; }
.zx-chart-tray .zx-studio-thumbnail { width:73px; height:34px; }
.zx-chart-tray .zx-studio-thumbnail > :first-child { transform:scale(.33); }
.zx-chart-tray .zx-studio-rail-arrow.vw-gallery-button { margin-top:17px; }
.zx-chart-preview-grid { display:grid; grid-template-columns:minmax(0,1fr) minmax(150px,195px); gap:12px; align-items:start; min-width:0; }
.zx-chart-preview { display:grid; min-width:0; align-content:start; gap:8px; }
.zx-chart-preview .zx-studio-chart-caption { min-height:46px; padding:0 2px; align-items:center; }
.zx-chart-preview .zx-studio-chart-caption > div { min-width:0; overflow-wrap:anywhere; }
.zx-chart-preview .zx-studio-stage-frame { border-color:color-mix(in srgb,var(--studio-accent) 23%,var(--wg-border));
  background:color-mix(in srgb,var(--studio-accent) 5%,var(--wg-panel)); }
.zx-chart-options { min-width:0; background:var(--wg-panel); border:1px solid var(--wg-border); border-radius:8px; overflow:hidden; }
.zx-chart-option-section { display:grid; gap:8px; padding:11px; min-width:0; }
.zx-chart-option-section + .zx-chart-option-section { border-top:1px solid var(--wg-border); }
.zx-chart-option-section h3 { font-size:13px; font-weight:500; margin:0; }
.zx-chart-option-section :is(.zx-studio-text-action,.zx-studio-config summary) { text-align:start; }
.zx-chart-option-section .zx-studio-config .vw-form { grid-template-columns:minmax(0,1fr); }
.zx-chart-option-section :is(.vw-form select,.vw-form input) { max-width:100%; }
.zx-chart-view-choices,.zx-chart-palettes,.zx-chart-size-presets,.zx-chart-size-fields { display:flex; flex-wrap:wrap; gap:5px; }
.zx-chart-options .vw-gallery-button { min-height:27px; padding:3px 6px; font-size:12px; overflow-wrap:anywhere; }
.zx-chart-palettes button { display:inline-flex; align-items:center; gap:5px; }
.zx-chart-palettes button span { width:9px; height:9px; border-radius:50%; }
.zx-chart-saved-views { list-style:none; display:grid; gap:4px; padding:0; margin:0; }
.zx-chart-saved-views button { width:100%; text-align:start; }
.zx-chart-size-fields label { display:grid; gap:3px; flex:1 1 60px; min-width:0; color:var(--wg-muted); font-size:12px; }
.zx-chart-size-fields input { min-width:0; width:100%; font:inherit; padding:3px 5px; min-height:29px;
  border:1px solid var(--wg-border); border-radius:5px; color:var(--wg-ink); background:var(--wg-base); }
@container chart-studio (max-width: 900px) {
  .zx-studio-single { grid-template-columns:minmax(224px,255px) minmax(0,1fr); gap:12px; }
  .zx-chart-preview-grid { grid-template-columns:minmax(0,1fr) minmax(130px,155px); gap:8px; }
  .zx-chart-option-section { padding:8px; }
}
@container chart-studio (max-width: 690px) {
  .zx-studio-single { grid-template-columns:minmax(0,1fr); }
  .zx-studio-single .zx-studio-left { display:contents; }
  .zx-chart-data,.zx-chart-chat,.zx-studio-single .zx-studio-assistant { background:var(--wg-panel); border:1px solid var(--wg-border); border-radius:8px; }
  .zx-chart-chat,.zx-studio-single .zx-studio-assistant { grid-row:3; height:360px; }
}
@container chart-studio (max-width: 440px) {
  .zx-chart-preview-grid { grid-template-columns:minmax(0,1fr); }
  .zx-chart-options { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,160px),1fr)); }
}
`
