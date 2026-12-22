# Unified resource page implementation plan

**Goal** — The existing Windows sidebar opens a single 插件 · 技能 page for workplace resources.

**Architecture** — Compose the existing managed Market Pro client and Desktop Skill library behind the existing left navigation. The market Host owns signed plugin actions and approved MCP connections. The Skills plugin owns personal data, editing and conversation entry. The local Server publishes explicit approved resources using the current employee authorization model.

**Design** — Use two primary tabs, a secondary Connections control and the existing deployed theme. Present search, filters, icon rows and actions with a consistent rhythm. Draw from the supplied screenshot's navigation and information density and use the existing DCE artwork and primitives.

- [x] Combine the visible entries and retain the legacy Skills route and settings. Verify layout-slot registration and teardown in the Skills plugin test, and both tabs and Connections in the Windows installer.
- [x] Use the unified layout and approved artwork across resource types. Inspect wide light, wide dark and narrow dark Windows renders.
- [x] Connect explicit native Skill and keyless MCP publication to the employee catalog with department checks and verified artifacts. Exercise publication in the original console and installation or connection from the Windows employee session.
- [x] Verify plugin approval and withdrawal, Skill installation into the existing library and MCP test/connect/disconnect. Use cached dependencies and the installer selected by the current desktop shortcut.
