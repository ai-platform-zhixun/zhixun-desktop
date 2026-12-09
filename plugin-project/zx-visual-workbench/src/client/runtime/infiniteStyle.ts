export const INFINITE_CSS = `
.zx-infinite-viewport{position:relative;flex:1;min-width:0;min-height:0;overflow:hidden;isolation:isolate;background:var(--vw-workarea,var(--zx-canvas,#19191a));cursor:grab}
.zx-infinite-viewport[data-panning=true],.zx-infinite-viewport[data-panning=true] *{cursor:grabbing!important;user-select:none}
.zx-infinite-viewport[data-pan-ready=true],.zx-infinite-viewport[data-pan-ready=true] *{cursor:grab!important}
.zx-infinite-background{position:absolute;inset:0;touch-action:none;background-image:radial-gradient(circle at center,color-mix(in srgb,var(--zx-border,#414144) 64%,transparent) 1px,transparent 1.2px)}
.zx-static-canvas{position:relative;overflow:hidden;min-width:0}
.zx-infinite-scene{position:absolute;top:0;left:0;width:0;height:0;transform-origin:0 0;pointer-events:none}
.zx-infinite-card{position:absolute;pointer-events:auto}
.zx-infinite-card[data-moving=true]{z-index:1}
.zx-infinite-marquee{position:absolute;pointer-events:none;z-index:2;border:1px solid var(--zx-accent,#2879ef);background:color-mix(in srgb,var(--zx-accent,#2879ef) 14%,transparent)}
.zx-infinite-card [data-canvas-handle]{cursor:grab;user-select:none;touch-action:none}
.zx-infinite-card[data-moving=true] [data-canvas-handle]{cursor:grabbing}
.zx-infinite-resize{position:absolute;z-index:2;padding:0;border:0;background:transparent;touch-action:none}
.zx-infinite-resize[data-canvas-resize=n],.zx-infinite-resize[data-canvas-resize=s]{inset-inline:8px;height:6px;cursor:ns-resize}
.zx-infinite-resize[data-canvas-resize=e],.zx-infinite-resize[data-canvas-resize=w]{inset-block:8px;width:6px;cursor:ew-resize}
.zx-infinite-resize[data-canvas-resize=n]{top:0}.zx-infinite-resize[data-canvas-resize=s]{bottom:0}
.zx-infinite-resize[data-canvas-resize=e]{right:0}.zx-infinite-resize[data-canvas-resize=w]{left:0}
.zx-infinite-resize[data-canvas-resize=nw],.zx-infinite-resize[data-canvas-resize=ne],.zx-infinite-resize[data-canvas-resize=sw],.zx-infinite-resize[data-canvas-resize=se]{width:12px;height:12px}
.zx-infinite-resize[data-canvas-resize=nw]{left:0;top:0;cursor:nwse-resize}.zx-infinite-resize[data-canvas-resize=se]{right:0;bottom:0;cursor:nwse-resize}
.zx-infinite-resize[data-canvas-resize=ne]{right:0;top:0;cursor:nesw-resize}.zx-infinite-resize[data-canvas-resize=sw]{left:0;bottom:0;cursor:nesw-resize}
.zx-infinite-card:hover .zx-infinite-resize[data-canvas-resize=se],.zx-infinite-resize:focus-visible{border-inline-end:2px solid var(--zx-accent,#2879ef);border-block-end:2px solid var(--zx-accent,#2879ef)}
.zx-infinite-grip{display:flex;min-width:0;align-items:center;gap:6px;flex:1;padding:0;border:0;background:transparent;color:inherit;font:inherit;text-align:start;cursor:inherit}
.zx-infinite-controls{position:absolute;z-index:2;inset:auto 8px 8px auto;display:flex;align-items:center;gap:2px;padding:3px;border:1px solid var(--zx-border,#414144);border-radius:7px;background:var(--zx-surface,#232324);box-shadow:0 2px 8px #0002;cursor:default}
.zx-infinite-controls>button{min-width:28px;min-height:27px;padding:1px 4px;border:0;border-radius:4px;background:transparent;color:var(--zx-ink,#f4f4f5);font:inherit;font-size:16px;line-height:1;cursor:pointer}
.zx-infinite-controls>button:hover{background:var(--zx-tile,#2b2b2d)}
.zx-infinite-percent{min-width:35px;padding-inline:3px;color:var(--zx-muted,#cecfd3);font-size:11px;text-align:center}
`
