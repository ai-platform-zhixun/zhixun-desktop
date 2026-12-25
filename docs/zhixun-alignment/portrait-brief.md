# P15 · HR briefings by dimension

English | [中文](portrait-brief.zh.md)

Shared plugin 893c78f was the earlier briefing experiment. Commit 4e70e89 + aee1a0f uses local page copy on 0.1.38 with desktop baseline 00d0579eb. This step leaves skills unchanged. Upgrade the workbench as a whole with existing permissions, snapshots and services.

K197 uses src/Layered.tsx and src/dimension-brief.ts to show nine dimensions and both overviews by scope and audience. A sentence gives the conclusion and key facts follow. Follow-up is optional. src/ReadingBody.tsx maps the existing three fields to visible paragraphs. Drafts stay empty when no action is needed. Employee reports draw on work history and task roles for staffing or development. Organization reports distinguish overlap between rotation and retirement plans, training and projects, and total and daily hours. The offline scripts/demo-page.jsx reuses the same text and identifies the demo in its top bar. Commit aee1a0f keeps only the AI badge above each briefing before and after generation and audience changes.

H090 remains on demand. When a reply asks for routine data checks, the previous text stays visible. Local briefings stay outside model caches. H089 and H091 permissions and disposal remain unchanged. No F303 or switch changes. This replaces the initial summary and mandatory prompts. Audience switching needs no model or other workbench.

Windows, Node 24.22.2, isolated plugin 4e70e89 passed npm.cmd run typecheck and all 145 npm.cmd test cases. Following plugin docs/canvas-038.md, node scripts/build-demo.mjs and node scripts/check-demo.mjs verified matching copy before and after the example button across eleven pages, two modes and two audiences in Chrome, 44 combinations. Simulation data and text evidence remain local. Desktop preview unchanged. Full desktop and Linux production checks pending. Unreleased.

## Assessment and evidence

Plugin 54c9c43 revises K197 briefings to distinguish staffing, development and supporting facts. src/dimension-brief.ts combines skills and practice, compares consecutive reviews and complete months and separates total hours, daily time and distribution. scripts/demo-content.js removes duplicated demo cards. Page copy only. H090 and skills unchanged. Windows workspace typecheck and 150 tests passed. Chrome covered 44 combinations and organization switching. See plugin docs/dimension-brief.md. Unreleased.

## 0.1.39 · Bundled skills

Shared plugin 8c293a8, desktop baseline 3735607ac. K197 retains the local opening view and single AI badge. H090 invokes nine dimension skills and three overview or supporting skills on demand. src/skill-facts.ts, src/generation.ts and 27 cases under skills select scoped anonymous evidence by role. Invalid copy is retried once and prior text remains on failure. No-action paragraphs are hidden. Upgrade the whole package. H089, H091, F303 and model permissions remain unchanged.

Isolated Windows Node 24.22.2 checks passed typecheck, 157 tests, 44 skill combinations and 32 evidence checks. See plugin docs/reading-brief.md. DeepSeek V4.1 Flash through OpenCode Go and the plugin API returned 22 simulated role-specific readings plus four for another employee. Only the HR organization capability observation window changed at the end and was rerun with the delivery package. Semantic quality still needs human review. Full desktop and Linux browser checks pending. Unreleased.

## 0.1.39-portraits.5 · Windows combined preview

Plugin default branch feat/office-dual-host integrated 8c293a8 in 80ec4ff against desktop RC2 e2004aedb. P15 code and skills ship with the plugin. Desktop main includes the briefing rules at 81423a04f and the nine dimensions at 6441942ff. Sample portraits stay local. K197 and H090 retain existing entry points and permissions. F303, F304 and F305 add no switches or host changes. Keep preview.cmd --menu, existing data and the rollback package.

The preview plugin passed 44 routing checks and rejected damaged skills. The package API called DeepSeek V4.1 Flash through OpenCode Go with simulated data for achievements and organizational capability in both roles. Both achievement calls passed on the first attempt. Both capability calls passed after one retry each. These checks cover invocation and output structure. Wording still needs human review.

Windows RC2 passed 22 build regression checks. All eight plugin versions in the default preview match the manifest. Both HR bundles and all 21 skill and example files match the candidate. Ran the packaged application in its own folder with a test identity and isolated data. After the initial sign-in reload, verified the drawer, branding, Word without a chat field, Excel and PPT home pages. Both overviews and nine dimensions showed readings in both modes and both roles, 44 combinations. Verified the ribbon, draft retention, roster navigation and absence of retired plugins. After the previous window exited, the desktop shortcut launched preview.cmd --menu. Enter selected the ordinary start. We skipped the employee key and opened the organization overview. Windows UI Automation confirmed the reading area, four organization dimensions, both levels of detail and both roles. The running app.asar matched the build. No reset was requested. An isolated preview-pilot.ts run of the same installer passed all 44 combinations, six distinct department portraits and the hours comparison. Default executable SHA256 is 24388d026ae155a9ef8e717b4c46ebac846f0f2a56a5b3670dcb13e8c8f933df. No external model was invoked through the desktop UI. Linux browser acceptance and employee rollout are pending.
