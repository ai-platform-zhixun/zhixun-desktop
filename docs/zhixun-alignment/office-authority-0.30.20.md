# Document workbench 0.30.20 authorization and result checks

English | [中文](office-authority-0.30.20.zh.md)

2026-12-24 local default preview update. F296 still uses DCE SUPER HARNESS and preview.cmd --menu. Only the executable in dist/dce-super-harness changed. Its SHA256 matches the validated installer below. The previous executable was retained. The menu check exited with 0 without launching a personal session. Paths, file contents and modification times in preview/local-data matched before replacement, after replacement and after checking the menu. Seven launcher and data isolation tests passed. Preinstallation, host interfaces and the legacy shortcut are unchanged.

2026-12-24. Shared plugin `zhixun-plugin` commit `87da980` on `feat/office-dual-host`. Build both archives before assembling the isolated Windows RC2 candidate on desktop baseline `1c7bdea2a`. The build includes concurrent work. The backup contains only these changes. See the [plugin verification record](../../plugin-project/zx-office/docs/verification/OFFICE-AUTHORITY.md) for commands and limits.

| ID | Owner | Location | Behavior and checks |
| --- | --- | --- | --- |
| K190 | P07 | `src/office-run.ts` OfficeRun | Withhold edit tools on reads. Recheck access and arguments before execution. Preserve quotes and block unconfirmed action claims. Replay unauthorized calls and compare file bytes |
| K191 | P08 | `src/word-draft.ts` reviewTools | Scope revision, comment and note reads. Check two authors and dates, selection summaries, comment questions and text preservation when formatting |
| K192 | P09 | `src/sheet-authority.ts` sheetAuthority | Apply one authorization decision to shortcuts and model tools. Check navigation to B3, preservation of A1 and a change to C3 |
| K193 | P10 | `src/office-intent.ts` notesPage | Block writes on explanations. Test setNotes on the requested page and reject mixed content edits |

Paths are relative to plugins/zx-office in the shared plugin repository. Each works independently. The base, host interfaces and preinstalled versions are unchanged. Check GenOffice preset text, tool names and results on upgrade. Repeat tests/office-authority.test.mjs and --office-authority, inspect saved files and reopen them read-only in Microsoft Office.

462 Windows tests passed. Six WSL Linux runtime tests passed, including the two skipped on Windows. Both archives and single-user Web passed, including citation correction for attachment-only requests, access revocation and reopening three files after Linux restart. The Windows editors blocked unauthorized calls and saved authorized changes with material support on and off. The Word MiMo revision check provided fixed synthetic details only after checking the native result. Both authors and the original and revised text appeared with zero writes. Microsoft Office 16.0 reopened three synthetic files read-only. The complete slide XML stayed identical after the note changed.

The RC2 plugin SHA256 is `66ea30de7d79baee9738da6d9b86bf11533c37a2b4e7d81ac8632ec81aebdd49`. After isolated verification the same build became the local default preview. It is unpublished. An employee pilot and production browser validation with the Linux backend remain open.

The isolated Windows RC2 installer SHA256 is `8634d5dda817a524ee9bb0104690badf1b8c3c581123d6a7ffdaa4208c0ccd0b`. With --integrated --skip-key --office-authority, checked the actual process and app.asar for 0.30.20. All three passed controlled replay, native Save As, disk XML and read-only Microsoft Office 16.0 verification. Tested editor frames made no non-loopback HTTP requests. P05 absence checks passed for dependencies, runtime metadata, archives and local market. Keyboard focus remains subject to Windows policy. The picker check confirmed initial topmost placement, visible owner and release on cancellation. The foreground flag was false.

npm.cmd run verify:dual -- --office passed. With fixed synthetic tasks, MiMo exercised native writes, receipts and saves in all three editors on Windows and single-user Web in WSL. The Web files survived a restart. The combined --live-write --office command encountered Word model request failures. A separate attempt stopped at the Office readback guard due to another Office session. The same archive passed the Windows live writes separately. Running node scripts/verify-web.mjs --compare-home --live-write --office separately then passed all three writes, restart checks and Microsoft Office 16.0 read-only verification of six samples. The combined live command did not pass end to end. Monitor model request reliability before rollout.
