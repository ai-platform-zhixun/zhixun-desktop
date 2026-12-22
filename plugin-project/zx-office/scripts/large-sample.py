"""Synthetic attendance adjustments. Keep the corpus and oracle under .evidence."""
import csv
import hashlib
import json
from collections import defaultdict
from datetime import date, timedelta
from pathlib import Path

from openpyxl import Workbook

ROOT = Path(__file__).resolve().parents[1] / ".evidence"
HEADERS = ["记录号", "工号", "区域", "日期", "部门", "订单", "状态", "金额", "差异分钟"]


def build(size: int) -> None:
    book = Workbook(write_only=True)
    sheet = book.create_sheet("考勤")
    sheet.append(HEADERS)
    total = east = march = 0
    daily = defaultdict(int)
    stem = ROOT / f"large-{size}"
    with stem.with_suffix(".csv").open("w", encoding="utf8", newline="") as stream:
        oracle = csv.writer(stream, quoting=csv.QUOTE_ALL)
        oracle.writerow([*HEADERS, "来源工作表", "原始行号"])
        for i in range(size):
            person = i % 500
            region = ["华东", "华北", "华南", "东北"][person % 4] if person != 499 else "华东"
            # Place March 31 at the tail, leaving January and February in other blocks.
            day = date(2026, 1, 1) + timedelta(days=(i // 500 + 90) % (size // 500))
            minutes = (i * 7 % 23 - 10) if i % 7 == 0 else 0
            if i == 0:
                minutes = -77
            if i == size - 1:
                minutes = 333
            row = [i+1, f"P{person+1:04}", region, day.isoformat(), f"模拟组{person%5+1}",
                   f"OT{i+1}", "待核" if minutes else "正常", i % 300, minutes]
            sheet.append(row)
            total += minutes
            if region == "华东":
                east += minutes
                if day.month == 3:
                    daily[day.isoformat()] += minutes
                    march += minutes
                    if minutes:
                        oracle.writerow([*row, "考勤", i+2])
    other = book.create_sheet("对照")
    other.append(HEADERS)
    other.append([1, "P0001", "华东", "2026-03-01", "模拟组1", "OT1", "待核", 0, 999])
    path = stem.with_suffix(".xlsx")
    book.save(path)
    csv_bytes = stem.with_suffix(".csv").read_bytes().rstrip(b"\r\n")
    info = dict(total=total, east=east, march=march, daily=sorted(daily.items()),
                sha256=hashlib.sha256(path.read_bytes()).hexdigest(),
                csv=hashlib.sha256(csv_bytes).hexdigest(), count=len(csv_bytes.splitlines())-1)
    stem.with_suffix(".json").write_text(json.dumps(info), encoding="utf8")
    print(size, total, east, march, info["count"])


if __name__ == "__main__":
    for count in (60000, 100000):
        build(count)
