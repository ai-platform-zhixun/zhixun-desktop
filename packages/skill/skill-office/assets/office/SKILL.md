---
name: office
description: Create, read, edit, render, and validate Word, Excel, PowerPoint and PDF files. Load to enable document tools, large workbook queries and PDF excerpts.
---

# Office tasks

`document_render`, `document_convert`, and `document_recalculate` become available on the next step; if one is missing later, load `office` again. Bundled Python includes `pypdf` for existing PDFs.
Keep source files intact. Preserve Word runs and East Asian fonts. Render slides to check overflow.
python-docx, python-pptx, and openpyxl cannot open legacy `.doc`, `.ppt`, or `.xls` files; convert them with `document_convert` first.
Use `office_pdf_read` and `office_workbook_query` for excerpts. If supplied, read the absolute `officeGuide` path and use the returned `officeReader` paths.
For ordinary text and cell value edits in a fixed selection use `office_edit_xlsx`. Preserve other sheets. openpyxl writes formulas without calculated values; use `document_recalculate` when results must show. Check `--formula-cache` in the guide.
