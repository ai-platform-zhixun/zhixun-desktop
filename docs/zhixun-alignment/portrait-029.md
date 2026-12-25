# Desktop type sizes and HR profiles 0.1.29

English | [中文](portrait-029.zh.md)

## Scope and acceptance

A02, F171, P15, K197 and F303. The reference is the supplied 3440 × 1368 Codex window. Use 13 px by default for messages and drafts. Keep explicit choices. Navigation, workspace, menus and standard controls primarily use 12 to 13 px. Leave code, terminals, documents and system scaling alone. Adjust HR headings, metrics, tables and spacing by role. Check complete rows, large-window limits, themes and return navigation.

Retain the prefetch and loading indicator. Directory reads start only after the user opens the workbench. Show the existing Zhixun icon and generation status during a wait. Loading does not invoke a model. This build superseded 0.1.28 during development. Read permissions remain unchanged.

## Development record

Desktop RC2 8458e5867, plugin 2804436. F171 changes the default in theme-settings.ts to 13 and keeps user values from 10 through 22. The shared label and heading sizes in base.css and gradient-shadow-text.css accompany sidebar, workspace, home, input, conversation, menu and preference controls. Keep settings data and verify defaults, keyboard increments and settings when migrating.

HR changes cover home, assistant, cards, nine dimensions, directory, hours and traditional boards. Directory row height drops from 48 to 40 px. Names use 12 px and metrics 19 px. H090 model requests and H091 queries retain the 027 adapter. Overview and first directory page load concurrently. The workbench shares pending reads and releases memory on exit. Following a successful directory read, the local development environment stays available for up to five minutes without polling personnel data.

Node 24.22.2 passed 68 checks in the five ui-theme suites for host config, boot theme, theme, settings store and application. Standalone Electron at 1366 × 768 in both themes showed 12 full rows instead of 9. All six boards fit horizontally. All 14 overview panels fit at widths 1280 and 1440. At 1920 the heading measured 30 px. Delay injection confirmed the loading indicator and reopening took 74 ms with a warm cache. Cold startup can still take time. See plugin docs/typography-029.md. The parallel Web branch feat/office-history-web failed the release-0.0.1 checkout check. No production verification or release.

Windows 0.3.0-rc.2 combined development preview with compact typography and HR 0.1.29 (plugin 2804436). Checked eight preloads, retired components, Word home and Zhixun branding. Verified default font sizes, directory, rotations, department, employee return and reopening in the packaged desktop. One local directory test took 418 ms on entry and 70 ms on reopening. Retained the previous preview and user directory. SHA256 818d198dd081b45d98e202f2ec384eefcf7dd7be23514097d28157126bc87975
