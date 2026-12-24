# HR profile 0.1.23 streaming answers and charts

English | [中文](portrait-023.zh.md)

## Design and scope

P15, K197, H090, H091 and F303. Start from Windows 0.3.0-rc.2 c0884f9e9 and install shared plugin 23382a6 first. Keep nine dimensions, 27 groups, organization drill-down, employee profiles and traditional boards. Match Context Insights with desktop theme colors, 13 px text, compact controls and thin borders. Show education, tenure, expected retirement and qualification distributions. Support pointer and keyboard readings on trend lines and scaled heatmap colors.

## Data and model

- Reuse local WeKnora HR statistics MCP, read-only views and adapter 017. Requery the selected scope, tags and subject. Require the simulation snapshot P1-20261219.1. Production and generic document retrieval are outside this verification. Package the three guides. Model selection is local to the workbench. Keep raw questions, names, posts and task text local.
- See plugin src/index.ts, generation.ts, stream.ts, Organization.tsx and QueryView.tsx. Request application/x-ndjson through Accept. Show lookup and planning stages, validate the grouping and calculation, compute locally and send a read-only chart preview. Extract the title, summary and advice only from model text deltas. Enable applying or saving after validation. Providers without deltas show only the final result. Keep legacy JSON.
- Limit concurrency to three with a 155 second timeout. Discard drafts on switch and cancellation, release disconnected requests, retry invalid plans and protect prior charts when citations or numbers fail checks. Traditional boards and local formatting do not call the model. No changes to host code, other workbenches or Web. Retain 0.1.22 and existing user data for rollback.

## Verification

All 62 plugin tests including tests/stream.test.mjs, type checks and evidence checks passed. In scripts/portrait-electron.mjs MiMo-V2.6-Flash calculated daily deviations, displayed a chart first and updated the answer 14 times. The count varies by response. Cancellation retained the applied chart. Verified both themes, narrow windows, four organization dimensions, six states, retry, export and replay. Unreleased.

Independent MiMo-V2.6-Flash checks covered four organization and five employee dimensions, default summaries, eight additional questions, work hours, paired charts and topic replay. Some answers used English source identifiers. In the packaged desktop scripts/desktop-test.mjs observed lookup, an in-progress chart and 21 different answer lengths. The top three increases matched independent calculations from daily rows. Table conversion and undo passed. Rapid testing recorded three HTTP 429 responses. read-snapshot.ts retries throttled reads with a limit. Both themes and detail checks passed.

Windows 0.3.0-rc.2 combined development preview HR 0.1.23, plugin 23382a6. Passed eight package versions, retirement check, Word home, employee overview in both themes, model generation with citations, organization generation and topic application, work-hour recomputation, table switching and undo, and three launches. Verified preview and preserved user data. Unreleased. SHA256 8a20747280686836f3d768c2f34a355d95eb39a9e6e1bd93bb3437ec156d84de
