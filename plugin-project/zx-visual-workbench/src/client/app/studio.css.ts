export const STUDIO_CSS = `
/* A fitted canvas changes height with width. Reserve the gutter even at the overflow threshold. */
.vw-gallery-scroll:has(> .zx-studio) { scrollbar-gutter:stable; }
.zx-studio {
  --studio-accent: #146048;
  --studio-tint: color-mix(in srgb,var(--studio-accent) 10%,var(--wg-panel));
  max-width: 1440px; margin-inline: auto; color:var(--wg-ink); min-width:0;
  padding: clamp(12px,3vw,32px);
}
[data-preview-theme=dark] .zx-studio { --studio-accent:#9cdec3; }
.zx-studio-heading { display:flex; flex-wrap:wrap; justify-content:space-between; align-items:flex-start; gap:12px; margin-bottom:18px; }
.zx-studio-heading h1 { margin:0; font:700 clamp(30px,4vw,46px)/1.15 "Noto Serif SC","Songti SC",SimSun,serif; }
.zx-studio-heading p,.zx-studio-assistant p,.zx-studio-data-source { color:var(--wg-muted); }
.zx-studio-actions { display:flex; flex-wrap:wrap; align-items:center; gap:7px; }
.zx-studio-actions [role=group] { display:inline-flex; gap:4px; }
.zx-studio :is(button, input, select, textarea):focus-visible { outline:2px solid var(--studio-accent); outline-offset:2px; }
.zx-studio [aria-pressed=true] { border-color:var(--studio-accent); color:var(--studio-accent); background:var(--studio-tint); }
.zx-studio-primary.vw-gallery-button { background:#146048; border-color:#146048; color:#fff; }
[data-preview-theme=dark] .zx-studio-primary.vw-gallery-button { background:#9cdec3; border-color:#9cdec3; color:#102c23; }
.zx-studio-notice { padding:9px 11px; border:1px solid var(--wg-border); background:var(--studio-tint); border-radius:7px; }
.zx-studio-body,.zx-studio-work,.zx-studio-template-area { min-width:0; display:grid; gap:12px; align-content:start; }
.zx-studio-single { grid-template-columns: minmax(170px,235px) minmax(0,1fr); }
.zx-studio-left,.zx-studio-properties { display:flex; flex-direction:column; gap:8px; align-items:flex-start; min-width:0;
  padding:12px; background:var(--wg-panel); border:1px solid var(--wg-border); border-radius:9px; }
.zx-studio-assistant { margin-top:auto; padding-top:24px; }
.zx-studio h2,.zx-studio-properties h2 { margin:0; font-size:15px; }
.zx-studio-library { background:var(--wg-panel); border:1px solid var(--wg-border); border-radius:9px; padding:10px; display:grid; gap:8px; }
.zx-studio-component-grid,.zx-studio-template-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(min(100%,137px),1fr)); gap:7px; }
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
.zx-studio-overflow { color:var(--wg-muted); margin:0 0 8px; font-size:12px; }
.zx-studio-slot { position:absolute; border:1px dashed var(--wg-border); color:var(--wg-muted); background:var(--wg-panel);
  text-align:center; display:grid; place-items:center; padding:4px; font:inherit; font-size:12px; line-height:1.4; overflow:hidden; border-radius:6px; }
button.zx-studio-slot { cursor:pointer; }
.zx-studio-slot[data-filled=true] { padding:1px 5px; font-size:11px; top:0; border-style:solid; }
.zx-studio-slot[aria-pressed=true] { border-color:var(--studio-accent); background:var(--studio-tint); color:var(--studio-accent); }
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
.vw-gallery-details:has(.zx-studio-viewport) { width:min(1130px,calc(100% - 24px)); }
@media(max-width:780px) {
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
