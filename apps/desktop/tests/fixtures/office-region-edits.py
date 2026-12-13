from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase, main
from zipfile import ZipFile
import runpy
import sys

from docx import Document
from openpyxl import Workbook, load_workbook
from pptx import Presentation
from pptx.util import Inches

apply_revision = runpy.run_path(str(Path(sys.argv.pop(1))))["apply_revision"]


class OfficeRegionTests(TestCase):
    def setUp(self):
        directory = TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name)

    def verify_only_part_changed(self, source, result, expected):
        with ZipFile(source) as original, ZipFile(result) as revised:
            self.assertEqual(original.namelist(), revised.namelist())
            changed = [name for name in original.namelist() if original.read(name) != revised.read(name)]
        self.assertEqual(changed, [expected])

    def test_word_preserves_non_text_parts_and_runs(self):
        source = self.root / "通知.docx"
        output = self.root / "通知-修订.docx"
        doc = Document()
        paragraph = doc.add_paragraph("开始时间 ")
        paragraph.add_run("18:")
        paragraph.add_run("30")
        paragraph.add_run(" 至 19:15").bold = True
        doc.add_paragraph("第二段保持原样")
        doc.save(source)
        original = source.read_bytes()
        apply_revision(source, output, {"original": "18:30", "replacement": "18:45"})
        result = Document(output)
        self.assertEqual(result.paragraphs[0].text, "开始时间 18:45 至 19:15")
        self.assertTrue(result.paragraphs[0].runs[-1].bold)
        self.assertEqual(result.paragraphs[1].text, "第二段保持原样")
        self.assertEqual(source.read_bytes(), original)
        self.verify_only_part_changed(source, output, "word/document.xml")

    def test_word_refuses_ambiguous_and_mixed_format_text(self):
        source = self.root / "重复.docx"
        output = self.root / "重复-修订.docx"
        doc = Document()
        doc.add_paragraph("重名 重名")
        p = doc.add_paragraph()
        p.add_run("样式").bold = True
        p.add_run("不同")
        doc.save(source)
        for original in ("重名", "样式不同", "缺失"):
            with self.assertRaises(ValueError):
                apply_revision(source, output, {"original": original, "replacement": "经过修订"})
            self.assertFalse(output.exists())

    def test_xlsx_confines_edits_preserves_workbook_parts_and_rejects_stale_plan(self):
        source = self.root / "统计.xlsx"
        output = self.root / "统计-修订.xlsx"
        book = Workbook()
        sheet = book.active
        sheet.title = "部门统计"
        sheet["A1"] = "运营"
        sheet["B1"] = 120
        sheet["B2"] = "=SUM(B1:B1)"
        book.create_sheet("于此之外")["A1"] = "保持原样"
        book.save(source)
        plan = {"sheet": "部门统计", "range": "B1:B1", "edits": [{"cell": "B1", "before": 120, "after": 125}]}
        apply_revision(source, output, plan)
        result = load_workbook(output)
        self.assertEqual(result["部门统计"]["B1"].value, 125)
        self.assertEqual(result["部门统计"]["B2"].value, "=SUM(B1:B1)")
        self.assertEqual(result["于此之外"]["A1"].value, "保持原样")
        self.verify_only_part_changed(source, output, "xl/worksheets/sheet1.xml")
        for edit in [{"cell": "B1", "before": 999, "after": 200}, {"cell": "A1", "before": "运营", "after": "其他"}]:
            with self.assertRaises(ValueError):
                apply_revision(source, self.root / "拒绝.xlsx", {**plan, "edits": [edit]})

    def test_pptx_uses_slide_order_and_preserves_same_text_on_other_slide(self):
        source = self.root / "汇报.pptx"
        output = self.root / "汇报-修订.pptx"
        deck = Presentation()
        for _ in range(2):
            slide = deck.slides.add_slide(deck.slide_layouts[6])
            shape = slide.shapes.add_textbox(Inches(1), Inches(1), Inches(3), Inches(1))
            shape.text = "状态：等待确认"
        deck.save(source)
        apply_revision(source, output, {"slide": 2, "original": "等待确认", "replacement": "已通过"})
        result = Presentation(output)
        self.assertEqual(result.slides[0].shapes[0].text, "状态：等待确认")
        self.assertEqual(result.slides[1].shapes[0].text, "状态：已通过")
        self.verify_only_part_changed(source, output, "ppt/slides/slide2.xml")


if __name__ == "__main__":
    main()
