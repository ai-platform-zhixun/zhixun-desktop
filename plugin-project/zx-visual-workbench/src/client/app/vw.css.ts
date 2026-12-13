/**
 * Workbench shell follows Worktable's host theme, tabs and dock geometry.
 * Canvas components use their own compact chart theme.
 * All selectors use the `vw-` prefix so the styles cannot leak into the
 * component library rendered beside them.
 */

/** CSS text injected once by the client entry; every class name is `vw-` prefixed. */
export const VW_CSS = `
.vw-root {
  --vw-gap: 7px;
  --vw-canvas: var(--dsw-alias-bg-base, #19191a);
  --vw-workarea: color-mix(in srgb, var(--vw-canvas) 97%, var(--vw-ink));
  --vw-surface: var(--dsw-alias-bg-base, #19191a);
  --vw-tile: var(--dsw-alias-fill-l1, color-mix(in srgb, var(--vw-surface) 94%, var(--vw-ink)));
  --vw-border: var(--dsw-alias-border-l2, color-mix(in srgb, var(--vw-surface) 82%, var(--vw-ink)));
  --vw-hairline: var(--dsw-alias-border-l1, color-mix(in srgb, var(--vw-surface) 89%, var(--vw-ink)));
  --vw-track: var(--dsw-alias-fill-l2, color-mix(in srgb, var(--vw-surface) 84%, var(--vw-ink)));
  --vw-ink: var(--dsw-alias-label-primary, #f4f4f5);
  --vw-muted: var(--dsw-alias-label-secondary, color-mix(in srgb, var(--vw-ink) 72%, var(--vw-surface)));
  --vw-green: #00c653;
  --vw-blue: var(--dsw-alias-state-accent-primary, #4f8ef7);
  --vw-amber: #ff9d00;
  --vw-teal: #00b6a5;
  --vw-purple: #8a4cf0;
  --vw-slate: #94a3b8;
  --vw-pink: #ed3a98;
  --vw-orange: #f86b12;
  --vw-trend: #8dbdff;
  --vw-tone: var(--vw-slate);
  --vw-tone-ink: var(--vw-muted);
  color: var(--vw-ink);
  font: 13px/1.4 "Segoe UI", "Microsoft YaHei", sans-serif;
  font-variant-numeric: tabular-nums;
}
.vw-shell, .vw-nav, .vw-nav-title, .vw-nav-item, .vw-main, .vw-col, .vw-row,
.vw-toolbar, .vw-grid, .vw-card, .vw-card-title, .vw-card-body, .vw-card-flush,
.vw-band, .vw-preview, .vw-badge, .vw-tag, .vw-chips, .vw-stats, .vw-stat,
.vw-btn, .vw-actions, .vw-input, .vw-select, .vw-textarea, .vw-check,
.vw-seg, .vw-seg-item, .vw-tabs, .vw-tab, .vw-panel, .vw-fold, .vw-fold-title,
.vw-fold-head, .vw-fold-body, .vw-form, .vw-field, .vw-sub, .vw-map-row,
.vw-transform, .vw-code-chip, .vw-code, .vw-events, .vw-event, .vw-icon, .vw-empty {
  box-sizing: border-box;
}
.vw-root :focus-visible { outline: 2px solid var(--vw-blue); outline-offset: 1px; }

.vw-tone-green { --vw-tone: var(--vw-green); --vw-tone-ink: #34d97a; }
.vw-tone-blue { --vw-tone: var(--vw-blue); --vw-tone-ink: #6ea6ff; }
.vw-tone-amber { --vw-tone: var(--vw-amber); --vw-tone-ink: #ffb733; }
.vw-tone-teal { --vw-tone: var(--vw-teal); --vw-tone-ink: #2fd4c5; }
.vw-tone-purple { --vw-tone: var(--vw-purple); --vw-tone-ink: #ab83f5; }
.vw-tone-slate { --vw-tone: var(--vw-slate); --vw-tone-ink: #aab6c7; }
.vw-tone-pink { --vw-tone: var(--vw-pink); --vw-tone-ink: #f56cb3; }
.vw-tone-orange { --vw-tone: var(--vw-orange); --vw-tone-ink: #ff8c42; }
.vw-tone-trend { --vw-tone: var(--vw-trend); --vw-tone-ink: var(--vw-trend); }

.vw-shell { display: flex; background: var(--vw-canvas); container-type: inline-size; }
.vw-canvas-shell {
  flex-direction: column; position: relative; min-height: 0; overflow: hidden;
  --vw-chat-width: clamp(300px, 26cqw, 382px);
}
.vw-workspace-header {
  display: flex; align-items: center; flex-wrap: wrap; gap: 4px; min-height: 40px; padding: 0 10px 0 0;
  background: var(--vw-surface); border-bottom: 1px solid var(--vw-hairline);
}
.vw-left-switch {
  box-sizing: border-box; display: flex; align-items: center; gap: 3px; padding-inline: 9px;
  margin-right: 6px; align-self: stretch; border-right: 1px solid var(--vw-hairline);
}
.vw-left-switch svg { width: 16px; height: 16px; stroke: currentColor; stroke-width: 1.5; fill: none; stroke-linejoin: round; stroke-linecap: round; }
.vw-root .vw-left-switch button.vw-btn {
  position: relative; display: inline-flex; align-items: center; gap: 6px; padding: 0 10px;
  min-height: 39px; border: 0; border-radius: 0; font-size: 13px; background: transparent;
}
.vw-root .vw-left-switch button:is([aria-pressed="true"],[aria-expanded="true"]) {
  background: transparent; color: var(--vw-blue); font-weight: 600; box-shadow: inset 0 -2px var(--vw-blue);
}
.vw-canvas-shell:not(:has(.vw-library-dock)) .vw-left-switch .vw-insert-toggle { display: none; }
.vw-left-switch .vw-fold-chat { margin-left: auto; }
@container (min-width: 821px) {
  .vw-canvas-shell[data-left="chat"] .vw-left-switch { width: var(--vw-chat-width); }

}
.vw-edit-feedback { flex: 1 1 80px; min-width: 0; color: var(--vw-muted); font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.vw-root .vw-workspace-header button:disabled { opacity: .46; cursor: default; }
.vw-canvas-nav { display: flex; align-items: center; gap: 4px; margin-inline-start: auto; }
.vw-canvas-nav button { white-space: nowrap; }
.vw-main.vw-workspace-main { min-width: 0; min-height: 0; flex: 1; overflow: hidden; padding: 0; }
.vw-main.vw-workspace-main[data-page="projects"] { overflow: auto; padding: 8px; }
.vw-workspace-view, .vw-workspace { height: 100%; min-height: 0; min-width: 0; }
.vw-workspace-view {
  position: relative; display: grid; grid-template-columns: 0 minmax(0, 1fr); grid-template-rows: minmax(0, 1fr);
}
.vw-workspace-view[hidden] { display: none; }
.vw-workspace { grid-column: 2; grid-row: 1; }
.vw-chat-rail {
  grid-area: 1 / 1; min-height: 0; min-width: 0;
  background: var(--vw-surface); border-inline-end: 1px solid var(--vw-hairline);
}
.vw-library-dock:not([hidden]) {
  display: flex; align-items: center; position: relative; gap: 6px; flex: 0 0 calc(100% + 16px); min-width: 0;
  margin-inline: -12px; padding: 4px 12px; flex-basis: calc(100% + 24px);
  border-top: 1px solid var(--vw-hairline); box-sizing: border-box;
}
.vw-insert-list { display: flex; gap: 2px; min-width: 0; overflow-x: auto; scrollbar-width: thin; border-left: 1px solid var(--vw-hairline); padding-left: 6px; }
.vw-root .vw-library-dock :is(.vw-insert-list button,.vw-all-components,.vw-insert-fold) {
  flex: none; display: inline-flex; align-items: center; gap: 5px; min-height: 28px; padding: 3px 8px; font-size: 12px;
}
.vw-root .vw-library-dock .vw-all-components { color: var(--vw-blue); font-weight: 600; }
.vw-library-dock .vw-insert-fold { margin-left: auto; }
.vw-library-dock :is(.vw-insert-list,.vw-all-components,.vw-insert-fold) svg {
  width: 17px; height: 17px; stroke: currentColor; stroke-width: 1.55; stroke-linejoin: round; stroke-linecap: round; fill: none;
}
.vw-library-content {
  position: absolute; top: 100%; left: 8px; z-index: 9; width: min(420px, calc(100% - 16px));
  height: clamp(230px, 62vh, 560px); min-height: 0; overflow: hidden;
  border: 1px solid var(--vw-border); background: var(--vw-surface); border-radius: 9px;
  box-shadow: var(--dsw-shadow-lv2, 0 8px 26px #0003);
}
.vw-root .vw-workspace-controls .vw-seg-item[aria-pressed="true"] { color: var(--vw-blue); background: var(--vw-tile); font-weight: 600; }
@container (max-width: 1020px) { .vw-insert-list span { display: none; } }
.vw-workspace { display: flex; flex-direction: column; }
.vw-workspace-controls {
  display: flex; gap: 1px 4px; align-items: center; flex-wrap: wrap;
  flex: none; padding: 0 5px; border-bottom: 1px solid var(--vw-hairline);
}
.vw-workspace-controls > .vw-toolbar { padding: 2px; background: transparent; }
.vw-action-menu-panel .vw-selection-actions { border-top: 1px solid var(--vw-hairline); }
.vw-workspace-controls .vw-selection-actions > span { color: var(--vw-muted); }
.vw-workspace-controls > [role="status"], .vw-workspace-controls > [role="alert"] { order: 3; font-size: 11px; padding: 0 5px; }
.vw-workspace-tools, .vw-page-strip {
  display: flex; align-items: center; min-width: 0; flex-wrap: wrap; gap: 4px;
}
.vw-workspace-tools { margin-left: auto; }
.vw-page-strip {
  flex-basis: 100%; flex-wrap: nowrap; overflow: auto; gap: 3px; padding: 3px 5px 0;
  background: var(--vw-tile); border-top: 1px solid var(--vw-hairline);
}
.vw-root .vw-page-strip > button { flex: none; border-radius: 6px 6px 0 0; border-bottom: 0; }
.vw-root [aria-pressed="true"], .vw-workspace-header [aria-current="page"], .vw-workspace-header [aria-expanded="true"] {
  color: var(--vw-blue); border-color: var(--vw-hairline); background: var(--vw-tile);
}
.vw-root .vw-page-strip > [aria-pressed="true"] { background: var(--vw-canvas); }
.vw-root :is(.vw-workspace-header, .vw-workspace-controls, .vw-dock-heading, .vw-library-switch) :is(.vw-btn, .vw-select, .vw-seg-item) {
  min-height: 22px; padding-block: 2px; padding-inline: 6px; border-radius: 5px; font-size: 11px; line-height: 16px;
}
.vw-root :is(.vw-workspace-header, .vw-workspace-controls, .vw-dock-heading) .vw-btn-ghost:not([aria-pressed="true"]):not([aria-current="page"]) {
  border-color: transparent;
}
.vw-workspace-identity { display: grid; min-width: 0; gap: 2px; }
.vw-workspace-identity h1 { margin: 0; padding-inline: 4px; color: var(--vw-muted); font-size: 12px; font-weight: 500; line-height: 16px; }
.vw-root .vw-document-tools input {
  width: clamp(120px, 22cqw, 286px); min-width: 0; padding: 0 4px;
  font-size: 18px; font-weight: 500; line-height: 24px; text-overflow: ellipsis;
}
.vw-action-menu { position: relative; }
.vw-action-menu > summary { list-style: none; cursor: pointer; }
.vw-action-menu > summary::-webkit-details-marker { display: none; }
.vw-action-menu-panel {
  position: absolute; z-index: 4; inset: calc(100% + 4px) auto auto 0; display: grid; gap: 5px;
  width: min(245px, 70cqw); padding: 7px; border: 1px solid var(--vw-border); border-radius: 8px;
  background: var(--vw-surface); box-shadow: var(--dsw-shadow-lv2, 0 8px 24px #0004);
}
.vw-workspace-stage {
  position: relative; display: grid; flex: 1; min-height: 0; min-width: 0;
  overflow: clip;
  grid-template: minmax(0, 1fr) / minmax(0, 1fr);
}
.vw-workspace-canvas {
  position: relative; grid-area: 1 / 1; min-width: 0; min-height: 0; overflow: auto;
  background: var(--vw-workarea);
}
.vw-workspace-stage[data-dock="right"] { grid-template-columns: minmax(0, 1fr) 8px var(--vw-dock-extent); }
.vw-workspace-stage[data-dock="bottom"] { grid-template-rows: minmax(0, 1fr) 8px var(--vw-dock-extent); }
.vw-workspace-dock {
  min-width: 0; min-height: 0; overflow: hidden; display: flex; flex-direction: column;
  background: var(--vw-surface);
}
.vw-workspace-dock[hidden] { display: none; }
.vw-workspace-stage[data-dock="right"] .vw-workspace-dock { grid-area: 1 / 3; }
.vw-workspace-stage[data-dock="bottom"] .vw-workspace-dock { grid-area: 3 / 1; }
.vw-workspace-stage[data-dock="overlay"] .vw-workspace-dock {
  position: absolute; inset: 0; z-index: 2; border-top: 1px solid var(--vw-border);
}
.vw-dock-separator {
  position: relative; display: grid; place-items: center; cursor: col-resize; touch-action: none;
}
.vw-dock-separator[aria-orientation="horizontal"] { cursor: row-resize; }
.vw-dock-separator::after { content: ''; width: 1px; height: 100%; background: var(--vw-border); }
.vw-dock-separator[aria-orientation="horizontal"]::after { height: 1px; width: 100%; }
.vw-dock-separator:hover::after, .vw-dock-separator:focus-visible::after { background: var(--vw-blue); }
.vw-dock-heading {
  box-sizing: border-box; display: flex; gap: 4px; align-items: center; padding: 1px 7px;
  min-height: 24px; flex: none; border-bottom: 1px solid var(--vw-hairline); background: var(--vw-tile);
  color: var(--vw-muted); font-size: 11px;
}
.vw-dock-heading[draggable="true"] { cursor: grab; }
.vw-dock-position { margin-left: auto; }
.vw-dock-content { flex: 1; min-height: 0; min-width: 0; overflow: auto; }
.vw-workspace-view[data-left="chat"] { grid-template-columns: var(--vw-chat-width) minmax(0, 1fr); }
.vw-chat-overlay { min-height: 0; height: 100%; min-width: 0; background: var(--vw-surface); }
.vw-chat-overlay:not([hidden]) { display: flex; flex-direction: column; }
.vw-chat-overlay[hidden] { display: none; }
.vw-chat-mount { flex: 1; min-height: 0; min-width: 0; overflow: hidden; }
.vw-root .vw-workspace-controls { padding: 8px 12px 0; gap: 4px 8px; background: var(--vw-surface); }
.vw-workspace-controls .vw-document-tools { order: -1; align-items: center; gap: 8px; max-width: 100%; }
.vw-workspace-controls .vw-revision-tools { min-width: 0; gap: 8px; }
.vw-source-revision { color: var(--vw-muted); font-size: 12px; white-space: nowrap; }
.vw-root .vw-document-tools input.vw-project-name { background: transparent; border-color: transparent; color: var(--vw-ink); }
.vw-root .vw-document-tools input.vw-project-name:is(:hover,:focus) { border-color: var(--vw-border); }
.vw-root .vw-workspace-controls .vw-page-strip {
  margin-inline: -12px; padding: 4px 12px; flex-basis: calc(100% + 24px);
  background: var(--vw-surface); scrollbar-width: thin;
}
.vw-root .vw-workspace-controls .vw-page-strip button { border-radius: 5px; min-height: 27px; }
.vw-root .vw-page-strip > [aria-pressed="true"] { background: var(--vw-tile); }
.vw-root .vw-workspace-tools > .vw-btn, .vw-root .vw-document-tools > .vw-btn { padding: 4px 10px; font-size: 12px; min-height: 29px; }
.vw-workspace-stage .vw-dock-heading { min-height: 34px; padding-inline: 12px; font-size: 12px; }
@container (max-width: 820px) {
  .vw-workspace-view[data-left="chat"] { grid-template-columns: 0 minmax(0,1fr); }
  .vw-workspace-view[data-left="chat"] > .vw-chat-rail { position: relative; z-index: 6; }
  .vw-chat-overlay:not([hidden]) {
    position: absolute; inset: 0 auto 0 0; width: min(365px, calc(100cqw - 40px));
    box-shadow: 6px 0 20px #0002; border-inline-end: 1px solid var(--vw-border);
  }
  .vw-left-switch { padding-inline: 4px; margin-right: 0; }
  .vw-root .vw-left-switch button.vw-btn { padding-inline: 6px; gap: 4px; }
  .vw-workspace-header { gap: 2px; padding-right: 4px; }
  .vw-source-revision { display: none; }
  .vw-root .vw-document-tools input { font-size: 16px; }
}
@container (max-width: 460px) {
  .vw-workspace-controls .vw-document-tools { flex-wrap: wrap; }
  .vw-workspace-identity { flex-basis: 100%; }
  .vw-root .vw-document-tools input.vw-project-name { width: 100%; }
  .vw-workspace-controls .vw-workspace-tools { margin-inline-start: 0; }
}
.vw-project-conversation {
  display: flex; flex-direction: column; height: 100%; min-height: 0; min-width: 0; overflow: hidden;
  background: var(--dsw-alias-bg-base, var(--vw-surface));
  color: var(--dsw-alias-label-primary, var(--vw-ink));
}
.vw-chat-start { padding: 10px 12px; color: var(--vw-muted); }
.vw-chat-start p { margin: 0 0 9px; }
.vw-chat-start [role="alert"], .vw-alert { color: #ffab95; margin-top: 6px; }
.vw-icon-btn { min-width: 27px; padding-inline: 4px; }
.vw-dock-drop {
  position: absolute; z-index: 5; display: grid; place-items: center; border-radius: 8px;
  border: 1px dashed #6ea6ff; color: var(--vw-ink); background: #285ba0ee; font-weight: 650;
}
.vw-dock-drop[data-position="right"] { right: 6px; top: 6px; bottom: 60px; width: min(110px, 25%); }
.vw-dock-drop[data-position="bottom"] { right: 6px; bottom: 6px; left: 6px; height: 48px; }
.vw-blank-canvas {
  position: absolute; inset: 0; display: grid; place-content: center; justify-items: center;
  gap: 9px; padding: 12px; box-sizing: border-box; pointer-events: none;
}
.vw-blank-canvas button { pointer-events: auto; }
.vw-blank-canvas .vw-workspace-tools { margin-left: 0; }
.vw-floating-library {
  box-sizing: border-box; height: 100%; display: flex; flex-direction: column;
  background: var(--vw-surface); overflow: hidden;
}
.vw-library-body { overflow: auto; min-height: 0; padding: 5px; overscroll-behavior: contain; }
.vw-library-body .vw-toolbar { padding: 4px; }
.vw-library-switch {
  display: flex; gap: 3px; padding: 3px 5px 0; flex: none; border-bottom: 1px solid var(--vw-hairline);
}
.vw-library-templates { display: grid; gap: 4px; }
.vw-library-template {
  display: flex; align-items: center; justify-content: space-between; gap: 8px;
  border-radius: 5px; border: 1px solid var(--vw-border); padding: 5px 7px;
}
.vw-library-template p { margin: 2px 0 0; color: var(--vw-muted); font-size: 11px; }
.vw-library-template button { flex: none; }
.vw-generation-strip {
  display: flex; gap: 6px; flex-wrap: wrap; align-items: center; flex-basis: 100%;
  order: 4; padding: 2px 5px; border-top: 1px solid var(--vw-hairline);
}
.vw-generation-strip strong { color: var(--vw-blue); font-size: 11px; }
.vw-undo-strip { flex-basis: auto; border: none; }
.vw-dataset { padding: 6px 8px; }
.vw-dataset-tools { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
.vw-dataset-import { position: relative; display: inline-flex; align-items: center; }
.vw-dataset-import:focus-within { outline: 2px solid var(--vw-blue); }
.vw-dataset-import input { position: absolute; inset: 0; width: 100%; opacity: 0; cursor: pointer; }
.vw-dataset-count { margin: 0; font-size: 11px; color: var(--vw-muted); }
.vw-dataset-grid { overflow: auto; border: 1px solid var(--vw-border); border-radius: 6px; }
.vw-dataset-grid table { border-collapse: collapse; text-align: left; font: inherit; width: 100%; font-size: 12px; }
.vw-dataset-grid th, .vw-dataset-grid td { padding: 5px 7px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 235px; }
.vw-dataset-grid th, .vw-dataset-grid tr:nth-child(even) { background: var(--vw-tile); }
@container (max-width: 365px) { .vw-workspace-tools { margin-left: 0; } }
.vw-nav {
  display: flex; flex-direction: column; gap: 4px; flex: 0 0 152px;
  padding: 14px 10px; border-right: 1px solid var(--vw-border);
}
.vw-nav-title {
  display: flex; align-items: center; gap: 6px;
  padding: 4px 10px 12px; font-size: 14px; font-weight: 650; color: var(--vw-ink);
}
.vw-nav-item {
  display: flex; align-items: center; gap: 7px;
  text-align: left; border: 1px solid transparent; background: transparent;
  color: var(--vw-muted); font: inherit; font-size: 13px;
  border-radius: 8px; padding: 8px 10px; cursor: pointer;
  transition: background-color .15s, border-color .15s, color .15s, box-shadow .15s, transform .15s;
}
.vw-nav-item:hover {
  background: color-mix(in srgb, var(--vw-tone) 14%, var(--vw-surface));
  border-color: color-mix(in srgb, var(--vw-tone) 35%, var(--vw-border));
  color: var(--vw-ink);
}
.vw-nav-item:active { transform: translateY(1px); }
.vw-nav-item.vw-on {
  background: color-mix(in srgb, var(--vw-tone) 18%, var(--vw-canvas));
  border-color: color-mix(in srgb, var(--vw-tone) 40%, var(--vw-border));
  color: var(--vw-tone-ink); font-weight: 600;
  box-shadow: inset 3px 0 0 var(--vw-tone);
}

.vw-main { padding: var(--vw-gap); }
.vw-col { display: flex; flex-direction: column; gap: var(--vw-gap); min-width: 0; }
.vw-row { display: flex; gap: var(--vw-gap); flex-wrap: wrap; min-width: 0; }
.vw-toolbar {
  display: flex; align-items: center; flex-wrap: wrap; gap: var(--vw-gap);
  padding: 6px 8px; border-radius: 8px;
  background: color-mix(in srgb, var(--vw-tone) 10%, var(--vw-tile));
}
.vw-grow { flex: 1 1 220px; min-width: 180px; }
.vw-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: var(--vw-gap); }
.vw-catalog-grid { grid-template-columns: repeat(auto-fill, minmax(min(100%, 235px), 1fr)); }
.vw-catalog-grid .vw-card { grid-template-rows: auto 1fr; }
.vw-catalog-grid .vw-actions { margin-top: auto; }
@container (max-width: 660px) {
  .vw-main { min-height: 0; }
  .vw-nav { flex: 0 0 112px; padding: 8px 4px; }
  .vw-nav-title, .vw-nav-item { padding-inline: 4px; font-size: 12px; }
}

.vw-card {
  display: grid; align-content: start; gap: 7px; min-width: 0;
  padding: 7px 8px; border: 1px solid var(--vw-border); border-radius: 10px;
  background: var(--vw-surface);
  transition: border-color .2s, box-shadow .2s, transform .2s;
}
.vw-card:hover {
  border-color: color-mix(in srgb, var(--vw-tone) 55%, var(--vw-border));
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.35);
  transform: translateY(-1px);
}
.vw-card-title {
  display: flex; align-items: center; flex-wrap: wrap; gap: 6px;
  font-size: 14px; font-weight: 650; color: var(--vw-ink); min-width: 0;
}
.vw-card-flush { padding: 0; gap: 0; overflow: hidden; }
.vw-card-body { display: flex; flex-direction: column; gap: 7px; flex: 1; min-width: 0; }
.vw-band {
  display: flex; align-items: center; flex-wrap: wrap; gap: 6px;
  padding: 6px 8px; border-radius: 8px;
  background: color-mix(in srgb, var(--vw-tone) 10%, var(--vw-tile));
  transition: background-color .15s;
}
.vw-preview {
  position: relative; overflow: hidden; min-height: 120px;
  border: 1px solid var(--vw-border); border-radius: 8px; background: var(--vw-canvas);
}
.vw-h1 { margin: 0; font-size: 15px; font-weight: 650; color: var(--vw-ink); }
.vw-section-title { font-size: 12px; font-weight: 600; color: var(--vw-ink); }
.vw-name { font-size: 14px; font-weight: 650; color: var(--vw-ink); }
.vw-desc { color: var(--vw-muted); font-size: 11px; line-height: 1.5; }
.vw-lede { color: var(--vw-muted); font-size: 12px; line-height: 1.6; }
.vw-clamp { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.vw-meta { display: flex; align-items: baseline; gap: 8px; font-size: 11px; color: var(--vw-slate); min-width: 0; }
.vw-mono { font-family: Consolas, "Courier New", monospace; overflow-wrap: anywhere; }
.vw-faint { color: var(--vw-slate); font-size: 11px; }
.vw-dim { color: var(--vw-muted); }
.vw-empty {
  padding: 30px 12px; color: var(--vw-muted); font-size: 12px; text-align: center;
  border: 1px dashed var(--vw-border); border-radius: 10px;
}

.vw-badge {
  display: inline-flex; align-items: center; gap: 4px; flex: none;
  padding: 1px 6px; border: 1px solid var(--vw-border); border-radius: 5px;
  background: var(--vw-tile); color: var(--vw-muted); font-size: 11px; line-height: 1.5;
  transition: border-color .15s, color .15s;
}
.vw-badge.vw-tone-green, .vw-badge.vw-tone-blue, .vw-badge.vw-tone-amber,
.vw-badge.vw-tone-teal, .vw-badge.vw-tone-purple, .vw-badge.vw-tone-slate,
.vw-badge.vw-tone-pink, .vw-badge.vw-tone-orange, .vw-badge.vw-tone-trend {
  color: var(--vw-tone-ink);
  border-color: color-mix(in srgb, var(--vw-tone) 40%, var(--vw-border));
}
.vw-tag {
  display: inline-flex; align-items: center; gap: 4px;
  padding: 1px 6px; border: 1px solid var(--vw-border); border-radius: 5px;
  color: var(--vw-tone-ink); font-size: 11px;
  transition: border-color .15s, background-color .15s, color .15s;
}
.vw-tag:hover {
  border-color: color-mix(in srgb, var(--vw-tone) 55%, var(--vw-border));
  background: color-mix(in srgb, var(--vw-tone) 12%, var(--vw-tile));
}
.vw-chips { display: flex; flex-wrap: wrap; gap: 6px; }

.vw-stats {
  display: grid; grid-template-columns: repeat(auto-fit, minmax(min(125px, 100%), 1fr));
  gap: var(--vw-gap);
}
.vw-stat {
  display: grid; align-content: center; gap: 1px; min-height: 54px;
  padding: 6px 9px; border: 1px solid transparent; border-radius: 7px;
  background: var(--vw-tile);
  transition: border-color .15s, background-color .15s, transform .15s;
}
.vw-stat strong { font-size: 18px; line-height: 1.15; color: var(--vw-tone-ink); }
.vw-stat span { color: var(--vw-muted); font-size: 11px; }
.vw-stat:hover {
  border-color: color-mix(in srgb, var(--vw-tone) 45%, var(--vw-border));
  background: color-mix(in srgb, var(--vw-tone) 8%, var(--vw-tile));
  transform: translateY(-1px);
}

.vw-btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 5px;
  border: 1px solid var(--vw-border); background: var(--vw-tile); color: var(--vw-ink);
  border-radius: 7px; padding: 6px 12px; font: inherit; font-size: 12px; cursor: pointer;
  transition: background-color .15s, border-color .15s, color .15s, box-shadow .15s, transform .15s;
}
.vw-btn:hover {
  border-color: color-mix(in srgb, var(--vw-tone) 60%, var(--vw-border));
  background: color-mix(in srgb, var(--vw-tone) 16%, var(--vw-tile));
  color: var(--vw-tone-ink);
}
.vw-btn:active { transform: translateY(1px) scale(0.98); }
.vw-btn-primary { background: var(--vw-blue); border-color: var(--vw-blue); color: #fff; }
.vw-btn-primary:hover {
  background: color-mix(in srgb, var(--vw-blue) 82%, #fff);
  border-color: color-mix(in srgb, var(--vw-blue) 82%, #fff);
  color: #fff;
  box-shadow: 0 3px 10px color-mix(in srgb, var(--vw-blue) 40%, transparent);
  transform: translateY(-1px);
}
.vw-btn-primary:active { transform: translateY(1px) scale(0.98); }
.vw-btn-ghost { background: transparent; }
.vw-btn-sm { padding: 3px 10px; font-size: 11px; border-radius: 6px; }
.vw-btn-danger:hover {
  border-color: color-mix(in srgb, var(--vw-orange) 60%, var(--vw-border));
  background: color-mix(in srgb, var(--vw-orange) 14%, var(--vw-tile));
  color: #ff8c42;
}
.vw-actions { display: flex; gap: 6px; margin-top: auto; }
.vw-actions .vw-btn { flex: 1; }

.vw-input, .vw-select, .vw-textarea {
  background: var(--vw-canvas); color: var(--vw-ink);
  border: 1px solid var(--vw-border); border-radius: 6px;
  padding: 5px 8px; font: inherit; font-size: 12px; outline: none; min-width: 0;
  transition: border-color .15s, box-shadow .15s, background-color .15s;
}
.vw-input:hover, .vw-select:hover, .vw-textarea:hover {
  border-color: color-mix(in srgb, var(--vw-blue) 45%, var(--vw-border));
}
.vw-input:focus, .vw-select:focus, .vw-textarea:focus {
  border-color: var(--vw-blue);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--vw-blue) 30%, transparent);
}
.vw-input::placeholder { color: var(--vw-slate); }
.vw-input { width: 100%; }
.vw-select { padding: 4px 8px; }
.vw-textarea { min-height: 60px; resize: vertical; }
.vw-input-color { width: 42px; padding: 2px; flex: none; }
.vw-check { width: 16px; height: 16px; accent-color: var(--vw-blue); cursor: pointer; }

.vw-seg {
  display: flex; gap: 2px; padding: 2px;
  border: 1px solid var(--vw-border); border-radius: 8px; background: var(--vw-surface);
}
.vw-seg-item {
  border: 1px solid transparent; background: transparent; color: var(--vw-muted);
  border-radius: 6px; padding: 5px 12px; font: inherit; font-size: 12px; cursor: pointer;
  transition: background-color .15s, border-color .15s, color .15s, transform .15s;
}
.vw-seg-item:hover {
  background: color-mix(in srgb, var(--vw-tone) 14%, var(--vw-tile));
  color: var(--vw-ink);
}
.vw-seg-item:active { transform: translateY(1px); }
.vw-seg-item.vw-on {
  background: color-mix(in srgb, var(--vw-tone) 26%, var(--vw-tile));
  border-color: color-mix(in srgb, var(--vw-tone) 45%, var(--vw-border));
  color: var(--vw-tone-ink); font-weight: 600;
}

.vw-tabs { display: flex; border-bottom: 1px solid var(--vw-border); background: var(--vw-tile); }
.vw-tab {
  flex: 1; border: none; border-bottom: 2px solid transparent;
  background: transparent; color: var(--vw-muted); font: inherit; font-size: 12px;
  padding: 10px 4px; cursor: pointer;
  transition: background-color .15s, border-color .15s, color .15s;
}
.vw-tab:hover {
  background: color-mix(in srgb, var(--vw-tone) 14%, var(--vw-tile));
  color: var(--vw-ink);
}
.vw-tab.vw-on {
  background: color-mix(in srgb, var(--vw-tone) 22%, var(--vw-tile));
  border-bottom-color: var(--vw-tone);
  color: var(--vw-tone-ink); font-weight: 600;
}
.vw-panel { padding: 7px 8px; }
.vw-component-tabs {
  display: flex; flex-wrap: wrap; padding: 2px;
  border-bottom: 1px solid var(--vw-border);
}
.vw-component-tabs .vw-tab { flex: 0 0 auto; border-radius: 6px 6px 0 0; padding: 6px 8px; white-space: nowrap; }
.vw-component-tabs .vw-tab[aria-selected="true"] {
  color: var(--vw-tone-ink); background: color-mix(in srgb, var(--vw-tone) 15%, var(--vw-tile));
  border-bottom-color: var(--vw-tone); font-weight: 600;
}
.vw-palette-list { display: grid; align-content: start; gap: 4px; max-height: 360px; overflow: auto; padding: 2px; }
.vw-editor-side { width: min(100%, 226px); flex: none; }
.vw-editor-canvas { flex: 1 1 400px; min-width: min(100%, 340px); }
.vw-editor-properties { width: min(100%, 268px); flex: none; }
.vw-editor-surface { background: var(--vw-surface); border: 1px solid var(--vw-border); border-radius: 10px; }
.vw-editor-actions { display: flex; align-items: center; flex-wrap: wrap; gap: 4px; }
.vw-btn:disabled { opacity: .5; cursor: default; }
.vw-switch-dialog {
  background: var(--vw-surface); color: var(--vw-ink); border: 1px solid var(--vw-border);
  border-radius: 12px; max-width: min(420px, 92vw); padding: 16px; font: inherit;
}
.vw-switch-dialog::backdrop { background: rgb(0 0 0 / .55); }

.vw-fold {
  border: 1px solid var(--vw-border); border-radius: 8px;
  overflow: hidden; background: var(--vw-surface);
  transition: border-color .2s;
}
.vw-fold:hover { border-color: color-mix(in srgb, var(--vw-tone) 45%, var(--vw-border)); }
.vw-fold-title {
  display: block; position: relative; cursor: pointer; list-style: none;
  padding: 5px 8px;
  background: color-mix(in srgb, var(--vw-tone) 10%, var(--vw-tile));
  transition: background-color .15s;
}
.vw-fold-title::-webkit-details-marker { display: none; }
.vw-fold-title:hover { background: color-mix(in srgb, var(--vw-tone) 18%, var(--vw-tile)); }
.vw-fold-title::after {
  content: ''; position: absolute; inset-inline-end: 8px; top: 0.45em;
  width: 6px; height: 6px; border-right: 1px solid; border-bottom: 1px solid;
  color: var(--vw-muted); transform: rotate(45deg);
  transition: transform .15s;
}
.vw-fold[open] > .vw-fold-title::after { transform: translateY(3px) rotate(225deg); }
.vw-fold-head {
  display: flex; align-items: center; gap: 6px;
  padding-inline-end: 20px; font-size: 14px; font-weight: 650; color: var(--vw-ink);
}
.vw-fold-body { display: grid; gap: var(--vw-gap); padding: 7px 8px; }

.vw-form { display: flex; flex-direction: column; gap: 7px; }
.vw-field { display: flex; flex-direction: column; gap: 4px; }
.vw-field > span { color: var(--vw-ink); font-size: 11px; }
.vw-sub {
  display: grid; gap: 7px; padding: 7px 8px;
  border: 1px solid var(--vw-border); border-left: 3px solid var(--vw-tone);
  border-radius: 8px;
  background: color-mix(in srgb, var(--vw-tone) 6%, var(--vw-tile));
}
.vw-map-row { display: flex; align-items: center; gap: 8px; }
.vw-map-label { width: 92px; flex: none; color: var(--vw-ink); font-size: 11px; }
.vw-transform { display: flex; align-items: center; gap: 6px; }
.vw-code-chip {
  flex: 1; min-width: 0; padding: 3px 8px;
  border: 1px solid var(--vw-border); border-radius: 6px;
  background: var(--vw-canvas); color: var(--vw-slate);
  font-family: Consolas, "Courier New", monospace; font-size: 10.5px;
  overflow-wrap: anywhere;
}
.vw-code {
  display: block; max-height: 180px; overflow: auto; padding: 8px 10px;
  border: 1px solid var(--vw-border); border-radius: 8px;
  background: var(--vw-canvas); color: var(--vw-slate);
  font-family: Consolas, "Courier New", monospace; font-size: 11px;
  white-space: pre-wrap; overflow-wrap: anywhere;
}
.vw-events { display: grid; gap: 7px; }
.vw-event {
  display: grid; gap: 3px; padding: 6px 8px;
  border: 1px solid var(--vw-border); border-left: 3px solid var(--vw-tone);
  border-radius: 8px; background: var(--vw-tile);
  transition: background-color .15s, border-color .15s, transform .15s;
}
.vw-event:hover {
  background: color-mix(in srgb, var(--vw-tone) 12%, var(--vw-tile));
  border-color: color-mix(in srgb, var(--vw-tone) 45%, var(--vw-border));
  transform: translateX(2px);
}

.vw-icon {
  width: 12px; height: 12px; display: inline-block; flex: none;
  border: 1px solid currentColor; border-radius: 3px; color: var(--vw-tone-ink);
}
.vw-icon-donut { border-radius: 50%; border-width: 2px; border-right-color: transparent; }
.vw-icon-timing {
  border-radius: 50%;
  background: linear-gradient(currentColor, currentColor) center 2px/1px 4px no-repeat,
    linear-gradient(currentColor, currentColor) 5px center/3px 1px no-repeat;
}
.vw-icon-capacity, .vw-icon-stacked, .vw-icon-progress {
  background: linear-gradient(to right, currentColor 3px, transparent 3px) 2px 3px/7px 4px no-repeat;
}
.vw-icon-table, .vw-icon-list, .vw-icon-facts {
  background: repeating-linear-gradient(currentColor 0 1px, transparent 1px 3px) center/6px 7px no-repeat;
}
.vw-icon-bar, .vw-icon-timeline, .vw-icon-metric {
  background: linear-gradient(currentColor, currentColor) 2px 6px/1px 3px no-repeat,
    linear-gradient(currentColor, currentColor) 4px 4px/1px 5px no-repeat,
    linear-gradient(currentColor, currentColor) 6px 2px/1px 7px no-repeat;
}
.vw-icon-chart {
  background: linear-gradient(currentColor, currentColor) 2px 6px/1px 4px no-repeat,
    linear-gradient(currentColor, currentColor) 5px 4px/1px 6px no-repeat,
    linear-gradient(currentColor, currentColor) 8px 2px/1px 8px no-repeat;
}
.vw-icon-radar { border-radius: 50%; background: radial-gradient(circle, currentColor 0 1px, transparent 1px 3px, currentColor 3px 4px, transparent 4px); }
.vw-icon-tags { border-radius: 4px; background: radial-gradient(circle at 3px center, currentColor 0 1px, transparent 1px); }
.vw-icon-status { border-radius: 50%; background: radial-gradient(circle, currentColor 0 2px, transparent 2px); }
.vw-icon-heat {
  background: linear-gradient(currentColor, currentColor) center/1px 100% no-repeat,
    repeating-linear-gradient(currentColor 0 1px, transparent 1px 4px);
}
.vw-icon-line {
  border: 0; border-bottom: 1px solid; border-left: 1px solid;
  background: linear-gradient(150deg, transparent 48%, currentColor 48% 56%, transparent 56%) center/8px 8px no-repeat;
}
.vw-icon-network {
  border-color: transparent;
  background: radial-gradient(circle, currentColor 0 2px, transparent 2px) center top/5px 5px no-repeat,
    radial-gradient(circle, currentColor 0 2px, transparent 2px) left bottom/5px 5px no-repeat,
    radial-gradient(circle, currentColor 0 2px, transparent 2px) right bottom/5px 5px no-repeat,
    linear-gradient(60deg, transparent 46%, currentColor 46% 54%, transparent 54%) center/8px 8px no-repeat,
    linear-gradient(-60deg, transparent 46%, currentColor 46% 54%, transparent 54%) center/8px 8px no-repeat;
}

/* Overflow guards: single-line ellipsis and multi-line safe wrapping. */
.vw-ellip { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.vw-break { overflow-wrap: anywhere; word-break: break-word; }
.vw-card-title .vw-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.vw-badge, .vw-tag { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
`
