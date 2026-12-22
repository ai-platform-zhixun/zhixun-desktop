export const COMPONENT_LIBRARY_CSS = `
.vw-library {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
}
.vw-library .vw-component-tabs {
  flex-wrap: nowrap;
  overflow: auto;
  gap: 2px;
  padding: 2px 3px 0;
  border-bottom: 1px solid var(--vw-hairline);
}
.vw-library .vw-component-tabs .vw-tab {
  flex: 1 0 auto;
  min-height: 23px;
  border-radius: 5px 5px 0 0;
}
.vw-library-search { padding: 2px 3px; }
.vw-library-search input { width: 100%; box-sizing: border-box; min-height: 26px; padding-block: 2px; }
.vw-library-groups { display: grid; gap: 7px; }
.vw-library-group { min-width: 0; }
.vw-library-group h3 {
  margin: 0 0 4px;
  padding-inline: 7px;
  color: var(--vw-muted);
  font-size: 11px;
  font-weight: 600;
  line-height: 16px;
}
.vw-library-group ul { display: grid; gap: 2px; list-style: none; padding: 0; margin: 0; }
.vw-library-row {
  display: grid;
  grid-template-columns: 51px minmax(0, 1fr) auto;
  align-items: center;
  min-height: 50px;
  gap: 5px;
  padding: 2px 7px 2px 2px;
  border: 1px solid transparent;
  border-bottom-color: color-mix(in srgb, var(--vw-border) 55%, transparent);
}
.vw-library-row:focus-within,
.vw-library-row:hover {
  border-color: var(--vw-hairline);
  border-radius: 5px;
  background: var(--vw-tile);
}
.vw-library-open {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  min-width: 0;
  min-height: 37px;
  padding: 3px 4px;
  border: 0;
  border-radius: 6px;
  background: none;
  color: var(--vw-ink);
  cursor: pointer;
  text-align: start;
  font: inherit;
}
.vw-library-copy { display: grid; min-width: 0; gap: 2px; }
.vw-library-copy > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.vw-library-name { font-size: 12px; font-weight: 600; line-height: 16px; }
.vw-library-purpose { color: var(--vw-muted); font-size: 11px; line-height: 15px; }
.vw-library-source { color: var(--vw-trend); font-size: 10px; line-height: 14px; }
.vw-library-row .vw-library-add {
  width: 23px; height: 23px; padding: 0; flex: none; min-height: 0; font-size: 14px; border-radius: 5px;
  color: var(--vw-muted); background: var(--vw-tile); border-color: var(--vw-hairline);
}
.vw-library-row .vw-library-add:hover { color: var(--vw-blue); border-color: var(--vw-blue); }
.vw-library-preview {
  width: 51px; height: 36px; overflow: hidden; border: 1px solid var(--vw-hairline);
  border-radius: 6px; background: #19191a; pointer-events: none;
}
.vw-library-preview-content {
  width: 200px; height: 136px; overflow: hidden; transform: scale(.25); transform-origin: top left;
}
`
