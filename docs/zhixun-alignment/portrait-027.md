# HR profile 0.1.27 employee directory and shared snapshots

English | [中文](portrait-027.zh.md)

## Desktop scope

P15, K197, F303, H090 and H091. Desktop RC2 base 0a6d0e005, shared plugin 963f535. See plugins/zx-hr-profile/docs/roster-027.md for requirements and tests. Deploy and verify hr-studio-027.py in the isolated environment before assembling 0.1.27. The previous build keeps its 026 adapter. The entry, model and read-only host interfaces remain in place. No changes to the base, production preloads or Web service.

Employee profiles open to the directory. Choose the group, unit or department and filter by active employment, on duty, business travel, pending rotations through next year or retirement within three years. Pending rotations exclude past plans and the reporting date. Search by name or employee number. Choose from four presets, pick columns and combine tags. Open an employee and return to the same list position. Organization links still open the person directly.

## Data and model

RegisterView.tsx and directory.ts manage filters and display. The H090 roster-plan action sends allowlisted intent, fields and tag configuration to the selected model. Original questions and personnel records stay local. register.ts validates columns, sort keys and tags. Errors preserve the previous view. Users can undo changes and use presets and manual controls without a model.

The H091 hr-source.py connector serves a fixed local test identity. Four organization dimensions share data by scope and five employee dimensions by employee number. Department lists and the directory have separate snapshots. display.ts joins identical requests. The connector reads temporary JSON in container /dev/shm. Each layer expires independently after five minutes. Manual refresh forces a new read of the selected scope. Version, write counter or digest mismatches rebuild the file. Write statistics can lag and active views may still show previous data. Model answers are never cached. Production still needs per-object checks and permission versions.

## Verification

Node 24.22.2 type check and 13 focused tests passed. Two scripts/snapshot-check.mjs runs compared forced reads with cached responses across nine dimensions, employee switches and pagination. Organization reads took 3291 to 3314 ms and hits 411 to 417 ms. Directory reads took 6197 to 7601 ms and hits 486 to 502 ms. Employee reads took 507 to 516 ms and hits 402 to 412 ms. These local query timings do not measure end-to-end performance or accuracy.

A separate test in a temporary container directory covered malformed JSON, invalid digests, identity separation, counter changes, expiry, edition changes, manual refresh, permission fallback, file count and cleanup.

Standalone Electron at 1366 × 768 covered both themes, department changes, pending rotations, work inputs, columns, pagination, search, return and refresh. The selected model generated a combined qualification and assessment filter and the tester undid the change. Evidence stays local. The Web checkout feat/office-history-web failed the release-0.0.1 baseline check. Production remains unverified and unreleased.

The Windows 0.3.0-rc.2 combined development preview includes HR 0.1.27 (plugin 963f535). Verified eight preloads, HR entry and script digests, Word home and branding, retired component checks, employee directory, pending rotations, department filter and employee roundtrip. Retained the prior build and user directory. SHA256 7a4d98e6e059c35733fd2df7719098551b4cdbd193e8aaf1419081d85100717b
