# Zhixun desktop Home and plugin navigation

English | [中文](desktop-home.zh.md)

[Customizations](README.md) · [Verification](verification.md)

## Requirements review

This change covers the employee interface on RC2. Employees can ask a question, revisit a chat or enter a business plugin. The previous Home could start in the last visual workspace. The sidebar offered a combined plugin and skills entry, schedules and a separate drawer. The requested behavior preserves the original greeting and data, lists ordinary chats together and collapses the sidebar on entry to a workbench.

| Priority | Scenario | Observable result | Protection and recovery |
| --- | --- | --- | --- |
| P0 | Home, new chat, no usable workspace | Keep the Zhixun mark and “让我们一起拥抱智能时代” above the composer. Use a 44px mark and 26px title at regular widths. Scale down on narrow screens and use the still image for reduced motion. Keep sending and attachments. Hide the persistent workspace row, five prompts and examples. | Keep a path to select a workspace if creation fails. Never reuse a dedicated document or visual directory. |
| P0 | Existing ordinary chats, document and visual history | Show one chat list with search, sorting, archive and revisit. Open a document search result in its editor. | Preserve data, grouping and sort preferences. Exclude workbench sessions by ownership and identifier. Keep ordinary chats with similar names. |
| P0 | Full preview and standalone installations | Below New chat, show Skills, Document workbench, HR workbench and Visual workbench in that order. Open each in one click. Hide absent or disposed panels. Collapse the sidebar on entry to each workbench and restore it on return. | Omit the marketplace, schedules, other workbenches and the drawer. Missing skills cannot redirect to the marketplace. |
| P1 | Preferences, themes and window sizes | Check names, icons and selection in both themes with the sidebar expanded and collapsed. Preserve the Home and last ordinary chat startup choices. | Preserve user files, sessions and plugin configuration. |

Only the branded desktop changes. Generic Harness, standalone Web, internal services, workbench internals and permissions keep their existing behavior. Hiding a schedule entry leaves the scheduler running. Employee installation manifests remain unchanged. Check one click per entry, zero duplicates and zero workbench sessions in ordinary history. No employee time savings have been measured.

## Design review

Use native sidebar rows and registered main panel identifiers for ordering, labels, selection, collapse and disposal. Direct entry removes the dependency on drawer sorting and pinning while retaining document revisit. Business plugins own their sessions and results. Skill execution, identity, scheduling and plugin permissions stay with their current owners.

## Implementation plan

1. Test out-of-order registration, missing plugins, disposal and old menu entries. Open Skills and the three actual panels.
2. Check ownership filtering during startup and ordinary history display. Preserve manual order, saved sessions and document search.
3. Verify Home input, recovery, viewport sizes and themes in standalone and integrated installations, then the Windows preview. Rolling back the desktop display and selection rules requires no data migration.
