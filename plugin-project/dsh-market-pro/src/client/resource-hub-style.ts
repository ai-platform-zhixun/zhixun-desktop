/** Layout for the Desktop market and library in the shared application theme. */
export const resourceHubStyle = `
.dsh_market_configuration {
  max-width: 100%;
  overflow-wrap: anywhere;
}
.dsh_market_configuration p {
  margin: 0 0 12px;
}
.dsh_market_configuration ul {
  margin: 0;
  padding: 0;
  list-style: none;
}
.dsh_market_configuration li {
  display: grid;
  gap: 4px;
  padding: 10px 0;
  border-top: 1px solid var(--dsw-alias-border-l2);
  font-weight: 500;
}
.dsh_market_configuration li span:last-child {
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  font-weight: 400;
}
.dsh_market_resourceMain {
  padding: 18px clamp(16px, 3vw, 44px) 14px;
}
.dsh_market_section[data-resource-hub] {
  max-width: 1240px;
  gap: 0;
}
[data-resource-hub] .dsh_market_tabToolbar {
  min-height: 54px;
  align-items: center;
  gap: 14px;
  margin-bottom: 18px;
  border-bottom: 1px solid var(--dsw-alias-border-l2);
}
[data-resource-hub] .dsh_market_tabs {
  gap: 26px;
  border: 0;
  margin: 0;
}
[data-resource-hub] .dsh_market_tab {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 54px;
  padding: 0 2px;
  font-size: 15px;
  font-weight: 500;
}
[data-resource-hub] .dsh_market_tab[data-active='true'] {
  color: var(--dsw-alias-label-primary);
}
[data-resource-hub] .dsh_market_tab[data-active='true']::after {
  height: 3px;
  inset-inline: 1px;
  border-radius: 3px 3px 0 0;
}
[data-resource-hub] .dsh_market_tabToolbarActions {
  gap: 8px;
  padding-bottom: 0;
  flex-wrap: wrap;
}
[data-resource-hub] .dsh_market_tabToolbarActions [aria-pressed='true'] {
  background: var(--dsw-alias-bg-module-platform);
  color: var(--dsw-alias-state-business-primary);
}
[data-resource-hub] .dsh_market_controls { gap: 16px; }
[data-resource-hub] .dsh_market_filterBar { gap: 12px; }
[data-resource-hub] .dsh_market_filterActions { min-width: 0; }
[data-resource-hub] .dsh_market_categoryRail {
  display: flex;
  gap: 6px;
  align-items: center;
  overflow-x: auto;
  padding: 3px 3px 9px;
  scrollbar-width: thin;
}
[data-resource-hub] .dsh_market_categoryRail button {
  flex: none;
  border: 0;
  border-radius: var(--dsw-radius-md);
  padding: 7px 12px;
  cursor: pointer;
  font: inherit;
  font-size: 13px;
  font-weight: 500;
  color: var(--dsw-alias-label-secondary);
  background: transparent;
}
[data-resource-hub] .dsh_market_categoryRail button[aria-pressed='true'] {
  background: var(--dsw-alias-bg-module-platform);
  color: var(--dsw-alias-label-primary);
}
[data-resource-hub] .dsh_market_categoryRail button:focus-visible {
  outline: 2px solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
  outline-offset: 1px;
}
[data-resource-hub] .dsh_market_catalogCard {
  position: relative;
  box-sizing: border-box;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  grid-auto-rows: min-content;
  align-content: center;
  gap: 4px 12px;
  min-height: 104px;
  padding: 14px 16px 14px 75px;
  border-color: var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-lg);
  background: var(--dsw-alias-bg-layer-2);
}
[data-resource-hub] .dsh_market_cards:has(> .dsh_market_catalogCard) { gap: 10px 16px; }
[data-resource-hub] .dsh_market_catalogCard > .dsh_market_head { grid-area: 1 / 1; gap: 6px; }
[data-resource-hub] .dsh_market_catalogCard > .dsh_market_head > .dsh_market_logo {
  position: absolute;
  inset-inline-start: 15px;
  top: 50%;
  transform: translateY(-50%);
  width: 46px;
  height: 46px;
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-alias-bg-module-platform);
}
[data-resource-hub] .dsh_market_logo[data-resource-kind] {
  color: var(--dsw-alias-state-business-primary);
}
[data-resource-hub] .dsh_market_catalogCard .dsh_market_name {
  font-size: 14px;
  font-weight: 500;
  -webkit-line-clamp: 1;
}
[data-resource-hub] .dsh_market_catalogCard .dsh_market_packageName { font-size: 12px; }
[data-resource-hub] .dsh_market_catalogCard > .dsh_market_desc { grid-area: 2 / 1; min-width: 0; }
[data-resource-hub] .dsh_market_catalogCard > .dsh_market_meta { grid-area: 3 / 1; min-width: 0; margin: 0; }
[data-resource-hub] .dsh_market_catalogCard > .dsh_market_foot {
  grid-area: 1 / 2 / span 3;
  flex-direction: column;
  align-items: flex-end;
  justify-content: center;
  align-self: stretch;
  margin-top: 0;
  padding: 0;
}
[data-resource-hub] .dsh_market_personalSkills { padding: 0 2px 12px; }
@media (hover: hover) {
  [data-resource-hub] .dsh_market_catalogCard:hover {
    border-color: var(--dsw-alias-border-l1);
    background: var(--dsw-alias-settings-card-fill, var(--dsw-alias-bg-layer-3));
  }
  [data-resource-hub] .dsh_market_categoryRail button:hover { background: var(--dsw-alias-interactive-bg-hover); }
}
@container (max-width: 800px) {
  [data-resource-hub] .dsh_market_cards:has(> .dsh_market_catalogCard) { grid-template-columns: minmax(0, 1fr); }
}
@container (max-width: 475px) {
  [data-resource-hub] .dsh_market_tabToolbar { flex-wrap: wrap; gap: 4px; padding-bottom: 6px; }
  [data-resource-hub] .dsh_market_tabToolbarActions { margin-inline-start: 0; }
  [data-resource-hub] .dsh_market_catalogCard { grid-template-columns: minmax(0, 1fr); }
  [data-resource-hub] .dsh_market_catalogCard > .dsh_market_head > .dsh_market_logo { top: 15px; transform: none; }
  [data-resource-hub] .dsh_market_catalogCard > .dsh_market_foot { grid-area: 4 / 1; flex-direction: row; justify-content: flex-start; }
}
`
