"""Query stored Excel values and export source-located results without changing the workbook."""

import argparse
import csv
import datetime
import json
import re
import sqlite3
import sys
import time
import zipfile
from contextlib import closing
from pathlib import Path

from openpyxl import Workbook, load_workbook
from openpyxl.cell import WriteOnlyCell

MAX_ROWS = 250_000
MAX_COLUMNS = 256
MAX_SOURCE_BYTES = 32 * 1024 * 1024
MAX_EXPANDED_BYTES = 256 * 1024 * 1024
MAX_PREVIEW_ROWS = 40
FUNCTIONS = {
    "abs", "avg", "cast", "coalesce", "count", "date", "datetime", "group_concat",
    "ifnull", "instr", "length", "like", "lower", "max", "min", "nullif", "replace",
    "round", "strftime", "substr", "sum", "total", "trim", "typeof", "upper",
}


def quote(name):
    return '"' + name.replace('"', '""') + '"'


def inspect_archive(source):
    if source.suffix.lower() != ".xlsx" or not source.is_file() or source.stat().st_size > MAX_SOURCE_BYTES:
        raise ValueError("Choose an XLSX workbook of at most 32 MiB")
    with zipfile.ZipFile(source) as archive:
        entries = archive.infolist()
        if len(entries) > 10000 or sum(info.file_size for info in entries) > MAX_EXPANDED_BYTES:
            raise ValueError("Workbook exceeds the expanded data size limit")
        if len({info.filename for info in entries}) != len(entries) or any(info.flag_bits & 1 for info in entries):
            raise ValueError("The workbook contains duplicate or encrypted parts")


def column_keys(row):
    used = {"_sheet", "_row"}
    keys = []
    for index, value in enumerate(row, 1):
        original = str(value).strip()[:120] if value is not None else ""
        original = original or f"column_{index}"
        name = original
        sequence = 2
        while name.lower() in used:
            name = f"{original}_{sequence}"
            sequence += 1
        used.add(name.lower())
        keys.append(name)
    return keys


def to_value(cell):
    value = cell.value
    if cell.data_type == "e":
        return None
    if isinstance(value, (datetime.date, datetime.time)):
        return value.isoformat()
    return value


def populate(connection, source, header_row):
    inspect_archive(source)
    source_book = load_workbook(source, read_only=True, data_only=True, keep_links=False)
    sheets = []
    fields = {}
    total_rows = 0
    query_table = 'CREATE TABLE records ("_sheet" TEXT NOT NULL, "_row" INTEGER NOT NULL)'
    connection.execute(query_table)
    try:
        for sheet in source_book.worksheets:
            if sheet.sheet_state != "visible":
                continue
            sheet.reset_dimensions()
            iterator = sheet.iter_rows(min_row=header_row)
            header = next(iterator, ())
            if len(header) > MAX_COLUMNS:
                raise ValueError(f"Too many columns in {sheet.title}")
            keys = column_keys([cell.value for cell in header])
            if not keys:
                continue
            for key in keys:
                if key.lower() not in fields:
                    if len(fields) == MAX_COLUMNS:
                        raise ValueError("Too many different columns across worksheets")
                    fields[key.lower()] = key
                    connection.execute(f"ALTER TABLE records ADD COLUMN {quote(key)}")
            names = ["_sheet", "_row", *[fields[key.lower()] for key in keys]]
            values = ", ".join("?" for _ in names)
            insert = f"INSERT INTO records ({', '.join(quote(name) for name in names)}) VALUES ({values})"
            rows = errors = 0
            batch = []
            last_row = header_row
            for source_row, cells in enumerate(iterator, header_row + 1):
                if any(cell.value is not None for cell in cells[len(keys):]):
                    raise ValueError(f"Missing column headers in {sheet.title}, row {source_row}")
                values = [to_value(cell) for cell in cells[:len(keys)]]
                errors += sum(cell.data_type == "e" for cell in cells)
                if all(cell.value is None for cell in cells):
                    continue
                total_rows += 1
                if total_rows > MAX_ROWS:
                    raise ValueError("Workbook exceeds the supported 250,000 data rows")
                rows += 1
                last_row = source_row
                batch.append((sheet.title, source_row, *values, *([None] * (len(keys) - len(values)))))
                if len(batch) >= 1000:
                    connection.executemany(insert, batch)
                    batch.clear()
            if batch:
                connection.executemany(insert, batch)
            sheets.append({"sheet": sheet.title, "headerRow": header_row, "lastRow": last_row,
                           "dataRows": rows, "errorCellsAsNull": errors, "columns": keys})
        connection.commit()
    finally:
        source_book.close()
    return sheets, total_rows


def authorize(operation, first, second, database, trigger):
    if operation == sqlite3.SQLITE_SELECT:
        return sqlite3.SQLITE_OK
    if operation == sqlite3.SQLITE_READ and first == "records" and database in ("main", None):
        return sqlite3.SQLITE_OK
    if operation == sqlite3.SQLITE_FUNCTION and second in FUNCTIONS:
        return sqlite3.SQLITE_OK
    return sqlite3.SQLITE_DENY


def csv_value(value):
    if isinstance(value, str) and re.match(r"^\s*[=+@\-]", value):
        return "'" + value
    return value


def export_rows(path, columns, rows):
    if path.suffix.lower() not in (".xlsx", ".csv"):
        raise ValueError("Choose an .xlsx or .csv export path")
    if path.exists():
        raise FileExistsError(path)
    created = False
    try:
        if path.suffix.lower() == ".csv":
            with path.open("x", encoding="utf-8-sig", newline="") as stream:
                created = True
                writer = csv.writer(stream)
                writer.writerow(map(csv_value, columns))
                writer.writerows(tuple(map(csv_value, row)) for row in rows)
        else:
            book = Workbook(write_only=True)
            sheet = book.create_sheet("Query results")
            for values in (columns, *rows):
                cells = []
                for value in values:
                    cell = WriteOnlyCell(sheet, value=value)
                    if isinstance(value, str):
                        cell.data_type = "s"
                    cells.append(cell)
                sheet.append(cells)
            with path.open("xb") as stream:
                created = True
                book.save(stream)
    except BaseException:
        if created:
            path.unlink(missing_ok=True)
        raise


def summarize(args):
    started = time.monotonic()
    if not 1 <= args.header_row <= 100:
        raise ValueError("Header row must be between 1 and 100")
    with closing(sqlite3.connect(":memory:")) as connection:
        connection.execute("PRAGMA temp_store=MEMORY")
        sheets, total = populate(connection, args.source, args.header_row)
        result = {"file": args.source.name, "sheets": sheets, "rowsScanned": total,
                  "valueSource": "Stored values including cached formula results; empty values and formula errors are null."}
        if args.scope_file is not None:
            scope = json.loads(args.scope_file.read_text(encoding="utf-8-sig"))
            exposed = {"_sheet", "_row", *(key for sheet in sheets for key in sheet["columns"])}
            if not isinstance(scope, list) or not 1 <= len(scope) <= 16:
                raise ValueError("Expected from 1 to 16 equality filters")
            if any(not isinstance(item, dict) or item.keys() != {"column", "value"}
                   or item["column"] not in exposed or not isinstance(item["value"], (str, int, float))
                   for item in scope):
                raise ValueError("Scope contains an unknown column or unsupported value")
            predicates = " AND ".join(quote(item["column"]) + " IS ?" for item in scope)
            connection.execute("DELETE FROM records WHERE NOT (" + predicates + ")", [item["value"] for item in scope])
            result["rowsInScope"] = connection.execute("SELECT COUNT(*) FROM records").fetchone()[0]
            result["scope"] = scope
        if args.query is not None:
            if len(args.query) > 4000:
                raise ValueError("Query is longer than 4,000 characters")
            deadline = time.monotonic() + 8
            connection.set_authorizer(authorize)
            connection.set_progress_handler(lambda: int(time.monotonic() >= deadline), 8000)
            cursor = connection.execute(args.query)
            columns = [item[0] for item in cursor.description]
            if len(columns) > MAX_COLUMNS:
                raise ValueError("Query returned too many columns")
            if args.export is not None:
                rows = cursor.fetchmany(MAX_ROWS + 1)
                if len(rows) > MAX_ROWS:
                    raise ValueError("Export exceeds the supported 250,000 rows")
                export_rows(args.export, columns, rows)
                result["export"] = {"path": str(args.export), "rows": len(rows)}
                rows = rows[:MAX_PREVIEW_ROWS + 1]
            else:
                rows = cursor.fetchmany(MAX_PREVIEW_ROWS + 1)
            result.update(columns=columns, rows=rows[:MAX_PREVIEW_ROWS], moreRows=len(rows) > MAX_PREVIEW_ROWS, query=args.query)
        result["elapsedMs"] = round((time.monotonic() - started) * 1000)
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("--header-row", type=int, default=1)
    parser.add_argument("--query-file", type=Path)
    parser.add_argument("--scope-file", type=Path)
    parser.add_argument("--export", type=Path)
    args = parser.parse_args()
    if args.export is not None and args.query_file is None:
        parser.error("--export requires --query-file")
    args.query = args.query_file.read_text(encoding="utf-8-sig") if args.query_file is not None else None
    try:
        print(json.dumps(summarize(args), ensure_ascii=False, allow_nan=False))
    except (ValueError, OSError, sqlite3.Error, zipfile.BadZipFile) as error:
        parser.exit(2, str(error) + "\n")


if __name__ == "__main__":
    main()
