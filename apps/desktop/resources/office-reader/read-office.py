"""Return a bounded, source-located excerpt using the desktop's bundled Python libraries."""

import csv
from itertools import islice
import json
from pathlib import Path
import sys
from zipfile import ZipFile

MAX_BYTES = 32 * 1024 * 1024
MAX_EXPANDED_BYTES = 128 * 1024 * 1024
MAX_CELLS_PER_ROW = 64
MAX_SEGMENT_CHARS = 6000


def text_at(location, text):
    text = str(text)
    return {
        "location": location,
        "text": text[:MAX_SEGMENT_CHARS],
        **({"truncated": True} if len(text) > MAX_SEGMENT_CHARS else {}),
    }


def verify_office_archive(path):
    with ZipFile(path) as archive:
        entries = archive.infolist()
        if len(entries) > 10000 or sum(entry.file_size for entry in entries) > MAX_EXPANDED_BYTES:
            raise ValueError("Office archive exceeds the expanded size limit")
        if len(set(entry.filename for entry in entries)) != len(entries):
            raise ValueError("Office archive contains duplicate parts")
        if any(entry.flag_bits & 1 for entry in entries):
            raise ValueError("Encrypted Office archive")


def office_rows(rows, label):
    for number, cells in enumerate(rows, 1):
        values = [str(cell or "") for cell in islice(cells, MAX_CELLS_PER_ROW + 1)]
        if len(values) > MAX_CELLS_PER_ROW:
            raise ValueError(f"Row {number} in {label} exceeds the supported column limit")
        yield text_at(f"{label} row {number}", " | ".join(values))


def docx_segments(path):
    from docx import Document
    from docx.table import Table

    paragraph = table = 0
    for block in Document(path).iter_inner_content():
        if isinstance(block, Table):
            table += 1
            yield from office_rows(([cell.text for cell in row.cells] for row in block.rows), f"table {table}")
        else:
            paragraph += 1
            yield text_at(f"paragraph {paragraph}", block.text)


def spreadsheet_segments(path):
    from openpyxl import load_workbook

    workbook = load_workbook(path, read_only=True, data_only=False, keep_links=False)
    try:
        for sheet in workbook.worksheets:
            if sheet.max_column and sheet.max_column > MAX_CELLS_PER_ROW:
                raise ValueError(f"{sheet.title} exceeds the supported column limit")
            for row, cells in enumerate(sheet.iter_rows(max_col=sheet.max_column or MAX_CELLS_PER_ROW), 1):
                values = {
                    cell.column_letter: {
                        "formula" if cell.data_type == "f" else "value": cell.value,
                        **({"type": "error"} if cell.data_type == "e" else {}),
                    }
                    for cell in cells
                    if cell.value is not None
                }
                yield text_at(f"sheet {sheet.title} row {row}", json.dumps(values, ensure_ascii=False, default=str))
    finally:
        workbook.close()


def slide_shapes(shapes, prefix):
    from pptx.enum.shapes import MSO_SHAPE_TYPE

    for number, shape in enumerate(shapes, 1):
        location = f"{prefix} shape {number}"
        if shape.shape_type == MSO_SHAPE_TYPE.GROUP:
            yield from slide_shapes(shape.shapes, location)
        elif shape.has_text_frame:
            yield text_at(location, shape.text)
        elif shape.has_table:
            yield from office_rows(([cell.text for cell in row.cells] for row in shape.table.rows), f"{location} table")


def slide_segments(path):
    from pptx import Presentation

    for number, slide in enumerate(Presentation(path).slides, 1):
        yield from slide_shapes(slide.shapes, f"slide {number}")


def segments(path, encoding):
    extension = path.suffix.lower()
    office = {".docx": docx_segments, ".xlsx": spreadsheet_segments, ".pptx": slide_segments}
    if extension in office:
        verify_office_archive(path)
        yield from office[extension](path)
    elif extension in {".txt", ".md", ".csv", ".tsv"}:
        with path.open(encoding=encoding, newline="") as stream:
            if extension in {".csv", ".tsv"}:
                reader = csv.reader(stream, delimiter="\t" if extension == ".tsv" else ",", strict=True)
                yield from office_rows(reader, "record")
            else:
                for number, line in enumerate(stream, 1):
                    yield text_at(f"line {number}", line.rstrip("\r\n"))
    else:
        raise ValueError("Unsupported format. Use DOCX, XLSX, PPTX, PDF, TXT, Markdown, CSV, or TSV.")


def main():
    arguments = sys.argv[1:]
    if not 1 <= len(arguments) <= 4:
        raise ValueError("Usage: read-office.py FILE [START [LIMIT [ENCODING]]]")
    filename, *options = arguments
    defaults = ("1", "16", "utf-8-sig")
    start_value, limit_value, encoding = (*options, *defaults[len(options):])
    path, start, limit = Path(filename), int(start_value), int(limit_value)
    if not (1 <= start <= 10001 and 1 <= limit <= 100 and encoding in ("utf-8-sig", "gb18030")):
        raise ValueError("Invalid excerpt bounds or encoding")
    if not path.is_file() or path.stat().st_size > MAX_BYTES:
        raise ValueError("Input must be a regular file no larger than 32 MiB")
    reader = segments(path, encoding)
    try:
        rows = list(islice(reader, start - 1, start + limit))
    finally:
        reader.close()
    print(json.dumps({
        "file": path.name, "start": start, "segments": rows[:limit],
        "nextStart": start + limit if len(rows) > limit else None,
    }, ensure_ascii=True))


if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        print(f"Office reader could not read the input: {error}", file=sys.stderr)
        sys.exit(1)
