# Zhixun market local preview design

English | [中文](design.zh.md)

This page records the initial offline preview design. The preview used the DSH Market Pro layout, styles, and detail dialogs with local data in DCE SUPER HARNESS. The initial project lived in `plugin-project/zx-market/`.

- `zhixunMarket/browse` returns catalog display fields and local availability. `zhixunMarket/listSkills` reads discovered skills from the current Host registry. The client displays descriptions, status, and versions. The Host retains file paths and hashes.
- The versioned `dist/resources/manifest.json` records stable IDs, versions, sources, relative artifact paths, sizes, and SHA-256 for the three resource types. The build collects five plugins and 18 skills from the current preinstallation manifest. The initial resource set has no enterprise-approved MCP template.
- The local preview uses the current enterprise configuration and local client shell. The Windows installer uses the existing bundle patch and archive mechanism. See the [enterprise implementation plan](../implementation-plan.md) for market preinstallation, installation recovery, and enterprise endpoint policy.
