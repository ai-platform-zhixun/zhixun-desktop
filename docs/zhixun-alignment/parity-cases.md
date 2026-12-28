# Desktop and Web scenarios

2026-12-28 · A01 A02 A04 A05 P01 · [Desktop Home and plugin navigation](desktop-home.md). Desktop retains the greeting and composer, lists ordinary chats in one list and collapses the sidebar on entry to each workbench. Standalone Web and Linux are unchanged. Production verification is pending.

English | [中文](parity-cases.zh.md)

[Index](README.md) · [Features by ID](product-capabilities.md) · [Evidence and limits](verification.md)

Compare the user outcomes below while allowing host differences. IDs refer to the ledger. Some tests remain pending. Record Windows desktop, local Windows browser simulation and browser access to a Linux backend separately.

| Scenario | Desktop | Web | Checks and permitted differences |
| --- | --- | --- | --- |
| Sign-in and switching | A01, A09, S01 | W01 | Sign in, switch and sign out with two isolated test identities. Clear old permissions, files and subscriptions. Use employee keys on desktop and local login or IAM on Web |
| Account preferences | A10, A11 | W06 | Save, cancel, disconnect, create conflicts and sign in again. Identify account, device and tab scope. Web memory alone cannot establish desktop synchronization |
| Models, skills and memory | C02, C03, P04, P05 | W02, W06 | Enable, disable, switch and revoke. Inspect the next actual call. Desktop P05 is retired. Check for no entry or injection. Verify Web identity separately |
| Input and answers | A03, A04, B03 | W02, W03 | Check initial prompts, drafts, paste, attachments, stop, timeout, follow-up and retry. Keep input and avoid duplicate output. Check desktop Office and Web charts separately |
| History and branching | A03, A05, A06 | W04 | Branch from an answer, reopen and find the parent. Verify focus, references, attachments and duplicate names. Each host stores its own history. Live sync is unspecified |
| Files and Office | A07, A08, B01, P07 to P10 | W05 | Check text, tables, pagination and recovery with one synthetic document. Test desktop editing and Save As separately from authorized Web preview and download |
| Workbench access | P01, P02, D03 | W07, W08 | Enable one workbench, open, switch, exit and revoke. Assembly can differ. Record entry visibility and task completion separately |
| Market and updates | D02, P06, S02, S03 | W07 | Check allowed versions, disabling and recovery. Windows installers and Web static distribution have separate channels |
| Specialist workbenches | P11 to P14 | Pending individually | Check standalone startup, data isolation, saving, recovery and upgrade. Check actual Web plugin availability separately from the container |
| Host restrictions | C01, C04, D01, D04 | W09 | Inspect disabled entries, managed services and network use. Check Windows file permissions separately from browser origin, authorization and compatibility |

## Shared paths

The two lists share 18 DSH paths. Of these, 16 also changed between upstream versions and two have identical upstream content. Compare the custom changes before drawing conclusions. The Web product patch covers 116 paths and 423 hunks. The site and SDK have separate implementations.

| Intersection | Count | Behavior to compare first |
| --- | ---: | --- |
| Branding, entry, layout and startup | 4 | Launch, open menus and reload |
| Chat and input | 6 | Run state, input, empty home, slots and message layout |
| Settings | 3 | Registration, visibility and styles |
| Sidebar and workspace | 3 | Entry order, conversation rows and panel state |
| Excel and PDF | 2 | Sheet parsing, PDF display and errors |

A requirement can span different files. The [desktop branch action](../../packages/client/ui-chat/src/client/apply.ts#L309) calls the conversation service directly. Upstream DSH at the Web baseline routes through the workspace. Check Java business records and history in the site as well. Path overlap alone cannot establish parity.

## Service ownership

- S01 through S05 cover managed settings, employee keys, market, publishing and monitoring. Governance protocols live in `zhixun-server/packages/protocol/src`. Verify the deployed version independently of desktop copies.
- The [Java service contract](https://github.com/ai-platform-zhixun/ai-web/blob/c9d271c4ca7b4921489c765f951e9dcf726fefc5/zhixun/docs/handoffs/2026-11-26-zhixun-web-baseline.md) describes Web login, conversations, messages, approvals and file access. The full Java implementation is absent here. Production tests require the real backend. Governance and mocks cannot establish production behavior.
- Keep U01 and U06 runtime work separate from committed desktop Office. Gateway, instance, permission, write and recovery checks remain pending where evidence is missing.

## Shared Office development records

**P07, P09, U01**  K167 checks both engines with one synthetic workbook. Expect 15 initially and 27 when input changes from 5 to 9. Check leading zeros, errors and source integrity. Printing is out of scope by request.
