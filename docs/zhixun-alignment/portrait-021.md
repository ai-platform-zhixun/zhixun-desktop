# Work-hour canvas and contextual toolbar

English | [中文](portrait-021.zh.md)

P15 · K197 · H090 · H091 · F303. Windows RC2 base 46c5361c2, shared plugin 25011e1, zx-hr-profile 0.1.21. Build the plugin first, then verify the combined preview. See `plugins/zx-hr-profile/docs/hour-exploration.md` in the plugin repository. No new dependencies or changes to the shell, Web, official preinstalls or server. Keep read-only adapter 017, three bundled guides and simulated snapshot P1-20261219.1.

- One row across nine dimensions keeps the assistant, summary and contextual actions on the left and canvas actions on the right. No model calls on traditional boards. Keep the organization tree and [employee overview](portrait-017.md).
- Organization and employee work views summarize daily data automatically with the selected model. Available groups include recorded days, weekdays, immediate subunits and department members. Individuals see only their own records. Validate model plans before local computations and model interpretation. Send intent terms, allowed categories and numbers only. Keep member details and question text local. One complete week cannot establish long-term load or performance.
- Preview before applying. Undo, reset or save the calculation method. Retain default facts when inputs are missing, inference fails or evidence is invalid. Seven remaining dimensions keep their cards. Version 0.1.20 supersedes the 0.1.18 candidate after a refresh could replace charts.

## Verification

Type checks, 49 tests and evidence checks for 14 organizational groups across four dimensions and 13 employee groups across five dimensions passed. Standalone Electron with MiMo-V2.6-Flash generated a summary and three largest daily changes. Table switching made no extra model calls. Saved methods replayed. The first weekday comparison rejected an invalid plan and invalid citations. On retest both heatmaps remained after 63.5 seconds with no new inference. Both themes and 1280 px passed. Controlled retries covered organizations and employees. Model results may require retry. Enterprise data and production remain unverified.

A follow-up rejected candidate 0.1.19 after its narrative contradicted a member ranking and its clock chart plotted deltas. Version 0.1.20 interprets aggregate counts and retries invalid dynamic interpretations once. The department retest showed seven members on each side of the median. After a rejected plan, the personal retest showed 11 daily clock values between 18:07 and 18:18 matching the narrative.

Rapid re-entry returned HTTP 429 in 0.1.20. Version 0.1.21 keeps the concurrency limit of three and retries throttled reads up to four times, cancelling on switch. Model calls are excluded. Both themes opened the group overview without manual retries after two controlled 429s. See src/read-snapshot.ts, tests/read-retry.test.mjs and HR_THROTTLE.

Windows 0.3.0-rc.2 combined development preview HR 0.1.21, plugin 25011e1. Passed eight package versions, retirement check, Word home, employee overview in both themes, model generation with citations, organization generation and topic application, work-hour recomputation, table switching and undo, and three launches. Verified preview and preserved user data. Unreleased. SHA256 cf4e83f06072840626cfc37fb80b7ad1545c5a5ac803785cb23ef6753647d94b

The integrated client used MiMo-V2.6-Flash. An invalid chart plan required regeneration. The top three bar values then matched recomputation from daily rows. Both themes passed 27 typed questions, 26 contextual actions, traditional boards and employee return. Two consecutive HTTP 429 responses during rapid re-entry recovered automatically in dark mode. First-attempt success rate remains unmeasured. Kept 0.1.17 for rollback.
