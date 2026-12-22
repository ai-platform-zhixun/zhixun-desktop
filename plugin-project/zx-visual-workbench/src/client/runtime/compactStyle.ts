import { FONT_STACK } from '../registry/toolkit'

export const compactClass = (mode: 'light' | 'dark'): string =>
  mode === 'light' ? 'zx-compact zx-compact-light' : 'zx-compact'

export const COMPACT_CSS = `
.zx-compact{color-scheme:dark;color:var(--zx-ink,#f4f4f5);font:13px/1.4 ${FONT_STACK};font-variant-numeric:tabular-nums;--zx-gap:7px;--zx-inset:7px 8px;--zx-row-stripe:#29292b;--zx-tip:#19191a;--zx-border-hover:#5c5c62}
.zx-compact.zx-compact-light{color-scheme:light;--zx-gap:9px;--zx-inset:8px 9px;--zx-canvas:#f3f4f7;--zx-surface:#fff;--zx-tile:#f4f5f8;--zx-border:#d5dbe5;--zx-track:#e4e8f0;--zx-ink:#242731;--zx-muted:#4b5567;--zx-green:#087a36;--zx-blue:#175aca;--zx-amber:#a35300;--zx-teal:#087b73;--zx-purple:#7140c4;--zx-slate:#536478;--zx-pink:#ad1e68;--zx-orange:#ad4300;--zx-trend:#152347;--zx-row-stripe:#f8f9fb;--zx-tip:#fff;--zx-border-hover:#a9b5ca}
.zx-compact :focus-visible{outline:2px solid var(--zx-blue,#2879ef);outline-offset:-2px}
.zx-compact .zx-panel{height:100%;min-width:0;display:flex;flex-direction:column;box-sizing:border-box;overflow:hidden;border:1px solid var(--zx-border,#414144);border-radius:10px;background:var(--zx-surface,#232324)}
.zx-compact .zx-panel:hover{border-color:var(--zx-border-hover)}
.zx-compact .zx-panel[data-selected=true]{border-color:var(--zx-blue,#2879ef);box-shadow:0 0 0 2px color-mix(in srgb,var(--zx-blue,#2879ef) 20%,transparent)}
.zx-compact .zx-panel-heading{display:flex;align-items:center;gap:6px;padding:var(--zx-inset);min-width:0;flex:none;font-size:13px;font-weight:500}
.zx-compact-light .zx-panel-heading{border-bottom:1px solid var(--zx-border)}
.zx-compact .zx-panel-title{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.zx-compact .zx-compact-control{border:1px solid var(--zx-border,#414144);border-radius:5px;background:var(--zx-tile,#2b2b2d);color:var(--zx-muted,#cecfd3);padding:2px 6px;font:inherit;font-size:11px;cursor:pointer}
.zx-compact .zx-compact-control:hover{border-color:var(--zx-border-hover)}
.zx-compact .zx-panel-body{flex:1;min-height:0;min-width:0;padding:var(--zx-inset);padding-top:0;display:flex;flex-direction:column}
.zx-compact-light .zx-panel-body{padding-top:6px}
.zx-compact .zx-panel-grid{display:grid;gap:var(--zx-gap);grid-template-columns:repeat(12,minmax(0,1fr));grid-auto-rows:28px}
.zx-compact .zx-panel-grid[data-layout=rows]{grid-template-columns:minmax(0,1fr)}
.zx-compact .zx-panel-slot{min-width:0;grid-column:span var(--zx-columns);grid-row:span var(--zx-rows)}
.zx-compact .zx-panel-grid[data-layout=rows] > .zx-panel-slot{grid-column:1/-1}
@container zx-workbench (max-width:580px){.zx-compact .zx-panel-slot{grid-column:1/-1}}
.zx-compact .zx-donut-row:focus-visible{outline-offset:-2px}
.zx-compact .zx-donut-mark{transition:opacity .15s ease}
@media (prefers-reduced-motion:reduce){.zx-compact *, .zx-compact *::before, .zx-compact *::after{transition-duration:0s!important;animation-duration:0s!important}}
`
