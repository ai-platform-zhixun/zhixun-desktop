"""Query authorized Excel snapshots. Never aggregate an unverified formula cache."""

import argparse
import csv
import datetime
import json
import re
import runpy
import tempfile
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


class FormulaCheck:
    """Collect affected SQL columns, with bounded examples for the employee."""

    def __init__(self):
        self.columns = {}
        self.locations = []
        self.count = 0
        self.reason = None
        self.needed = False

    def record(self, cell, sheet, column):
        address = f"{sheet}!{cell.coordinate}"
        self.columns.setdefault(column.lower(), address)
        if len(self.locations) < 8:
            self.locations.append(address)
        self.count += 1
        if cell.data_type == "e":
            self.reason = f"{address} 存在错误值，无法可靠统计。"
        elif not isinstance(cell.value, str) or re.search(
                r"\[[^]]+\][^!]*!|\b(?:WEBSERVICE|RTD|DDE|STOCKHISTORY)\s*\(|\|[^!]+!", cell.value, re.I):
            self.reason = f"{address} 依赖外部数据或特殊公式，需在 Excel 中核对。"

    def requires(self, name):
        if name and name.lower() in self.columns:
            self.needed = True
            address = self.columns[name.lower()]
            if address not in self.locations:
                self.locations[-1] = address
            return True
        return False

    def report(self):
        status = "blocked" if self.reason else "needsRecalculation"
        return {"status": status, "locations": self.locations, "count": self.count,
                "message": self.reason or "公式结果尚未核验，请重算授权副本。不能以旧缓存、空值或零作答。"}


def populate(connection, source, header_row, check):
    inspect_archive(source)
    # On the first pass retain formula identities, including formulas without
    # cached values. Only a verified copy may be opened in data_only mode.
    source_book = load_workbook(source, read_only=True, data_only=check is None, keep_links=False)
    sheets = []
    fields = {}
    total_rows = 0
    query_table = 'CREATE TABLE records ("_sheet" TEXT NOT NULL, "_row" INTEGER NOT NULL)'
    connection.execute(query_table)
    try:
        if check is not None:
            if getattr(source_book.calculation, "calcMode", None) == "manual":
                check.reason = "工作簿启用了手动计算，请在 Excel 中核对后提供已确认的数值。"
            with zipfile.ZipFile(source) as archive:
                if any(name.startswith(("xl/externalLinks/", "xl/queryTables/")) or
                       name in ("xl/connections.xml", "xl/vbaProject.bin") for name in archive.namelist()):
                    check.reason = "工作簿含外部依赖或宏，未自动重算，请在 Excel 中核对。"
        for sheet in source_book.worksheets:
            if sheet.sheet_state != "visible":
                continue
            sheet.reset_dimensions()
            iterator = sheet.iter_rows(min_row=header_row)
            header = next(iterator, ())
            if len(header) > MAX_COLUMNS:
                raise ValueError(f"Too many columns in {sheet.title}")
            for cell in header:
                if cell.data_type in ("f", "e"):
                    raise ValueError(f"{sheet.title}!{cell.coordinate} 表头包含公式或错误，请指定固定表头行。")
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
                values = []
                for key, cell in zip(keys, cells):
                    if check is not None and cell.data_type in ("f", "e"):
                        check.record(cell, sheet.title, key)
                        values.append(None)
                    else:
                        values.append(to_value(cell))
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
    check = FormulaCheck()
    result = run_query(args, args.source, check)
    if not check.needed:
        return result
    result["formulaCheck"] = check.report()
    calculated = getattr(args, "calculated", None)
    if check.reason or not calculated:
        return result
    # The host supplies its private recalculation of the exact authorized bytes.
    # Keep the original layout, identifiers and literal cells, accepting only
    # matching formula definitions from the engine output.
    merge = runpy.run_path(str(Path(__file__).with_name("edit-office-region.py")))["merge_formula_caches"]
    with tempfile.TemporaryDirectory(prefix="office-query-") as directory:
        merged = Path(directory) / "verified.xlsx"
        receipt = merge(args.source, calculated, merged, result["sheets"][0]["sheet"], "A1")
        if receipt["unverified"] or receipt["errors"] or receipt["verified"] < check.count:
            result["formulaCheck"].update(status="blocked", locations=receipt.get("issues") or check.locations,
                                          message="重算结果有错误、缺失或公式发生变化，未统计或导出。请在 Excel 中核对。")
            return result
        verified = run_query(args, merged, None)
        verified["formulaCheck"] = {"status": "verified", "count": receipt["verified"]}
        return verified


def run_query(args, source, check):
    started = time.monotonic()
    if not 1 <= args.header_row <= 100:
        raise ValueError("Header row must be between 1 and 100")
    with closing(sqlite3.connect(":memory:")) as connection:
        connection.execute("PRAGMA temp_store=MEMORY")
        sheets, total = populate(connection, source, args.header_row, check)
        result = {"file": args.source.name, "sheets": sheets, "rowsScanned": total,
                  "valueSource": "Source values; saved formula caches are not trusted." if check is not None
                  else "Source values and matching recalculated formulas from an authorized snapshot."}
        if args.scope_file is not None:
            scope = json.loads(args.scope_file.read_text(encoding="utf-8-sig"))
            exposed = {"_sheet", "_row", *(key for sheet in sheets for key in sheet["columns"])}
            if not isinstance(scope, list) or not 1 <= len(scope) <= 16:
                raise ValueError("Expected from 1 to 16 equality filters")
            if any(not isinstance(item, dict) or item.keys() != {"column", "value"}
                   or item["column"] not in exposed or not isinstance(item["value"], (str, int, float))
                   for item in scope):
                raise ValueError("Scope contains an unknown column or unsupported value")
            if check is not None and any(check.requires(item["column"]) for item in scope):
                return result
            predicates = " AND ".join(quote(item["column"]) + " IS ?" for item in scope)
            connection.execute("DELETE FROM records WHERE NOT (" + predicates + ")", [item["value"] for item in scope])
            result["rowsInScope"] = connection.execute("SELECT COUNT(*) FROM records").fetchone()[0]
            result["scope"] = scope
        if args.query is not None:
            if len(args.query) > 4000:
                raise ValueError("Query is longer than 4,000 characters")
            deadline = time.monotonic() + 8
            def guard(operation, first, second, database, trigger):
                if check is not None and operation == sqlite3.SQLITE_READ and check.requires(second):
                    return sqlite3.SQLITE_DENY
                return authorize(operation, first, second, database, trigger)

            connection.set_authorizer(guard)
            connection.set_progress_handler(lambda: int(time.monotonic() >= deadline), 8000)
            try:
                cursor = connection.execute(args.query)
            except sqlite3.DatabaseError:
                if check is not None and check.needed:
                    return result
                raise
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
    parser.add_argument("--calculated", type=Path, help="Host-generated recalculation of this snapshot")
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
