# Everyday office documents

Choose the output based on the requested task, language, audience, template, and level of detail. Use the actual supplied names, quantities, dates, assignments, and deadlines. Mark unsupported or conflicting facts as 待确认 or its equivalent in the user's language.

- **Draft or rewrite.** Deliver the requested letter, report, proposal, notice, message, work plan, or other content. Separate the editable deliverable from any explanatory notes. Use existing headings and styles when editing a template.
- **Proofread.** Check spelling, grammar, terminology, names, amounts, dates, units, agreement, repetition, and inconsistencies. Separate definite corrections, optional suggestions, and facts requiring confirmation. Use page, paragraph, slide, or cell citations. For a revised file, keep the source intact and give the user a new version with a short change summary.
- **Summarize or compare.** Read the relevant ranges of every supplied item. State the findings, cite passages, and flag discrepancies. Meeting notes may include decisions, open issues, owners, and due dates when the inputs support them. For file Q&A, identify the exact passage and explain if the supplied files do not answer the question.
- **Deliver and check.** For chat, provide the text. For an editable file, use the format Skill, reopen the result, and present the actual file. Confirm the requested changes and essential facts survived. Render when appearance matters. Copy a generated preview to a result path before sharing.

## Read with the bundled tools

Call `load_workspace_dependencies` for absolute Python and Node paths. The reader is `office-reader/read-office.mjs` under the same `dependencies` directory as Python and Node. On Windows, Python is in `dependencies/python/python.exe`. On macOS it is in `dependencies/python/bin/python3`. Use the bundled Node and normal argument quoting.

Pass `--start 1 --limit 16 -- <workspace-file>` for DOCX, XLSX, PPTX, TXT, Markdown, CSV or TSV. For PDF use page numbers and a limit of up to ten pages, such as `--start 1 --limit 5 -- <workspace-PDF>`. Follow `nextStart` to read more. For GB18030 text specify `--encoding gb18030`. A truncated segment needs further inspection. A workbook formula is an expression. Use the appropriate workbook calculation tool before reporting results.

Use `office_render` to inspect pages whose text layer is absent or whose layout is ambiguous, if the session supports images. A scan can need OCR. Flag any unverified text. Use authorized workspace tools and libraries when the bundled reader is unavailable, and keep files inside the workspace. Do not install packages to perform the task.
