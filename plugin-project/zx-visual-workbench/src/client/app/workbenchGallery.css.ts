export const GALLERY_CSS = `
.vw-gallery-shell {
  --wg-base: var(--dsw-alias-bg-base, Canvas);
  --wg-panel: var(--dsw-alias-bg-layer-1, Canvas);
  --wg-ink: var(--dsw-alias-label-primary, CanvasText);
  --wg-muted: var(--dsw-alias-label-secondary, #69707d);
  --wg-border: var(--dsw-alias-border-l2, #a2a7b033);
  --wg-fill: var(--dsw-alias-fill-l1, #8992a116);
  --wg-hover: var(--dsw-alias-interactive-bg-hover, var(--wg-fill));
  --wg-accent: var(--dsw-alias-state-accent-primary, #4979db);
  box-sizing: border-box; display: grid; grid-template-columns: clamp(132px, 23%, 220px) minmax(0, 1fr);
  width: 100%; height: 100%; min-width: 0; overflow: hidden; container-type: inline-size;
  background: var(--wg-base); color: var(--wg-ink); font: 13px/1.45 "Segoe UI", "Microsoft YaHei", sans-serif;
}
.vw-gallery-shell[data-sidebar-open=false] { grid-template-columns: minmax(0, 1fr); }
.vw-gallery-sidebar[hidden] { display: none; }
.vw-gallery-shell *, .vw-gallery-shell *::before, .vw-gallery-shell *::after { box-sizing: border-box; }
.vw-gallery-shell :is(.vw-gallery-sidebar, .vw-gallery-top, .vw-gallery-card, .vw-gallery-details) :is(button, input),
.vw-gallery-chat > header > button { color: inherit; font: inherit; }
.vw-gallery-shell :is(.vw-gallery-sidebar, .vw-gallery-top, .vw-gallery-card, .vw-gallery-details) :focus-visible,
.vw-gallery-chat > header > button:focus-visible { outline: 2px solid var(--wg-accent); outline-offset: 2px; }
.vw-gallery-sidebar {
  min-height: 0; min-width: 0; overflow: hidden; padding: 15px 12px;
  border-inline-end: 1px solid var(--wg-border); background: var(--wg-base);
  display: grid; grid-template-rows: auto minmax(0, 1fr) min(260px, 42%); gap: 9px;
}
.vw-gallery-side-nav, .vw-gallery-history-list {
  min-width: 0; min-height: 0; overflow: auto; overscroll-behavior-y: contain;
  scrollbar-width: thin; scrollbar-gutter: stable; padding: 4px;
}
.vw-gallery-sidebar[data-history-open=false] { grid-template-rows: auto minmax(0, 1fr) auto; }
.vw-gallery-side-nav { display: grid; align-content: start; gap: 9px; }
.vw-gallery-history {
  display: grid; grid-template-rows: auto minmax(0, 1fr) auto; gap: 4px; min-width: 0; min-height: 0;
  padding-top: 8px; border-top: 1px solid var(--wg-border);
}
.vw-gallery-history > h2 { margin: 0; padding-inline: 11px; font-size: inherit; font-weight: 500; }
.vw-gallery-workspace { min-width: 0; padding: 2px 0 10px; border-bottom: 1px solid var(--wg-border); }
.vw-gallery-home {
  display: flex; align-items: center; gap: 5px; width: 100%; min-width: 0; padding: 1px 3px;
  border: 0; border-radius: 6px; background: transparent; text-align: start; cursor: pointer;
}
.vw-gallery-home:hover { background: var(--wg-hover); }
.vw-gallery-workspace-icon {
  flex: none; display: grid; place-items: center; width: 31px; height: 31px;
}
.vw-gallery-workspace strong { font-size: clamp(16px, 2cqi, 20px); font-weight: 700; white-space: nowrap; }
.vw-gallery-side-section { display: grid; align-content: start; gap: 2px; min-width: 0; }
.vw-gallery-side-section > h2 { margin: 0; font-size: inherit; }
.vw-gallery-section-toggle {
  display: flex; align-items: center; justify-content: space-between; gap: 6px; width: 100%; min-height: 30px;
  padding: 3px 7px; border: 0; border-radius: 6px; background: transparent; cursor: pointer; text-align: start;
}
.vw-gallery-sidebar :is(.vw-gallery-section-toggle, .vw-gallery-primary) { font-weight: 650; }
.vw-gallery-section-toggle:hover { background: var(--wg-hover); }
.vw-gallery-section-chevron { color: var(--wg-muted); line-height: 1; }
.vw-gallery-section-toggle[aria-expanded=true] > .vw-gallery-section-chevron { transform: rotate(90deg); }
.vw-gallery-side-content { display: grid; gap: 2px; min-width: 0; }
.vw-gallery-side-content[hidden] { display: none; }
.vw-gallery-side-button {
  display: flex; justify-content: space-between; align-items: center; gap: 5px; width: 100%;
  min-height: 30px; padding: 4px 7px; border: 1px solid transparent; border-radius: 6px;
  background: transparent; cursor: pointer; text-align: start; overflow-wrap: anywhere;
}
.vw-gallery-side-button span { flex: none; color: var(--wg-muted); font-size: 10px; }
.vw-gallery-side-button:hover, .vw-gallery-side-button[aria-pressed=true] { background: var(--wg-hover); }
.vw-gallery-side-button[aria-pressed=true] { border-color: var(--wg-border); font-weight: 650; }
.vw-gallery-category { padding-inline-start: 14px; }
.vw-gallery-history-list > p { margin: 3px 7px 6px; color: var(--wg-muted); font-size: 11px; }
.vw-gallery-side-button .vw-gallery-chat-label { flex: 1; min-width: 0; display: flex; align-items: baseline; gap: 4px; font-size: inherit; }
.vw-gallery-side-button .vw-gallery-chat-name {
  flex: 0 1 auto; min-width: 0; color: var(--wg-ink); font-size: inherit; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.vw-gallery-side-button .vw-gallery-chat-suffix { white-space: nowrap; font-size: inherit; }
.vw-gallery-history-list .vw-gallery-side-button:disabled { opacity: .6; cursor: default; }
.vw-gallery-new-chat { display: flex; align-items: center; gap: 6px; margin-inline: 4px; text-align: start; }
.vw-gallery-new-chat > span { font-size: 16px; line-height: 1; color: var(--wg-muted); }
.vw-gallery-main {
  position: relative; isolation: isolate; display: grid; grid-template-rows: auto minmax(0, 1fr); min-width: 0; min-height: 0; overflow: hidden;
  background: color-mix(in srgb, var(--wg-base) 98%, var(--wg-ink)); container: gallery-main / inline-size;
}
.vw-gallery-main[data-chart-library=true] { grid-template-rows: auto auto minmax(0, 1fr); }
.vw-gallery-top {
  display: flex; align-items: center; gap: 10px 12px; flex-wrap: wrap; padding: 15px 17px 9px;
  background: var(--wg-base); border-bottom: 1px solid var(--wg-border);
}
.vw-gallery-library-filters {
  display: flex; align-items: center; gap: 6px 12px; flex-wrap: wrap; padding: 8px 17px;
  background: var(--wg-base); border-bottom: 1px solid var(--wg-border);
}
.vw-gallery-library-facets { display: flex; min-width: 0; flex-wrap: wrap; gap: 5px; }
.vw-gallery-library-filters .vw-gallery-button { min-height: 26px; padding: 2px 7px; font-size: 12px; }
.vw-gallery-library-filters .vw-gallery-button[aria-pressed=true] {
  border-color: var(--wg-accent); background: var(--wg-fill); color: var(--wg-ink); font-weight: 650;
}
.vw-gallery-library-filters :focus-visible { outline: 2px solid var(--wg-accent); outline-offset: 2px; }
.vw-gallery-heading { display: flex; align-items: baseline; flex-wrap: wrap; gap: 3px 8px; min-width: 0; }
.vw-gallery-heading h1 { margin: 0; font-weight: 680; font-size: 20px; letter-spacing: -.015em; }
.vw-gallery-heading span { color: var(--wg-muted); font-size: 11px; }
.vw-gallery-toolbar { display: flex; gap: 5px; align-items: center; flex-wrap: wrap; margin-inline-start: auto; min-width: 0; }
.vw-gallery-search {
  min-height: 32px; min-width: 0; padding: 4px 8px; width: 142px;
  border: 1px solid var(--wg-border); border-radius: 6px; background: var(--wg-panel); color: var(--wg-ink);
}
.vw-gallery-search::placeholder { color: var(--wg-muted); }
.vw-gallery-button, .vw-gallery-segment button {
  border: 1px solid var(--wg-border); border-radius: 6px; padding: 3px 8px; min-height: 30px;
  background: var(--wg-panel); cursor: pointer;
}
.vw-gallery-button:hover, .vw-gallery-segment button:hover { background: var(--wg-hover); }
.vw-gallery-button:disabled { opacity: .6; cursor: default; }
.vw-gallery-sidebar-toggle {
  display: inline-flex; align-items: center; gap: 7px; color: var(--wg-ink); font: inherit; white-space: nowrap;
}
.vw-gallery-sidebar-toggle > span {
  display: block; width: 15px; height: 12px; border: 1px solid currentColor; border-radius: 2px;
  background: linear-gradient(to right, transparent 4px, currentColor 4px 5px, transparent 5px);
}
.vw-gallery-segment { display: flex; border: 1px solid var(--wg-border); border-radius: 7px; padding: 2px; }
.vw-gallery-segment button { border: 0; background: transparent; min-height: 25px; padding: 2px 7px; white-space: nowrap; font-size: 11px; }
.vw-gallery-segment button[aria-pressed=true] { background: var(--wg-hover); font-weight: 650; }
.vw-gallery-chart-browse button { padding-inline: 10px; font-size: 12px; }
.vw-gallery-chart-browse button[aria-pressed=true] {
  color: var(--wg-ink); background: var(--wg-hover); box-shadow: inset 0 -2px var(--wg-accent);
}
.vw-gallery-toolbar .vw-gallery-edit { font-size: 11px; color: var(--wg-muted); }
.vw-gallery-shell .vw-gallery-toolbar button.vw-gallery-create {
  color: #101827; font-weight: 800; white-space: nowrap;
}
.vw-gallery-shell[data-preview-theme=dark] .vw-gallery-toolbar button.vw-gallery-create { color: #fff; }
.vw-gallery-primary-action { min-height: 32px; padding: 4px 11px; font-weight: 650; }
.vw-gallery-start { flex: none; max-height: min(42dvh, 310px); overflow-y: auto; padding: 10px 12px; display: grid; gap: 10px; }
.vw-gallery-start-capabilities { display: grid; gap: 7px; }
.vw-gallery-start-lead { display: flex; gap: 9px; align-items: center; padding: 5px 0; }
.vw-gallery-start-icon { display: grid; place-items: center; width: 26px; height: 26px; border-radius: 6px; background: var(--wg-hover); color: var(--wg-ink); }
.vw-gallery-start h3, .vw-gallery-start p { margin: 0; }
.vw-gallery-start h3 { font-size: 12px; font-weight: 680; }
.vw-gallery-start p, .vw-gallery-start-methods span { color: var(--wg-muted); font-size: 11px; line-height: 1.45; }
.vw-gallery-start-methods { display: grid; gap: 5px; }
.vw-gallery-start-methods button {
  display: grid; grid-template-columns: minmax(72px, auto) 1fr auto; align-items: center; gap: 8px; padding: 6px 8px;
  width: 100%; min-width: 0; text-align: start; font-size: 12px; color: var(--wg-ink);
}
.vw-gallery-start-methods button > span[aria-hidden=true] { font-size: 16px; color: var(--wg-muted); }
.vw-gallery-start-methods strong { font-weight: 650; }
.vw-gallery-template-action { display: flex; justify-content: flex-end; padding: 7px 9px; border-top: 1px solid var(--wg-border); }
.vw-gallery-template-action .vw-gallery-button {
  min-height: 28px; padding-inline: 10px; font-size: 12px; font-weight: 650; border-color: var(--wg-accent); background: var(--wg-panel);
}
.vw-gallery-template-action[data-centered-action=true] { justify-content: center; }
.vw-gallery-template-action[data-centered-action=true] .vw-gallery-button { width: min(100%, 156px); }
.vw-gallery-template-action .vw-gallery-button:hover:not(:disabled) { background: var(--wg-hover); }
.vw-gallery-chat-template { margin: 0; padding: 8px 12px; color: var(--wg-ink); border-bottom: 1px solid var(--wg-border); font-size: 12px; }
.vw-gallery-start-prompts { display: grid; gap: 5px; }
.vw-gallery-start-prompts > div { display: flex; flex-wrap: wrap; gap: 5px; }
.vw-gallery-start-prompts button { min-height: 24px; padding: 2px 7px; font-size: 11px; }
.vw-gallery-start-chat-label { margin: 0; padding: 5px 12px; border-top: 1px solid var(--wg-border); color: var(--wg-muted); font-size: 11px; }
.vw-gallery-selection { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 8px 16px; background: var(--wg-base); border-top: 1px solid var(--wg-border); }
.vw-gallery-scroll { min-height: 0; overflow: auto; padding: 14px 16px 20px; scrollbar-width: thin; container: gallery-scroll / inline-size; }
.vw-gallery-welcome {
  width: min(100%, 1080px); margin-inline: auto; padding: clamp(14px, 3.6cqi, 40px) clamp(4px, 2cqi, 20px) 30px;
  display: grid; gap: clamp(22px, 3.4cqi, 34px);
}
.vw-gallery-welcome h1, .vw-gallery-welcome h2, .vw-gallery-welcome p { margin: 0; }
.vw-gallery-welcome-hero {
  display: grid; grid-template-columns: minmax(0, 1.04fr) minmax(0, 1fr); align-items: center; gap: clamp(18px, 3.2cqi, 36px);
  padding: clamp(18px, 3.2cqi, 38px); border: 1px solid var(--wg-border); border-radius: 10px;
  background: linear-gradient(120deg, color-mix(in srgb, var(--wg-accent) 9%, var(--wg-panel)), var(--wg-panel) 64%);
}
.vw-gallery-welcome h1 { font-size: clamp(24px, 4.3cqi, 46px); font-weight: 500; line-height: 1.15; overflow-wrap: anywhere; }
.vw-gallery-welcome-hero p { margin-block-start: 12px; color: var(--wg-muted); font-size: clamp(14px, 1.75cqi, 17px); }
.vw-gallery-welcome-hero img {
  display: block; width: 100%; height: auto; max-width: 440px; justify-self: end;
  border: 1px solid var(--wg-border); border-radius: 8px; background: var(--wg-base);
}
.vw-gallery-welcome h2 { font-size: 17px; font-weight: 500; }
.vw-gallery-welcome-overview { display: grid; gap: 6px; }
.vw-gallery-welcome-overview p { max-width: 62ch; color: var(--wg-muted); font-size: 14px; line-height: 1.65; }
.vw-gallery-welcome-links ul {
  display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 24px;
  margin: 8px 0 0; padding: 0; list-style: none;
}
.vw-gallery-welcome-links li { min-width: 0; border-top: 1px solid var(--wg-border); }
.vw-gallery-welcome-links button {
  display: flex; width: 100%; min-height: 60px; align-items: center; justify-content: space-between; gap: 8px;
  padding: 9px 8px; border: 0; border-radius: 5px; color: var(--wg-ink); background: transparent; font: inherit; text-align: start; cursor: pointer;
}
.vw-gallery-welcome-links button:hover { background: var(--wg-hover); }
.vw-gallery-welcome-links button:focus-visible { outline: 2px solid var(--wg-accent); outline-offset: -2px; }
.vw-gallery-welcome-links button > span:first-child { display: grid; gap: 2px; min-width: 0; }
.vw-gallery-welcome-links button strong { font-size: 14px; font-weight: 500; }
.vw-gallery-welcome-links button span span { color: var(--wg-muted); }
.vw-gallery-welcome-links button > span[aria-hidden=true] { color: var(--wg-accent); font-size: 18px; }
@container gallery-scroll (max-width: 540px) {
  .vw-gallery-welcome-hero, .vw-gallery-welcome-links ul { grid-template-columns: minmax(0, 1fr); }
  .vw-gallery-welcome-hero img { justify-self: start; }
}
.vw-gallery-collection { min-width: 0; }
.vw-gallery-collection[data-scope=template] { max-inline-size: 800px; }
.vw-gallery-collection[data-layout=masonry] {
  display: grid; align-items: start; column-gap: 12px; grid-auto-flow: row dense; grid-auto-rows: 1px;
  --wg-grid-columns: 1; grid-template-columns: repeat(var(--wg-grid-columns), minmax(0, 1fr));
}
.vw-gallery-collection[data-layout=masonry] > .vw-gallery-card { grid-column: var(--wg-column, 1); }
/* Example layouts use a stable reading order. Template cards use measured column placement. */
@container gallery-scroll (424px <= width < 642px) {
  .vw-gallery-collection[data-layout=masonry] { --wg-grid-columns: 2; }
  .vw-gallery-collection[data-layout=masonry] > .vw-gallery-card:nth-child(2n) { --wg-column: 2; }
}
@container gallery-scroll (width >= 642px) {
  .vw-gallery-collection[data-layout=masonry] { --wg-grid-columns: 3; }
  .vw-gallery-collection[data-layout=masonry] > .vw-gallery-card:nth-child(3n + 2) { --wg-column: 2; }
  .vw-gallery-collection[data-layout=masonry] > .vw-gallery-card:nth-child(3n) { --wg-column: 3; }
}
@container gallery-scroll (width >= 642px) {
  .vw-gallery-collection[data-layout=masonry][data-compact=true] { --wg-grid-columns: 2; }
}
@container gallery-scroll (width >= 424px) {
  .vw-gallery-collection[data-preview-pair=true] {
    --wg-grid-columns: 2; grid-template-columns: minmax(0, var(--wg-first-track)) minmax(0, 1fr);
  }
  .vw-gallery-collection[data-preview-pair=true] > .vw-gallery-card:nth-child(2) { --wg-column: 2; }
}
.vw-gallery-collection[data-layout=grid] { display: grid; gap: 12px; grid-template-columns: repeat(auto-fill, minmax(min(206px, 100%), 1fr)); align-items: stretch; }
.vw-gallery-collection[data-scope=template]:has(> .vw-gallery-card:only-child) {
  --wg-grid-columns: 1; max-inline-size: 300px; grid-template-columns: minmax(0, 1fr);
}
.vw-gallery-card {
  display: flex; flex-direction: column; min-width: 0; border-radius: 8px; overflow: hidden;
  border: 1px solid color-mix(in srgb, var(--wg-ink) 17%, var(--wg-panel));
  background: var(--wg-panel);
}
.vw-gallery-collection[data-layout=masonry] .vw-gallery-card { grid-row-end: span var(--wg-card-rows, 240); }
.vw-gallery-image { position: relative; flex: none; width: 100%; overflow: hidden; background: var(--wg-fill); border-bottom: 1px solid var(--wg-border); }
.vw-gallery-image img { display: block; width: 100%; height: 100%; object-fit: contain; }
.vw-gallery-collection[data-layout=masonry] .vw-gallery-image img { height: auto; }
.vw-gallery-collection[data-layout=grid] .vw-gallery-image { aspect-ratio: 4 / 3; }
.vw-gallery-collection[data-layout=grid] .vw-gallery-image[data-portrait=true] img { object-fit: cover; object-position: top; }
.vw-gallery-card-heading, .vw-gallery-card-footer {
  display: flex; padding: 7px 9px;
}
.vw-gallery-card-heading { justify-content: space-between; align-items: center; gap: 6px; border-bottom: 1px solid var(--wg-border); }
.vw-gallery-card-footer { flex: 1; align-items: flex-end; gap: 8px; }
.vw-gallery-card-footer > button.vw-gallery-card-detail {
  display: inline-flex; align-items: center; gap: 5px; flex: none; min-height: 28px; margin-inline-start: auto;
  font-size: 12px; font-weight: 500; white-space: nowrap; background: var(--wg-fill);
}
.vw-gallery-card-footer > button.vw-gallery-card-detail:hover { background: var(--wg-hover); }
.vw-gallery-kind {
  display: inline-block; padding: 0 4px; border: 1px solid var(--wg-border); border-radius: 4px; white-space: nowrap;
  background: var(--wg-fill); color: var(--wg-muted); font-size: 10px; line-height: 15px;
}
.vw-gallery-card-heading > :is(h2, h3) { margin: 0; font-size: 16px; font-weight: 650; text-align: start; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; max-width: 100%; }
.vw-gallery-card-footer > p {
  margin: 0; color: var(--wg-muted); font-size: 11px; overflow: hidden; display: -webkit-box;
  -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-height: 1.45;
}
.vw-gallery-collection[data-layout=masonry] .vw-gallery-card-footer > p { block-size: 2lh; }
.vw-gallery-live-preview {
  position: relative; width: 100%; aspect-ratio: 16 / 10; display: grid; place-items: center;
  overflow: hidden; background: var(--wg-fill);
}
.vw-gallery-live-preview[data-expanded=true] { margin-top: 10px; aspect-ratio: auto; min-height: 155px; overflow: visible; }
.vw-gallery-live-preview[data-natural=true] .vw-gallery-layout-preview { max-height: none; }
.vw-gallery-preview-viewport { position: relative; overflow: hidden; }
.vw-gallery-preview-stage { position: absolute; top: 0; left: 0; transform-origin: top left; pointer-events: none; }
.vw-gallery-layout-preview { display: block; width: 100%; height: 100%; max-height: 68dvh; }
.vw-gallery-layout-preview rect { fill: var(--wg-panel); stroke: var(--wg-border); stroke-width: 2; }
.vw-gallery-layout-preview path { stroke: var(--wg-border); }
.vw-gallery-layout-preview text { fill: var(--wg-ink); }
.vw-gallery-preview-message { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; color: var(--wg-muted); }
.vw-gallery-component-groups { display: grid; gap: 16px; }
.vw-gallery-component-groups section > h2 { margin: 0 0 9px; font-size: 15px; font-weight: 650; }
.vw-gallery-component-grid {
  display: grid; grid-template-columns: repeat(auto-fill, minmax(min(204px, 100%), 1fr)); gap: 10px; align-items: start;
}
.vw-gallery-component-grid .vw-gallery-card-heading { justify-content: space-between; gap: 6px; padding: 4px 8px; }
.vw-gallery-component-grid .vw-gallery-card-heading > input { flex: none; margin: 0; }
.vw-gallery-component-grid .vw-gallery-card-heading > input + :is(h2, h3) { margin-inline-end: auto; }
.vw-gallery-component-grid .vw-gallery-card-heading > :is(h2, h3) { line-height: 1.35; }
.vw-gallery-card-heading > button.vw-gallery-card-detail {
  flex: none; min-height: 24px; padding: 1px 5px; font-size: 11px; line-height: 1.2; white-space: nowrap;
}
.vw-gallery-component-thumbnail {
  width: 100%; aspect-ratio: 16 / 9; max-height: 172px; min-width: 0; padding: 8px 10px; overflow: hidden;
  background: var(--wg-fill); pointer-events: none;
}
.vw-gallery-official-thumbnail { padding: 0; }
.vw-gallery-official-thumbnail img { display: block; width: 100%; height: 100%; object-fit: cover; }
.vw-gallery-process-thumbnail { display: block; }
.vw-gallery-component-grid [data-component-kind=chart] .vw-gallery-component-thumbnail
  :is(svg text, svg foreignObject, .zx-legend-item, [data-legend], [data-legend-item], [data-legend-key]) { display: none; }
.vw-gallery-component-render { width: 100%; height: 100%; min-width: 0; overflow: hidden; }
.vw-gallery-component-preview {
  height: clamp(190px, 57dvh, 410px); min-width: 0; padding: 8px;
  border: 1px solid var(--wg-border); border-radius: 6px; background: var(--wg-fill);
  overflow: auto; scrollbar-width: thin;
}
.vw-gallery-chart-pair { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 310px), 1fr)); gap: 12px; }
.vw-gallery-chart-pair > section { min-width: 0; }
.vw-gallery-chart-pair h3 { margin: 0 0 6px; font-size: 13px; font-weight: 650; }
.vw-gallery-linkage { max-width: 1120px; }
.vw-gallery-linkage-toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; margin-bottom: 14px; color: var(--wg-muted); }
.vw-gallery-linkage-toolbar p { margin: 0; }
.vw-gallery-empty { padding: 25px 6px; color: var(--wg-muted); }
.vw-gallery-chat {
  position: absolute; grid-area: 2 / 1; z-index: 1; inset: 0 0 0 auto; width: min(430px, 100%); min-width: 0;
  display: flex; flex-direction: column; background: var(--wg-base);
  border-inline-start: 1px solid var(--wg-border); box-shadow: var(--dsw-shadow-lv2, 0 8px 24px #0004);
  transform: translateX(101%); visibility: hidden;
  transition: transform 190ms ease, visibility 0s linear 190ms;
}
.vw-gallery-chat[data-open=true] { transform: translateX(0); visibility: visible; transition-delay: 0s; }
@starting-style { .vw-gallery-chat[data-open=true] { transform: translateX(101%); } }
@media (prefers-reduced-motion: reduce) { .vw-gallery-chat { transition: none; } }
.vw-gallery-chat > header {
  display: flex; justify-content: space-between; align-items: center; gap: 9px; flex: none;
  min-height: 46px; padding: 7px 10px 7px 13px; border-bottom: 1px solid var(--wg-border);
}
.vw-gallery-chat > header h2 { margin: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 13px; font-weight: 650; }
.vw-gallery-chat > header > button { flex: none; width: 30px; font-size: 18px; line-height: 1; }
.vw-gallery-chat-mount { flex: 1; min-height: 0; min-width: 0; overflow: hidden; }
.vw-gallery-composer-actions { display: flex; flex: none; justify-content: flex-end; padding: 2px 12px 6px; }
.vw-gallery-composer-actions .vw-gallery-button { min-height: 24px; padding: 2px 8px; font-size: 11px; }
.vw-gallery-chat:has([data-has-draft=true]) > :is(.vw-gallery-start, .vw-gallery-start-chat-label) { display: none; }
.vw-gallery-chat:has([data-draft-open=true]) { inset-inline: 0; width: auto; border-inline-start: 0; box-shadow: none; }
.vw-gallery-main:has([data-draft-open=true]) > :is(.vw-gallery-scroll, .vw-gallery-selection) { visibility: hidden; }
.vw-gallery-draft-review, .vw-gallery-draft-chat { height: 100%; min-width: 0; min-height: 0; }
.vw-gallery-draft-review { display: grid; grid-template: minmax(0, 1fr) / minmax(0, 1fr); }
.vw-gallery-draft-review[data-draft-open=true] { grid-template-columns: minmax(0, 1fr) min(48%, 430px); }
.vw-gallery-draft-chat { display: flex; flex-direction: column; }
.vw-gallery-draft-review[data-draft-open=true] > .vw-gallery-draft-chat { border-inline-start: 1px solid var(--wg-border); }
.vw-gallery-draft-chat > .vw-project-conversation { flex: 1; height: auto; }
.vw-gallery-draft-guide {
  display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; padding: 8px 13px; flex: none;
  border-top: 1px solid var(--wg-border); background: var(--wg-panel); color: var(--wg-muted); font-size: 12px;
}
.vw-gallery-draft-guide p { flex: 1 1 190px; margin: 0; }
.vw-gallery-draft-preview {
  display: grid; grid-template-rows: auto minmax(0, 1fr) auto; min-width: 0; min-height: 0;
  background: var(--wg-panel);
}
.vw-gallery-draft-preview > :is(header, footer) { padding: 9px 13px; }
.vw-gallery-draft-preview > header { display: grid; gap: 4px; min-width: 0; border-bottom: 1px solid var(--wg-border); }
.vw-gallery-draft-meta { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 4px 8px; }
.vw-gallery-draft-meta > span { color: var(--wg-muted); font-size: 12px; }
.vw-gallery-draft-preview h3 { margin: 0; font-size: 20px; font-weight: 500; line-height: 1.25; overflow-wrap: anywhere; }
.vw-gallery-draft-preview button, .vw-gallery-draft-guide button { color: var(--wg-ink); font: inherit; }
.vw-gallery-draft-preview header button { flex: none; width: 30px; font-size: 17px; }
.vw-gallery-draft-tools { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; margin-inline-start: auto; }
.vw-gallery-draft-tools span {
  padding: 2px 7px; border-radius: 4px; font-size: 11px; white-space: nowrap; color: var(--wg-muted);
  background: var(--wg-fill); border: 1px solid var(--wg-border);
}
.vw-gallery-draft-preview button:focus-visible, .vw-gallery-draft-guide button:focus-visible { outline: 2px solid var(--wg-accent); outline-offset: 2px; }
.vw-gallery-draft-scroll { min-height: 0; overflow: auto; overscroll-behavior: contain; padding: 10px 13px; }
.vw-gallery-draft-planning-layout { display: grid; gap: 8px; }
.vw-gallery-draft-planning-layout section {
  min-height: 116px; padding: 14px; background: var(--wg-fill); border: 1px dashed var(--wg-border); border-radius: 8px;
}
.vw-gallery-draft-planning-layout section:first-child { min-height: 210px; }
.vw-gallery-draft-planning-layout :is(h4, p), .vw-gallery-draft-context p { margin: 0; overflow-wrap: anywhere; }
.vw-gallery-draft-planning-layout h4 { margin-block-end: 6px; }
.vw-gallery-draft-planning-layout p { color: var(--wg-muted); font-size: 13px; }
.vw-draft-regions { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.vw-draft-regions p { width: 100%; line-height: 1.6; }
.vw-draft-regions button { max-width: 100%; white-space: normal; overflow-wrap: anywhere; }
.vw-gallery-draft-context { margin-block: 0 8px; padding: 7px 10px; border: 1px solid var(--wg-border); border-radius: 7px; font-size: 12px; }
.vw-gallery-draft-context summary { cursor: pointer; }
.vw-gallery-draft-context :is(p, ul) { margin-block: 6px; }
.vw-gallery-live-preview[data-draft=true] { margin: 0; grid-template-columns: minmax(0, 1fr); align-content: start; background: transparent; }
.vw-gallery-draft-viewport-header {
  position: sticky; z-index: 2; inset-block-start: 0; inset-inline-start: 0; justify-self: stretch;
  display: flow-root; background: var(--wg-panel);
}
.vw-gallery-draft-toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; padding: 4px 0 8px; }
.vw-gallery-draft-toolbar .vw-gallery-button { min-height: 27px; padding: 3px 7px; font-size: 12px; }
.vw-gallery-draft-toolbar .vw-gallery-button[aria-pressed=true] { color: var(--wg-accent); border-color: var(--wg-accent); }
.vw-gallery-draft-toolbar output { min-width: 42px; text-align: center; color: var(--wg-muted); font-size: 12px; font-variant-numeric: tabular-nums; }
.vw-gallery-live-preview[data-draft=true] .vw-gallery-preview-viewport { justify-self: start; }
.vw-gallery-draft-preview > footer { display: flex; justify-content: flex-end; border-top: 1px solid var(--wg-border); }
.vw-gallery-draft-preview footer button { max-width: 100%; padding-inline: 14px; font-weight: 650; border-color: var(--wg-accent); overflow-wrap: anywhere; }
.vw-gallery-draft-preview footer button:hover:not(:disabled) { background: var(--wg-hover); }
.vw-gallery-chat-state { display: flex; align-items: center; gap: 8px; padding: 9px 13px; color: var(--wg-muted); }
.vw-gallery-error { margin: 0; padding: 6px 13px; font-size: 12px; color: var(--dsw-alias-state-danger-primary, var(--wg-ink)); }
.vw-gallery-details {
  width: min(698px, calc(100% - 28px)); max-height: calc(100% - 28px); padding: 0; overflow: hidden;
  border: 1px solid var(--wg-border); border-radius: 8px;
  background: var(--wg-panel); color: var(--wg-ink); box-shadow: 0 12px 38px #0004;
}
.vw-gallery-details::backdrop { background: #0006; }
.vw-gallery-details-frame { display: flex; flex-direction: column; max-height: calc(100dvh - 30px); }
.vw-gallery-details header {
  display: flex; justify-content: space-between; align-items: start; gap: 12px; flex: none;
  padding: 11px 14px; border-bottom: 1px solid var(--wg-border);
}
.vw-gallery-details h2 { margin: 0; font-size: 16px; }
.vw-gallery-details p { margin: 3px 0 0; color: var(--wg-muted); font-size: 12px; }
.vw-gallery-details header button { flex: none; width: 30px; padding: 0; font-size: 18px; line-height: 1; }
.vw-gallery-details-scroll { min-height: 0; overflow: auto; padding: 12px; scrollbar-width: thin; }
.vw-gallery-details-scroll:focus-visible { outline-offset: -2px; }
.vw-gallery-details-scroll > img { display: block; width: min(100%, 640px); height: auto; margin-inline: auto; border-radius: 5px; }
.vw-gallery-refine { display: grid; gap: 10px; }
.vw-gallery-refine > p { margin: 0; padding: 10px 12px; border-radius: 5px; background: var(--wg-fill); white-space: pre-wrap; overflow-wrap: anywhere; }
.vw-gallery-refine label { display: grid; gap: 6px; font-weight: 600; }
.vw-gallery-refine textarea { width: 100%; min-height: 100px; resize: vertical; padding: 10px 12px; font: inherit; font-weight: 400; color: var(--wg-ink); background: var(--wg-base); border: 1px solid var(--wg-border); border-radius: 5px; }
.vw-gallery-refine button { justify-self: end; border-color: var(--wg-accent); }
.vw-gallery-refine-state { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; color: var(--wg-muted); font-size: 12px; }
.vw-gallery-variants { display: grid; gap: 8px; margin-block-end: 12px; }
.vw-gallery-preview-guide { margin-top: 10px; font-size: 12px; }
.vw-gallery-preview-guide > summary { width: fit-content; max-width: 100%; padding: 5px 0; color: var(--wg-ink); cursor: pointer; font-weight: 600; }
.vw-gallery-preview-guide .vw-gallery-component-usage { margin: 0; padding: 6px 0 12px; border-top: 0; }
.vw-gallery-preview-actions { flex: none; gap: 8px; padding-inline: 12px; }
.vw-gallery-component-usage { display: grid; gap: 8px; margin: 12px 0 0; padding-top: 12px; border-top: 1px solid var(--wg-border); font-size: 12px; }
.vw-gallery-component-usage > div { display: grid; grid-template-columns: minmax(4em, max-content) minmax(0, 1fr); gap: 10px; }
.vw-gallery-component-usage dt { color: var(--wg-muted); font-weight: 600; }
.vw-gallery-component-usage dd { margin: 0; line-height: 1.5; overflow-wrap: anywhere; }
.vw-gallery-binding-summary { display: grid; gap: 3px; }
.vw-gallery-binding-summary strong { margin-inline-end: 4px; }
.vw-gallery-component-reference { margin-top: 12px; padding: 8px 0; border-top: 1px solid var(--wg-border); font-size: 12px; }
.vw-gallery-component-reference summary { cursor: pointer; color: var(--wg-ink); font-weight: 600; }
.vw-gallery-settings-table { width: 100%; margin: 10px 0 0; border-collapse: collapse; text-align: start; overflow-wrap: anywhere; }
.vw-gallery-settings-table caption { padding: 4px 0; color: var(--wg-ink); font-weight: 600; text-align: start; }
.vw-gallery-settings-table :is(th, td) { padding: 5px 6px; vertical-align: top; border-bottom: 1px solid var(--wg-border); text-align: start; }
.vw-gallery-settings-table th { color: var(--wg-muted); font-weight: 600; }
.vw-gallery-variant-row { display: grid; grid-template-columns: minmax(72px, max-content) minmax(0, 1fr); align-items: baseline; gap: 4px 10px; }
.vw-gallery-variant-label { font-size: 12px; font-weight: 600; color: var(--wg-muted); }
.vw-gallery-variant-options { display: flex; flex-wrap: wrap; gap: 5px; min-width: 0; }
.vw-gallery-select { color-scheme: light; color: var(--wg-ink); font: inherit; }
.vw-gallery-shell[data-preview-theme=dark] .vw-gallery-select { color-scheme: dark; }
.vw-gallery-select option { color: CanvasText; background-color: Canvas; }
.vw-gallery-variant-options > button { min-height: 30px; max-width: 100%; padding-inline: 10px; white-space: normal; }
.vw-gallery-variant-options > button[aria-pressed=true] {
  border-color: var(--wg-accent); background: color-mix(in srgb, var(--wg-accent) 16%, var(--wg-panel)); font-weight: 650;
}
.vw-gallery-mark-key { margin-block-end: 8px; color: var(--wg-ink); font-size: 13px; line-height: 1.45; }
.vw-gallery-mark-key ul { display: flex; flex-wrap: wrap; gap: 6px 14px; margin: 0; padding: 0; list-style: none; }
.vw-gallery-mark-key li { display: inline-flex; align-items: center; gap: 6px; }
.vw-gallery-mark-key li svg { flex: none; }
.vw-gallery-mark-key p { font-size: 11px; }
@media (max-width: 420px) {
  .vw-gallery-variant-row { grid-template-columns: minmax(0, 1fr); }
}
@container gallery-main (max-width: 550px) {
  .vw-gallery-toolbar { margin-inline-start: 0; }
  .vw-gallery-top { padding: 10px; gap: 6px; }
  .vw-gallery-scroll { padding: 9px 10px 14px; }
}
@container (max-width: 820px) {
  .vw-gallery-sidebar { padding: 9px 6px; }
  .vw-gallery-workspace { padding-inline: 0; }
  .vw-gallery-workspace-icon { width: 24px; height: 24px; }
}
.vw-gallery-draft-scroll > .vw-gallery-select { margin-block-end: 8px; max-width: 100%; }
.vw-gallery-draft-review-status {
  width: 100%; box-sizing: border-box; padding: 5px 8px; margin: 0 0 6px; font-size: 12px; color: var(--wg-ink);
  background: var(--wg-fill); border-radius: 6px;
}
.vw-gallery-draft-review-status > button { margin-inline-start: 8px; }
.vw-gallery-draft-outline {
  display: grid; gap: 8px; min-width: 0; width: 100%; margin: 0; padding: 0; list-style: none;
  overflow-wrap: anywhere; color: var(--wg-ink);
}
.vw-gallery-draft-outline > li {
  min-width: 0; padding: 10px 12px; border: 1px solid var(--wg-border); border-radius: 8px; background: var(--wg-base);
}
.vw-gallery-draft-outline h4 { margin: 0; font-size: 14px; font-weight: 650; }
.vw-gallery-draft-outline span { display: block; margin-top: 2px; font-size: 12px; }
.vw-gallery-draft-outline p { margin: 5px 0 0; font-size: 13px; line-height: 1.5; white-space: pre-wrap; }
.vw-gallery-draft-outline .vw-gallery-draft-outline-detail { font-size: 12px; }
.vw-gallery-draft-target-error { display: flex; flex: 1 0 100%; flex-wrap: wrap; align-items: center; gap: 6px; }
.vw-gallery-live-preview[data-draft=true] .vw-gallery-preview-viewport { border-radius: 10px; }
.vw-gallery-live-preview[data-draft=true] .zx-panel-title { white-space: normal; overflow-wrap: anywhere; }
.vw-gallery-live-preview[data-preview-repair="2"] :is(.zx-panel-title, .zx-panel-body section, .zx-panel-body aside) {
  color: var(--zx-ink) !important;
}
.vw-gallery-live-preview[data-preview-repair="2"] :is(.zx-legend-item, [data-legend], [data-legend-item], [data-legend-key]) text { fill: var(--zx-ink) !important; }
`
