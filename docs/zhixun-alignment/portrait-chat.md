# P15 · Scoped portrait conversation

P15 · K197 K199 K200 H089 H091 · 144b5d1 · [Workforce preview](portrait-insight.md) · Green rows state the observed distribution. Yellow rows identify an unstaffed role, shortages, surpluses or a grade or age issue. Each row opens its own evidence. Headcount cannot establish review assignments. Standalone use with authorized aggregates only. No new workbench, permission or lifecycle dependency.

P15 · F305 K197 K199 K200 H089 H091 · [Organization structure and staffing](portrait-insight.md) · 1.0.53 · 57249d6

src/ProfileDialogue.tsx reuses the existing profile conversation. The first action opens chat on the left with suggestions, free text, stop, new thread, collapse and resume. A new profile clears answers. The demo answers locally from loaded information. Models, permissions and dependencies are unchanged.

P15 · K199 K200 H089 · 1.0.41. Chat in `ProfileRibbon.tsx` controls the current conversation. Insights returns to the reading page. `Organization.tsx` targets the active chat panel. Report mode hides chat and restores it on exit. Traditional dashboards do not add chat. More exposes applicable notes, refresh, regeneration and topics. Permissions, cancellation, clearing, recovery and resource cleanup stay unchanged. `profile-height` checks focus, collapse, report restoration and suggested questions.

P15 · K199 H090 H092 · 1.0.40 · 92859db. The new layout reuses existing conversations, scope, identity and presentation permissions. `HR_LAYOUT=profile-height` checks chat entry on both profiles, stop, clear, follow-up, collapsing, presentation restoration and short dark windows. The checks use demo answers without a production model.

P15 · K199 K200 · 1.0.38. InsightPage.tsx places chat and presentation actions in the subject toolbar. Presentation mode has its own exit button and restores the prior chat state. The profile-height check exercises focus, collapse, stop, follow-up and exit. H090 and H092 retain the same model, identity and session isolation.

English | [中文](portrait-chat.zh.md)

1.0.36 · 33ba119. src/review360.ts answers questions by trait or criterion. src/reading-basis.ts, Competencies and the employee header use the same review, retaining supervisor text and summarizing peer and direct report feedback.

1.0.35 · 5f4ab73. In chat mode playDemo in src/demo-playback.ts holds the generating state for about one second, then reveals local answers in short groups, pausing after punctuation. Larger groups keep long replies within the time limit. Target elapsed time is 1450 ms plus 17 ms per character, clamped to 1650–4500 ms. Stop or leaving the view cancels remaining output. This applies to organization and employee insights, overviews and dimensions without new APIs, data or plugin dependencies.

1.0.34 · 0182f1a. useInsightChat in src/InsightPage.tsx starts closed. The left Zhixun button and suggested questions open the same insight conversation. Closing and reopening preserves it for the current profile. Keep profiles isolated and use the existing dimension conversation on dimension pages. No new host interface or companion plugin is required.

1.0.32 · d3019a5. Use the active organization and period in answers and reports. Distinguish a single month from three consecutive months and join events from current new hires. Keep the existing local data scope.

1.0.31 · bd26f4b. src/InsightPage.tsx and src/LeaderBrief.tsx share scopeQuestions. Prefer supported questions about work, handovers, performance and workload. Collapse on send and allow manual expansion.

1.0.30 · b7e13a2 · src/scope-insights.ts uses the same work record for follow-ups about results and the next check. K199 still collapses suggestions at each submission.

## K199 K200 · 1.0.29 · 89321c0 · Suggested questions

Organization and employee chats share src/ChatQuestions.tsx. Empty and cleared chats display prompts. Drafts leave visibility intact. Sending or generating collapses them. Users can reveal them while waiting, with submission disabled. Completion and interruption never force expansion. Reset the choice on the next turn. Reopening a populated panel shows a collapsed list. In-page prompts are unchanged.

src/InsightPage.tsx uses job and history identifiers, src/Organization.tsx uses TurnInfo.id, and src/Workbench.tsx and src/HoursControls.tsx cover older views. Carry these entries and src/chat.css together. No additional persistence, network requests or peer dependencies. Keep existing stop, retry, panel defaults and H088 through H092 permissions and disposal.

Run scripts/question-toggle-check.mjs via scripts/profile-height-check.mjs. The 1.0.28 archive kept eight buttons visible during generation. Check empty, send, completion, manual reveal, next send, stop, reopen and clear.

K199 K200 · 1.0.28 · 46f476b. Chat starts closed. Staffing questions use on-duty counts. Destination answers use city and purpose totals. Feedback answers use a supervisor quote and summarized group opinions. Keep conversation scope, progress and cancellation.

K197 K199 · 1.0.27 · fe39746. The employee identity card follows the available canvas as chat toggles. The default closed state, drafts and H088 through H092 stay unchanged. HR_LAYOUT=profile-height checks both states.

## K199, K197, K200 · 1.0.26 · a70371f · 2026-12-27

This replaces the wide-screen default from 1.0.11. src/InsightPage.tsx starts closed and resizing cannot force it open. Explicit actions and prompts open chat. Reporting temporarily hides it. Assistants in src/Organization.tsx and src/Workbench.tsx start closed too. A new subject resets visibility. Reopening chat on the same subject resumes the conversation. Keep progress, stop, retry, host factories, local fallback and model permissions.

Use scripts/conversation-demo.mjs for native input and scope isolation. Use scripts/check-ribbon.mjs for draft retention. Earlier defaults below are historical.

## K199 · K200 · 1.0.25 · 540b185 · 2026-12-27

Rotation questions use the current organization or employee in the local preview. src/InsightPage.tsx and src/PortraitConversation.tsx show immediate progress and progressive answers. Stopped replies support retry. Changing subject or closing clears pending display tasks. Fixture replies need no external model. The session factory, permissions and local input fallback remain unchanged. scripts/rotation-check.mjs checks cancellation, retry, answers and report dates. See [insights](portrait-insight.md).

## 1.0.11 · K200 · be52dbf

Wide organization and employee insight pages open the native conversation on the left. Users may collapse or reopen it, start a new conversation or ask from the footer. Narrow windows start collapsed. Presentation temporarily hides chat. InsightPage.tsx and LeaderBrief.tsx share PortraitConversation and the workbench mark. H092 is unchanged. Questions stay with the selected profile and switching profiles releases the conversation. No additional permissions, persistence or model calls. See [Insights](portrait-insight.md).

## Previous composer · 1.0.2-portraits.5 · a95926b

Windows RC2 passed checks for right-aligned Send in insights, label removal in organization and employee views, subject isolation, stop, branding, Word home and retired package exclusion. The first Word new-document check timed out waiting for the previous template to close. The same installer passed in a fresh profile. Replaced the default preview and preserved user data. Web and Linux remain untested. Unreleased. SHA256 `78a5484a7f2c3c3f6316da99c881d9276237332b26b9211eb34a5793adcc5880`.

The organization and employee overviews, dimension follow-ups, insights and empty model catalog omit mode labels. Subject names and dates remain. Send and stop stay on the right in native and fallback inputs.

An empty catalog returns null in src/ModelPicker.tsx. src/Organization.tsx and src/InsightPage.tsx show the basis without a prefix. src/insight-page.css gives the sole send control an automatic start margin. H089, H090, H092 and host factories are unchanged. F305 updates both archives and file hashes. Recheck empty catalogs, 403 and subject isolation after upgrades.

Windows RC2 plugin type checking and 182 tests passed. Standalone Electron exercised native components and simulated streaming. Removing the label initially left a 246 px gap to the right of Send. After correction conversation-demo.mjs verified a 0 to 24 px gap.

## Workbench demo scope · 1.0.1-portraits.5 · 4854d9a

2026-12-26 · Plugin main 7bf1033, packaged source 4854d9a. Windows RC2 passed a mid-reply switch from organization to employee, stop and clear, insights without generation requests, return to main chat, Word home in both themes and P05 package exclusion. Replaced the default preview, retained the old executable and preserved user data. Legacy catalog IDs and preview hashes differ. Web and Linux remain untested. SHA256 `6ee0cd3fb9d4eff51ec77467aa5ca523add50e9966249b441156f02c5013d69a`.

Windows RC2 integrated preview uses a local demo with separate history per subject. No model switch, inference or usage. Unreleased.

Open insights for an organization or employee and select a preset. In the organization overview ask “统计人员状态” to check headcount, attendance rate, incremental text and expandable local basis.  Stop prevents further text and a new conversation clears history. Dimension presets keep their existing subjects and answers. Switching subjects or unmounting cancels playback. Older hosts fall back to plain input.

Deploy RC2 ScopedDraft, ScopedTurn and token-meter before the plugin. H092 reuses DraftEditor, AssistantMarkdown, ProcessHeader and TurnProcessControl. File images, main history and general tools stay unavailable. Public apply ignores scopedChat. H089 returns two empty catalogs and H090 rejects generation with 403. Only the isolated registerProfile fixture injects a synthetic reader for live streams and usage. This supersedes the model access described in earlier versions below.

F296 keeps preview.cmd --menu and explicit data and interpreter settings. F305 pins basic and portrait archives and file hashes in scripts/zhixun-hr-preview.json. When development sources differ, point ZHIXUN_PLUGIN_ROOT at the verified plugin main input for packaging. Only the local preview changes. Employee installations, Web and Linux are outside this check.

Plugin type checking, 181 tests, standalone Electron playback, mock streaming, 48 native component tests and the launcher check passed. Run scripts/desktop-test.mjs with HR_LAYOUT=conversation-demo in the plugin directory and pass the desktop checkout, candidate EXE and SHA256.

## Native process controls and live checks on synthetic data

P15 · F315 K199 H089 H090 H092. Install RC2 ui-chat and token-meter before plugin source af88590 at 1.0.0. Default preview and installer unchanged. Keep the prior simulation as the offline regression baseline.

ScopedTurn.tsx shares AssistantMarkdown, TurnProcessControl, ProcessHeader, ReasoningRow, RunningStatus and TurnUsagePanel with main Chat. Host preferences govern folding. After completion, open duration, completed analysis and thinking. Stopping keeps visible text. In token-meter/src/turn-usage.ts, deriveScopedTokenUsage shares normalizeUsage and aggregateAttempts with Chat. Count the last sample of each attempt including validation retries. Hide missing or contradictory totals. Preserve the client export and turnId, historical, failed and attempts on the root factory during upgrades. Without the slots the plugin uses its own UI.

Host opt-in via scopedChat=true enables the scope=portrait catalog and NDJSON chat without audience in registerProfile in src/index.ts. Default catalog empty and generation 403. src/generation.ts checks the object and P1 simulation snapshot, computes shares locally, signals actual thinking activity and displays the public basis field. Raw reasoning, main history, files and tools stay outside this exchange. Keep up to 40 turns in memory per object. Reset clears them. Switching or unloading cancels requests. Allow three concurrent requests, a 155-second timeout and retry. Disable the setting and reload for offline operation. Dimensions, standalone insights, roster and semantic permissions are unchanged.

On Windows with Node 24, follow plugin docs/streaming-insights.md to run the Electron check using conversation-live.mjs. MiMo-V2.6-Flash answered the same question with 80% present and 20% traveling in both interfaces. Both exposed process details, usage and stop. Main Chat ran in an isolated existing preview. The portrait used an RC2 source fixture and synthetic data. A separate main Chat tool run exceeded 75 seconds. The scoped-turn, chat-view, turn-usage-panel, turn-usage and scoped suites passed 251 tests and the plugin passed 184. Offline checks covered switching objects, retry, dark and light themes and fallback. Integrated installation, Web and Linux remain unverified. Unreleased.

## Local file mode in 1.0.0

P15 · F315 K199 H092 · [Scoped portrait conversation](portrait-chat.md) · 1.0.0 source a0ea951 with RC2. Isolated Windows Electron verified native editing, simulated reasoning, streaming, usage, cancellation, retry, scope changes and standalone fallback. Models remain off. No package update.

Integrate desktop ui-conversation and ui-chat before zx-hr-profile. ScopedConversation.tsx accepts an optional draft for ScopedDraft.tsx, which uses DraftEditor with private Lexical undo history. register-node-renderers.ts registers the root conversation.chat.scoped-turn factory. ScopedTurn.tsx uses UserMessageBubble, ReasoningRow, MarkdownText, RunningStatus, MessageIconActions and TurnUsagePanel. Missing factories fall back to plugin input and messages. Suggestions and evidence remain scoped. No main session, file, tool or other workbench is required. A new conversation or object resets the editor. Unmount cancels the request. Dimensions and standalone insights remain local demos.

H089/H090 still return an empty catalog and reject generation in src/index.ts. Model identity reads only the selected option. Tests supply thinking, text, usage and terminal frames. Missing reasoning or usage produces no corresponding row. Raw reasoning blocks stay outside the display protocol. The older observations below are historical.

On Windows with Node 24 run `pnpm.cmd exec vitest run packages/client/ui-chat/tests/scoped-turn.client.spec.tsx packages/client/ui-conversation/tests/scoped.client.spec.tsx`. With input and reasoning regressions, 240 desktop tests passed. The plugin passed 176 tests. Follow plugin docs/streaming-insights.md for both Electron runs. Set HR_CHAT_FIXTURE to packages/client/ui-chat/tests/scoped-electron.mjs for desktop source components with a simulated factory dispatcher, then unset it for standalone fallback. The native path covered 1720 light and 1280 dark, disclosure, two text updates, usage, scrolling, cancellation, reset, retry and object isolation. Packaged desktop, Web and Linux remain unverified. Retain both factories and offline route tests on upgrade.

## Historical behavior in 0.1.40

Employee and organization profiles have one composer each with context-sensitive suggestions, the current subject and a local model choice. They share the main input card styling, embedded conversation layout and send and stop icons. Suggestions can ask questions or change charts. Model identity comes from the selected catalog entry. Regular answers display streamed text. Professional assessments require full validation before display.

Short exchanges align to the bottom. New turns enter above the composer. Enter sends and Shift+Enter inserts a line break. IME confirmation does not send. Scrolling up pauses automatic following. The down arrow returns to the latest message. Stopping preserves displayed fragments. A new chat clears the log and draft. Each mounted scope keeps up to 40 displayed turns. Follow-ups use the current profile and chart context. Changing subjects creates a separate conversation. Main history, generic tools and uploads stay outside the profile.

## Implementation and upgrades

Install shared zx-hr-profile 0.1.40 (958dba4) before RC2. F315 shares presentation through ScopedConversation.tsx, ComposerGlyph.tsx and InputBar.tsx in ui-conversation. H092 registers conversation.scoped at root through apply.ts and contract/slots.ts. K199 consumes it in client.tsx, PortraitConversation.tsx, Organization.tsx, portrait-chat.ts and chat.css. Only the transcript, editor, toolbar and send and stop callbacks cross the boundary. A missing factory selects the built-in composer. Unmount aborts requests and releases observers. H089 and H090 retain profile authorization and model selection. F304 and F305 pin ordinary and local demo packages in scripts/zhixun-hr-preview.json. Preserve the standalone fallback and model isolation during upgrades.

## Verification

Windows development. The plugin passed npm.cmd run typecheck and 160 tests via npm.cmd test. Run node scripts/portrait-electron.mjs with HR_LAYOUT set to conversation and HR_ELECTRON pointing to local Electron. The fixture verifies identity, repeated prompts, incremental delivery, interruption, scrolling, reset and suggestions. Desktop passed 198 tests with pnpm.cmd exec vitest run packages/client/ui-conversation/tests/scoped.client.spec.tsx packages/client/ui-conversation/tests/skeleton.client.spec.tsx packages/client/ui-conversation/tests/input-bar.client.spec.tsx. Header tests implement the current title slot fallback contract. Integrated acceptance is recorded separately. Linux and Web production remain unverified. Unreleased.

## Windows integrated acceptance

2026-12-25, RC2 baseline ca2637213 and eight plugins. All 23 packaged file digests for 0.1.40-portraits.5 matched. Installer SHA256 37cc27c5a58e9fe8914c4cacdc3b3fb5131bbda8b9737447254d7452db9b4f89. The separate preview offered launch, reset and cancel. Choosing 0 exited successfully. The existing default preview and data were preserved.

An isolated run of the packaged client confirmed a single shared composer card. The model question displayed the selected OpenCode Go DeepSeek V4.1 Flash without a generation request. An organization hours question used that model with four visible text updates, evidence and suggestions. Scroll pause, return to bottom, new chat, stopping the next request and separate employee history passed. The process exited. The hours response still gave overly prescriptive advice. Editorial quality is outside the interaction acceptance. Local evidence under AI_Project_Dev/outputs/hr-chat-1225 includes live.log, native-light.png and native-analysis.png.

## Main and Windows preview

2026-12-25. Shared plugin default branch feat/office-dual-host merged b7331e4. The profile subtree matches 958dba4. Desktop main and RC2 integrated c07abc682. The integrated candidate above was promoted unchanged after matching the main pins, all eight plugin versions and both client hashes. It replaced the earlier independent-only preview status. The parallel insights build was excluded.

The installed client passed 41 desktop tests without skips. Word, Excel and PPT home checks and the Zhixun mark passed. A second isolated run observed ten text updates with OpenCode Go DeepSeek V4.1 Flash. The actual desktop shortcut opened the normal menu, option 1 started RC2, and the running package matched all eight versions. The temporary directory was released after exit. Existing local data was retained. Evidence and the previous installer are under AI_Project_Dev/outputs/hr-chat-1225/main. No production release.
