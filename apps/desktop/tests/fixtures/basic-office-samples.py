"""Build synthetic documents for the packaged Office reader tests."""
import argparse
from pathlib import Path

from docx import Document
from openpyxl import Workbook
from PIL import Image
from pptx import Presentation
from pptx.util import Inches

parser = argparse.ArgumentParser()
parser.add_argument("directory", type=Path)
root = parser.parse_args().directory

doc = Document()
doc.add_heading("周报（合成）", 1)
doc.add_paragraph("任务编号 R-001。")
doc.add_table(1, 2).rows[0].cells[0].text = "待确认"
doc.add_paragraph("截止日为 2026-12-13。")
doc.save(root / "周报.docx")

book = Workbook()
book.active.title = "日常汇总"
book.active.append(["完成", 120, 80, 50, "=SUM(B1:D1)"])
book.active.append(["错误口径", "#DIV/0!", None, None, 0])
book.save(root / "表格.xlsx")

presentation = Presentation()
slide = presentation.slides.add_slide(presentation.slide_layouts[5])
slide.shapes.title.text = "业务进展"
slide.shapes.add_table(1, 1, Inches(1), Inches(2), Inches(3), Inches(1)).table.cell(0, 0).text = "本周完成 250 件"
presentation.save(root / "进展.pptx")

Image.new("RGB", (220, 280), "white").save(root / "扫描件.pdf")
(root / "资料.md").write_text("标题\n待定事项\n", encoding="utf-8")
(root / "历史.txt").write_bytes("历史资料".encode("gb18030"))
(root / "明细.csv").write_text('部门,备注\n运营,"确认,通过"\n服务,"第一行\n第二行"\n', encoding="utf-8")
(root / "异常.docx").write_bytes(b"not an Office file")
