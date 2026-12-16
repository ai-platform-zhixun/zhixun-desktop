export const GALLERY_WELCOME_CSS = `
.vw-gallery-shell[data-preview-theme=light] {
  --vw-workbench-primary: #145e46;
  --vw-workbench-on-primary: #fff;
  --wg-accent: var(--vw-workbench-primary);
}
.vw-gallery-shell[data-preview-theme=dark] {
  --vw-workbench-primary: #98ddc1;
  --vw-workbench-on-primary: #102d23;
  --wg-accent: var(--vw-workbench-primary);
}
.vw-gallery-main[data-welcome] {
  --welcome-accent: #146048;
  --welcome-muted: var(--wg-muted);
  --welcome-preview: #102f26;
  --welcome-card: #173a30;
  --welcome-card-edge: #33574a;
  --welcome-preview-ink: #f2faf5;
  --welcome-preview-muted: #b9d3c8;
  --welcome-plot-color: #83ddbd;
}
.vw-gallery-shell[data-preview-theme=light] .vw-gallery-main[data-welcome] {
  --welcome-action: var(--vw-workbench-primary);
  --welcome-on-action: var(--vw-workbench-on-primary);
}
.vw-gallery-shell[data-preview-theme=dark] .vw-gallery-main[data-welcome] {
  --welcome-muted: color-mix(in srgb, var(--wg-muted) 65%, var(--wg-ink));
  --welcome-accent: #a1e5cb;
  --welcome-preview: #112c24;
  --welcome-card: #17382e;
  --welcome-action: var(--vw-workbench-primary);
  --welcome-on-action: var(--vw-workbench-on-primary);
}
.vw-gallery-welcome {
  display: grid; grid-template-columns: minmax(235px,.83fr) minmax(290px,1.17fr); align-items: stretch;
  gap: clamp(23px,5.5cqw,76px); max-width: 1400px;
  margin-inline: auto; padding: clamp(24px,5.6cqw,70px) clamp(10px,3.2cqw,48px);
}
.vw-gallery-main[data-welcome] .vw-gallery-scroll {
  align-content: center;
}
.vw-welcome-intro,.vw-welcome-dashboard { min-width: 0; }
.vw-welcome-intro { align-self: center; padding-block: clamp(10px,1.4cqw,20px); }
.vw-welcome-intro h1 {
  color: var(--wg-ink); font-size: clamp(37px,6.6cqw,81px); line-height:1.14; font-weight:500;
  text-wrap: balance; margin: 0;
}
.vw-welcome-intro > p { color: var(--welcome-muted); margin: 12px 0 26px; font-size: 14px; line-height: 1.6; }
.vw-welcome-actions { display: grid; gap: 10px; }
.vw-welcome-action {
  display: grid; grid-template-columns: auto minmax(0,1fr) auto; align-items: center; gap: 12px;
  min-height: clamp(70px,8cqw,88px); padding: 11px 13px; border: 1px solid var(--wg-border); border-radius: 9px;
  background: var(--wg-panel); color: var(--wg-ink); text-align: start; cursor: pointer; font: inherit;
}
.vw-welcome-action strong,.vw-welcome-action small { display: block; }
.vw-welcome-action strong { font-size: 16px; line-height: 1.4; }
.vw-welcome-action small { color: var(--welcome-muted); font-size: 12px; margin-top: 3px; }
.vw-welcome-action:hover { border-color: var(--welcome-accent); background: var(--wg-hover); }
.vw-welcome-action:focus-visible { outline: 2px solid var(--welcome-accent); outline-offset: 3px; }
.vw-welcome-action:disabled { opacity: .65; cursor: default; }
.vw-welcome-action[data-creation=single] {
  color: var(--welcome-on-action); background: var(--welcome-action); border-color: var(--welcome-action);
}
.vw-welcome-action[data-creation=single]:hover:not(:disabled) { filter: brightness(.94); }
.vw-welcome-action[data-creation=single] :is(small,.vw-welcome-arrow,.vw-welcome-action-icon) { color: inherit; }
.vw-welcome-action[data-creation=single] .vw-welcome-action-icon { border-color: color-mix(in srgb,currentColor 55%,transparent); }
.vw-welcome-action-icon {
  display: grid; place-items: center; width: 39px; height: 39px; border: 1px solid var(--wg-border);
  border-radius: 50%; color: var(--welcome-accent);
}
.vw-welcome-action svg { width: 19px; height: 19px; fill: none; stroke: currentColor; stroke-width: 1.65; stroke-linecap: round; stroke-linejoin: round; }
.vw-welcome-arrow { color: var(--welcome-accent); }
.vw-welcome-dashboard {
  display: grid; grid-template-rows: auto auto 1fr; gap: clamp(10px,1.35cqw,20px);
  padding: clamp(14px,3.25cqw,44px); background: var(--welcome-preview); color: var(--welcome-preview-ink);
  border: 1px solid var(--welcome-card-edge); border-radius: clamp(14px,1.7cqw,24px);
}
.vw-welcome-dashboard > header { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.vw-welcome-dashboard h2 { font-size: clamp(17px,2.15cqw,24px); margin: 0; }
.vw-welcome-dashboard > header span { flex: none; color: var(--welcome-preview-muted); border: 1px solid var(--welcome-card-edge); border-radius: 4px; padding: 2px 7px; font-size: 11px; }
.vw-welcome-metrics,.vw-welcome-panels { display: grid; grid-auto-rows: 1fr; align-items: stretch; gap: 8px; }
.vw-welcome-metrics { grid-template-columns: repeat(3,minmax(0,1fr)); }
.vw-welcome-metrics > div,.vw-welcome-panels > section { background: var(--welcome-card); border: 1px solid var(--welcome-card-edge); border-radius: 7px; min-width: 0; padding: clamp(9px,1.2cqw,16px); }
.vw-welcome-metrics > div { display: flex; flex-direction: column; }
.vw-welcome-metrics > div > span { color: var(--welcome-preview-muted); font-size: 11px; }
.vw-welcome-metrics p { display: flex; align-items: baseline; gap: 3px; color: inherit; margin: auto 0 0; padding-top: 3px; }
.vw-welcome-metrics strong { font-size: clamp(22px,3.45cqw,39px); line-height:1.05; font-weight:500; font-variant-numeric: tabular-nums; }
.vw-welcome-metrics small { color: var(--welcome-preview-muted); font-size: 11px; }
.vw-welcome-panels { grid-template-columns: repeat(2,minmax(0,1fr)); }
.vw-welcome-panels > section { display: grid; grid-template-rows: auto 1fr; }
.vw-welcome-panels h3 { font-size: 12px; margin: 0 0 5px; }
.vw-welcome-plot { display: block; width: 100%; align-self: center; color: var(--welcome-preview-muted); font-size: 11px; }
.vw-welcome-plot text { fill: currentColor; }
.vw-welcome-plot-grid { fill: none; stroke: var(--welcome-card-edge); stroke-width: 1; }
.vw-welcome-plot-area { fill: var(--welcome-plot-color); fill-opacity: .13; }
.vw-welcome-plot-line { fill: none; stroke: var(--welcome-plot-color); stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
.vw-welcome-plot-bar { fill: var(--welcome-plot-color); }
.vw-welcome-board-start { max-width: 760px; margin-inline: auto; padding: clamp(22px,5cqw,72px) 0; }
.vw-welcome-board-start h2 { margin: 0; }
.vw-welcome-board-start p { color: var(--wg-muted); line-height: 1.55; margin: 8px 0 20px; }
.vw-welcome-board-options { display: flex; flex-wrap: wrap; gap: 10px; }
@container gallery-scroll (max-width: 690px) {
  .vw-gallery-welcome { grid-template-columns: minmax(0,1fr); padding-block: 22px; }
  .vw-welcome-intro { padding-block: 0; }
  .vw-welcome-intro h1 { font-size: clamp(34px,8cqw,52px); }
  .vw-welcome-action { min-height: 62px; }
}
@container gallery-scroll (max-width: 460px) {
  .vw-welcome-metrics { gap: 5px; }
  .vw-welcome-metrics > div { padding: 7px 6px; }
  .vw-welcome-panels { grid-template-columns: minmax(0,1fr); }
}
`
