export const STUDIO_CSS = `
/* A fitted canvas changes height with width. Reserve the gutter even at the overflow threshold. */
.vw-gallery-scroll:has(> .zx-studio) { scrollbar-gutter:stable; }
.zx-studio {
  --studio-accent: var(--dsw-alias-state-accent-primary,#315fb1);
  --studio-tint: color-mix(in srgb,var(--studio-accent) 9%,var(--wg-panel));
  max-width: 1440px; margin-inline: auto; color:var(--wg-ink); min-width:0;
  padding: clamp(12px,2vw,28px);
  font-family:var(--ds-font-family-sans, "Segoe UI", "Microsoft YaHei UI", "Microsoft YaHei", system-ui, sans-serif);
  line-height:1.55;
}
[data-preview-theme=dark] .zx-studio { --studio-accent:var(--dsw-alias-state-accent-primary,#94b8ff); }
.zx-studio-heading { display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:12px; padding-bottom:16px; margin-bottom:16px; border-bottom:1px solid var(--wg-border); }
.zx-studio-heading h1 { margin:0; font-family:inherit; font-size:28px; line-height:36px; font-weight:650; }
.zx-studio-heading p,.zx-studio-assistant p,.zx-studio-data-source,.zx-studio-chart-caption p { color:var(--wg-muted); margin:4px 0 0; }
.zx-studio-actions { display:flex; flex-wrap:wrap; align-items:center; gap:7px; }
.zx-studio-actions [role=group] { display:inline-flex; gap:4px; }
.zx-studio :is(button, input, select, textarea):focus-visible { outline:2px solid var(--studio-accent); outline-offset:2px; }
.zx-studio [aria-pressed=true] { border-color:var(--studio-accent); color:var(--studio-accent); background:var(--studio-tint); }
.zx-studio-primary.vw-gallery-button { background:#315fb1; border-color:#315fb1; color:#fff; }
[data-preview-theme=dark] .zx-studio-primary.vw-gallery-button { background:#a7c4fa; border-color:#a7c4fa; color:#152843; }
.zx-studio-notice { padding:9px 11px; border:1px solid var(--wg-border); background:var(--studio-tint); border-radius:7px; }
.zx-studio-body,.zx-studio-work,.zx-studio-template-area { min-width:0; display:grid; gap:12px; align-content:start; }
.zx-studio-single { grid-template-columns:minmax(212px,256px) minmax(0,1fr); gap:20px; align-items:stretch; }
.zx-studio-left,.zx-studio-properties { display:flex; flex-direction:column; gap:8px; align-items:flex-start; min-width:0;
  padding:12px; background:var(--wg-panel); border:1px solid var(--wg-border); border-radius:9px; }
.zx-studio-assistant { width:100%; margin-top:auto; padding-top:16px; border-top:1px solid var(--wg-border); }
.zx-studio-assistant form { display:grid; grid-template-columns:minmax(0,1fr) auto; gap:8px; align-items:end; margin-top:8px; }
.zx-studio-assistant textarea { width:100%; resize:vertical; min-height:56px; padding:8px; border:1px solid var(--wg-border);
  border-radius:6px; color:var(--wg-ink); background:var(--wg-panel); font:inherit; }
.zx-studio-suggestion { display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; margin-top:8px; }
.zx-studio-text-action { padding:2px 0; color:var(--studio-accent,#315fb1); background:none; border:0; cursor:pointer; font:inherit; font-size:12px; }
.zx-studio-source-meta { display:grid; grid-template-columns:auto minmax(0,1fr); gap:4px 12px; margin:0 0 20px; font-size:12px; }
.zx-studio-source-meta dt { color:var(--wg-muted); }
.zx-studio-source-meta dd { margin:0; overflow-wrap:anywhere; }
.zx-studio h2,.zx-studio-properties h2 { margin:0; font-size:15px; }
.zx-studio-section-heading { display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; width:100%; }
.zx-studio-library { display:grid; gap:8px; padding-bottom:16px; border-bottom:1px solid var(--wg-border); }
.zx-studio-library-content { display:grid; gap:10px; min-width:0; }
.zx-studio-library-content[data-expanded=true] { padding:4px 0; }
.zx-studio-library-content input[type=search] { border:1px solid var(--wg-border); border-radius:6px; background:var(--wg-panel); color:var(--wg-ink); padding:8px 12px; font:inherit; }
.zx-studio-library-filters { display:flex; align-items:center; gap:12px; flex-wrap:wrap; color:var(--wg-muted); }
.zx-studio-library-filters select { padding:4px 8px; border:1px solid var(--wg-border); border-radius:6px; color:var(--wg-ink); background:var(--wg-panel); }
.zx-studio-browse-all { margin-inline-start:auto; }
.zx-studio-component-grid,.zx-studio-template-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(min(100%,128px),1fr)); gap:8px; }
.zx-studio-preview-rail { display:grid; grid-template-columns:28px minmax(0,1fr) 28px; gap:8px; align-items:start; min-width:0; }
.zx-studio-rail-track { grid-template-columns:none; grid-auto-flow:column; grid-auto-columns:124px; overflow-x:auto;
  padding:2px 2px 6px; scrollbar-width:thin; min-width:0; scroll-snap-type:x proximity; }
.zx-studio-rail-track .zx-studio-component-card { grid-template-rows:52px minmax(18px,auto) minmax(16px,auto); scroll-snap-align:start; }
.zx-studio-rail-arrow.vw-gallery-button { min-width:28px; width:28px; height:34px; padding:0; margin-top:30px; font-size:20px; line-height:1; }
.zx-studio-rail-arrow.vw-gallery-button:disabled { opacity:.4; cursor:default; }
.zx-studio-component-card { display:grid; gap:4px; align-content:start; min-width:0; min-height:84px; padding:8px; position:relative;
  color:var(--wg-ink); background:var(--wg-panel); border:1px solid var(--wg-border); border-radius:8px; }
.zx-studio-component-card:hover,.zx-studio-component-card:focus-within,.zx-studio-component-card[data-selected=true] {
  border-color:var(--studio-accent,#315fb1); background:var(--studio-tint,var(--wg-fill)); }
.zx-studio-component-card strong { font-size:12px; font-weight:600; }
.zx-studio-component-card small { color:var(--wg-muted); font-size:11px; }
.zx-studio-component-art { display:grid; place-items:center; height:52px; overflow:hidden; pointer-events:none;
  --zx-surface:transparent; --zx-canvas:transparent; --zx-tile:var(--wg-fill); --zx-ink:var(--wg-ink);
  --zx-muted:var(--wg-muted); --zx-slate:var(--wg-muted); --zx-track:var(--wg-border); }
.zx-studio-thumbnail { width:110px; height:52px; }
.zx-studio-thumbnail > :first-child { transform:scale(.5); transform-origin:top left; }
.zx-studio-card-choice { position:absolute; inset:0; border:0; border-radius:inherit; padding:0; background:transparent!important; cursor:pointer; }
.zx-studio-card-choice:focus-visible { outline:2px solid var(--studio-accent,#315fb1); outline-offset:2px; }
.zx-studio-chart-caption { display:flex; align-items:flex-end; flex-wrap:wrap; justify-content:space-between; gap:8px; }
.zx-studio-chart-caption h2 { font-size:21px; line-height:28px; font-weight:600; }
.zx-studio-view-actions { align-items:center; border-top:1px solid var(--wg-border); padding-top:8px; }
.zx-studio-data-origin { margin-inline-start:auto; color:var(--wg-muted); }
.zx-studio-template {
  border:1px solid var(--wg-border); background:var(--wg-panel); color:var(--wg-ink); border-radius:8px;
  min-width:0; padding:9px; display:grid; gap:7px; text-align:start; font:inherit; cursor:pointer;
}
.zx-studio-template:hover { border-color:var(--studio-accent); background:var(--studio-tint); }
.zx-studio-template svg { width:100%; height:76px; }
.zx-studio-template rect { fill:var(--studio-tint); stroke:var(--studio-accent); stroke-opacity:.55; stroke-width:3; }
.zx-studio-viewport { min-width:0; width:100%; }
.zx-studio-viewport[data-orientation=portrait] { width:min(100%,750px); margin-inline:auto; }
.zx-studio-stage-frame { position:relative; margin-inline:auto; box-sizing:border-box;
  max-width:100%; overflow:hidden; background:var(--wg-panel); border:1px solid var(--wg-border); border-radius:8px; }
.zx-studio-stage { position:absolute; left:0; top:0; transform-origin:top left; }
.zx-studio-stage .zx-compact { --zx-surface:var(--wg-panel); --zx-canvas:var(--wg-base);
  --zx-border:var(--wg-border); --zx-track:var(--dsw-alias-border-l2,#9ba7b43a); --zx-ink:var(--wg-ink); --zx-slate:var(--wg-muted); }
.zx-studio-chart-placeholder { position:absolute; inset:12px; display:grid; place-items:center; color:var(--wg-muted); }
.zx-studio-overflow { color:var(--wg-muted); margin:0 0 8px; font-size:12px; }
.zx-studio-slot { position:absolute; border:1px dashed var(--wg-border); color:var(--wg-muted); background:var(--wg-panel);
  text-align:center; display:grid; place-items:center; padding:4px; font:inherit; font-size:12px; line-height:1.4; overflow:hidden; border-radius:6px; }
button.zx-studio-slot { cursor:pointer; }
.zx-studio-slot[data-filled=true] { padding:1px 5px; font-size:11px; top:0; border-style:solid; }
.zx-studio-slot[aria-pressed=true] { border-color:var(--studio-accent); background:var(--studio-tint); color:var(--studio-accent); }
.zx-studio-empty-slot { align-content:center; gap:8px; }
.zx-studio-layout { display:grid; grid-template-columns:minmax(0,1fr) 200px; gap:9px; }
.zx-studio-infinite { min-width:0; height:min(660px,70vh); min-height:320px; border:1px solid var(--wg-border); border-radius:9px; overflow:hidden; }
.zx-studio-properties form { width:100%; display:grid; gap:6px; }
.zx-studio-form,.zx-studio-data-form,.zx-studio-asset-list { display:grid; gap:10px; }
.zx-studio-form label,.zx-studio-data-form label,.zx-studio-properties label { display:grid; gap:4px; font-size:13px; min-width:0; }
.zx-studio-form :is(input,textarea,select),.zx-studio-data-form :is(input,select),.zx-studio-properties input {
  color:var(--wg-ink); background:var(--wg-panel); border:1px solid var(--wg-border); border-radius:6px;
  padding:6px 8px; font:inherit; min-width:0; max-width:100%; }
.zx-studio-data-tabs,.zx-studio-data-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,162px),1fr)); gap:9px; }
.zx-studio-upload { border:1px dashed var(--wg-border); border-radius:6px; align-content:center; padding:5px 8px; }
.zx-studio-upload input { width:100%; }
.zx-studio-form .zx-studio-pattern { display:flex; align-items:center; gap:8px; }
.zx-studio-asset-list { margin-top:9px; }
.zx-studio-evidence-table { border-collapse:collapse; width:100%; font-variant-numeric:tabular-nums; }
.zx-studio-evidence-table :is(th,td) { border-bottom:1px solid var(--wg-border); padding:6px 8px; text-align:start; }
.zx-studio-config { border-top:1px solid var(--wg-border); padding-block-start:8px; }
.zx-studio-config > summary { cursor:pointer; margin-bottom:8px; }
.zx-studio-config .vw-form { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,170px),1fr)); gap:8px; }
.vw-gallery-details:has(.zx-studio-viewport) { width:min(1130px,calc(100% - 24px)); }
.vw-gallery-details:has(.zx-studio-library-content[data-expanded=true]) { width:min(944px,calc(100% - 24px)); }
@media(max-width:750px) {
  .zx-studio-single,.zx-studio-layout { grid-template-columns:minmax(0,1fr); }
  .zx-studio-assistant { padding-top:7px; }
}
@media print {
  .vw-gallery-details[open]:has(.zx-studio-viewport) { position:absolute; width:100%; max-width:none; max-height:none; overflow:visible; border:0; margin:0; }
  .vw-gallery-shell:has(.vw-gallery-details[open] .zx-studio-viewport) { visibility:hidden; }
  .vw-gallery-details[open]:has(.zx-studio-viewport) { visibility:visible; }
  .vw-gallery-details[open]:has(.zx-studio-viewport) :is(header,.zx-studio-actions) { display:none; }
}
`
