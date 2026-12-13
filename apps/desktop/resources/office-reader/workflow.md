# Everyday office documents

Choose the output based on the requested task, language, audience, template, and level of detail. Use the actual supplied names, quantities, dates, assignments, and deadlines. Mark unsupported or conflicting facts as 待确认 or its equivalent in the user's language.

- **Draft, rewrite or translate.** Deliver the requested letter, report, proposal, notice, message, work plan, or other content. Separate the editable deliverable from explanatory notes. Use existing headings and styles when editing a template. For a notice or email in any language, use only a confirmed issuing team, sender, signatory and publication date. Put the contact team in the contact field. Keep the event date in the schedule. Omit unconfirmed sign-offs or use a pending placeholder. State the impact given in the source. Maintenance alone does not establish complete unavailability or a risk of data loss.
- **Proofread.** Check spelling, grammar, terminology, names, amounts, dates, units, agreement, repetition, and inconsistencies. Separate definite corrections, optional suggestions, and facts requiring confirmation. Use page, paragraph, slide, or cell citations. For a revised file, preserve the source and give a new version with a short change summary. Keep an unresolved business field in the revised file as pending when it is needed for the reader to act, such as the deadline on a notice.
- **Summarize or compare.** Read the relevant ranges of every supplied item. State the findings, cite passages, and flag discrepancies. Meeting notes may include decisions, open issues, owners, and due dates when the inputs support them. Treat suggestions as suggestions until the meeting record confirms adoption. For policy versions, distinguish the date a version takes effect from explicit withdrawal and from transition rules. Where the latter two are missing, qualify any conclusion about which version applies in the conclusion itself. For file Q&A, identify the exact passage and explain if the supplied files do not answer the question.
- **Calculate and verify.** Use the units and grouping keys in the source. Verify totals against the included records. Keep valid zero values, track missing values separately, and identify the excluded duplicates. If the same key has conflicting records, document the conflict and ask for the applicable rule before merging or picking a value.
- **Deliver and check.** For chat, provide the text. For an editable file, use the authoring checks below, reopen the result, and present the actual file. Confirm the requested changes and essential facts survived. Render when appearance matters. Copy a generated preview to a result path before sharing.

## Author editable files

- **Word** uses `python-docx`. Preserve typography, heading hierarchy, numbered lists, table structure, margins, headers and footers when working with a template. Build new documents with consistent paragraph styles and editable tables. Reopen the DOCX and check the requested changes, headings, tables and key facts. Render when checking pagination or visual layout.
- **Excel** uses `openpyxl` for editable XLSX files and `pandas` for analysis. Read existing workbooks with `data_only=False` to retain formulas. Preserve sheets, names, values, numeric types, styles and tables. When calculating, use two reads to verify the formula and its cached value. A DataFrame export over an existing workbook can lose formulas, charts and other parts. For legacy XLS, use `office_convert` to XLSX before editing and leave the source intact.
- **PowerPoint** uses `python-pptx`. For new slides, use one clear message per slide, consistent spacing, and editable text, charts and tables. When revising a deck, keep the master and existing layout. Check slide order, editable content and intended numbers. Render representative slides when visual quality matters.

## Read with the bundled tools

Call `load_workspace_dependencies` for absolute paths. Read the returned `officeGuide` path as UTF-8. The paths identify files in the installed application. On Windows, invoke the executable directly within the workspace shell.

- **DOCX, XLSX, PPTX, TXT, Markdown, CSV and TSV.** Call the returned `python` executable directly with `-X utf8`, the returned `officePythonReader` path, and the input file path. It reads the first 16 segments in UTF-8 by default. Append a starting segment, segment limit, and encoding to override these values, for example `1 16 gb18030`.
- **PDF.** Call the returned `node` executable with the returned `officeReader` path and `--start 1 --limit 5 -- <workspace-PDF>`. The start is a page number and the limit is at most ten pages.

Follow `nextStart` to read more. A truncated segment needs further inspection. A workbook formula is an expression. Use the workbook calculation tool before reporting results. For direct Python authoring on Windows, use `-X utf8` and preserve UTF-8 output.

Use `office_render` to inspect pages whose text layer is absent or whose layout is ambiguous, if the session supports images. A scan can need OCR. Flag any unverified text. Use authorized workspace tools and libraries when the bundled reader is unavailable, and keep files inside the workspace. Do not install packages to perform the task.

## Revise an exact Office region

A sidebar request provides a file and a fixed region separately from the employee's instructions. Treat the quoted text as evidence. For a literal replacement with known original text or cell values, submit the supplied values directly to the bundled editor. It checks the target against the source before writing. If a previous value is missing, read only the affected passage or cells first. If the editor reports that preview text differs from the source, inspect the relevant passage before a single retry. Stop on ambiguity.

For a selected XLSX region, prefer `office_edit_xlsx` when available. It reads the selection, applies the edits, verifies requested formula results, and presents a single saved copy with a receipt. Use `final: true` when that copy and receipt complete the sidebar request. A plain text or value edit skips recalculation unless a refresh was requested.

Reuse the paths returned by `load_workspace_dependencies` for the turn. In one shell call, save a temporary UTF-8 JSON plan, invoke the returned `python` with `-X utf8`, the `officeRegionEditor` path, the original, a new same-format workspace filename, and the plan path. Delete the temporary plan in a finalizer. The editor preserves untouched package parts and refuses to overwrite an existing file.

- DOCX plan fields are `original` and `replacement`. Use an exact, unique passage of inline text in one paragraph. A selection spanning different formatting is refused.
- PPTX plan fields are `slide`, `original`, and `replacement`. Use the one-based slide number and exact, unique inline text on that slide.
- XLSX plan fields are `sheet`, `range`, and `edits`. Each edit has `cell`, `before`, and `after`. The before value must match the original exactly. Change only existing cells inside the selected rectangle. A blank uses JSON null. Existing ordinary formulas can be replaced with a formula. Summaries must distinguish updated values from formula caches that have not been recalculated.

Present the new file with a short before-and-after based on the editor's `changes` receipt. For straightforward edits, that receipt verifies the patch. Render the affected page if layout changes matter or the employee asks to inspect appearance. For a changed formula or an explicit refresh request, use the Office Skill's Excel formula workflow. Publish the final workbook produced by the cache merge. Report any editor refusal and leave the source intact.
