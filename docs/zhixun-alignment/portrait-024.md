# HR profile 0.1.24 data canvases and chat

English | [中文](portrait-024.zh.md)

## Presentation and interaction

P15, K197, H090, H091 and F303. Windows 0.3.0-rc.2 baseline 7833d82a5 with shared plugin ca458bd installed first. Use Context Insights and the supplied nine-dimension and presentation documents as references. Keep the nine dimensions, standard board and standalone installation. Bundle ECharts 6.1.0, matching the visual workbench without depending on its installation. See src/GroupBoard.tsx, Visuals.tsx, Tile.tsx and layout.css.

- The landing page renders local examples immediately. The first row combines six indicators, age groups and assessment coverage. Two rings with aligned legends precede compact movement, retirement, rotation and travel panels. Layout follows canvas width. Employee education and job changes use timelines. Hours support workday bands, heatmaps and detail tables.
- Use Word-style chat with up to 40 turns for the current profile. Scrolling up pauses following. Starting a conversation clears prior turns. The model picker remains local to this workbench. Navigation and chart controls never initiate an AI turn. Explicit management questions use a leadership and HR perspective with evidence. Prefer complete topic names to partial keyword matches. See Organization.tsx, generation.ts and ModelPicker.tsx.
- Scope.tsx and display.ts prefetch the group and default branch in a panel, coalesce equivalent reads and load a department roster on entry. Recheck the 60-second lifetime on subsequent reads. Invalidate on refresh, method replay or unmount. Preserve H090 streaming, read-only access and snapshot isolation. Keep employee detail separate. Remove polling and automatic summaries. Cold starts, new scopes and custom queries may still take time. Host code and Web are unchanged. Keep 0.1.23 for rollback.

## Targeted verification

Type checks and nine relevant cases passed in separate runs. HR_LAYOUT in scripts/portrait-electron.mjs covered light and dark layouts, wide and narrow windows, circular charts and navigation without automatic conversation. Employee timelines were checked separately. Verified two turns, management advice and conversation reset with simulated records. No production data audit or exhaustive regression. Unreleased.

Windows 0.3.0-rc.2 combined development preview HR 0.1.24, plugin ca458bd. Verified desktop entry, boards in both themes, rings, matrix, navigation, workday bands and on-demand behavior. Preview and user data verified. Unreleased. SHA256 bbf2089dca56215c38bf1e1f0256ef2c51e6fde7f1c8b00bda8879287312da91
