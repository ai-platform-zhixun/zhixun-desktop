from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase, main
from zipfile import ZipFile
import runpy
import sys

from docx import Document
from lxml import etree
from openpyxl import Workbook, load_workbook
from pptx import Presentation
from pptx.util import Inches

editor = runpy.run_path(str(Path(sys.argv.pop(1))))
apply_revision = editor["apply_revision"]
merge_formula_caches = editor["merge_formula_caches"]


class OfficeRegionTests(TestCase):
    def setUp(self):
        directory = TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name)

    def verify_only_part_changed(self, source, result, expected):
        with ZipFile(source) as original, ZipFile(result) as revised:
            self.assertEqual(original.namelist(), revised.namelist())
            changed = [name for name in original.namelist() if original.read(name) != revised.read(name)]
        self.assertEqual(changed, [expected] if isinstance(expected, str) else expected)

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

        read_inside = self.root / "读取旧值后修订.xlsx"
        formula_plan = {"sheet": "部门统计", "range": "B2", "edits": [{"cell": "B2", "after": "=B1*2"}]}
        with self.assertRaises(KeyError):
            apply_revision(source, read_inside, formula_plan)
        receipt = apply_revision(source, read_inside, {**formula_plan, "inspectMissingBefore": True})
        self.assertEqual(receipt["changes"], [{"cell": "B2", "before": "=SUM(B1:B1)", "after": "=B1*2"}])
        self.assertEqual(load_workbook(read_inside)["部门统计"]["B2"].value, "=B1*2")
        self.assertEqual(load_workbook(source)["部门统计"]["B2"].value, "=SUM(B1:B1)")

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

    def test_recalculation_imports_only_matching_formula_caches(self):
        edited, computed, final = (self.root / name for name in ("编辑.xlsx", "计算.xlsx", "修订.xlsx"))
        book = Workbook()
        sheet = book.active
        sheet.title = "汇总"
        sheet["B1"], sheet["B2"], sheet["B3"] = 120, 80, 55
        sheet["C3"] = "=SUM(B1:B3)"
        sheet["C3"].number_format = "#,##0.00"
        sheet["C4"] = "=B1/B2"
        sheet["C5"] = "=B1/0"
        sheet["C6"] = '="通过"'
        sheet["C7"] = "=B1=B2"
        sheet["C8"] = "=B1-B1"
        book.create_sheet("交叉核对")["A1"] = "=汇总!C3*2"
        book.save(edited)

        # Stand in for the calculator and give it a formula and a value it must not copy.
        values = {
            "C3": ("n", "255"), "C4": ("n", "999"), "C5": ("e", "#DIV/0!"),
            "C6": ("str", "通过"), "C7": ("b", "0"), "C8": ("n", "0"), "A1": ("n", "510"),
        }
        with ZipFile(edited) as source, ZipFile(computed, "w") as output:
            for part in source.namelist():
                data = source.read(part)
                if part.startswith("xl/worksheets/sheet"):
                    root = etree.fromstring(data)
                    for cell in editor["worksheet_cells"](root).values():
                        formula = cell.find(editor["FORMULA"])
                        if formula is not None:
                            address = cell.get("r")
                            kind, value = values[address]
                            cell.set("t", kind)
                            cell.find(editor["VALUE"]).text = value
                            if address == "C4":
                                formula.text = "B1+B2"
                        elif cell.get("r") == "B1":
                            cell.find(editor["VALUE"]).text = "999"
                    data = etree.tostring(root)
                output.writestr(part, data)

        receipt = merge_formula_caches(edited, computed, final, "汇总", "C3:C8")
        self.assertEqual((receipt["verified"], receipt["unverified"], receipt["errors"]), (5, 1, 1))
        self.assertEqual(receipt["selectedResults"][0], {"cell": "C3", "status": "verified", "type": "n", "value": "255"})
        self.assertEqual(receipt["selectedResults"][1], {"cell": "C4", "status": "unverified"})
        formulas = load_workbook(final)
        values = load_workbook(final, data_only=True)
        self.assertEqual(formulas["汇总"]["C3"].value, "=SUM(B1:B3)")
        self.assertEqual(formulas["汇总"]["C3"].number_format, "#,##0.00")
        self.assertEqual(values["汇总"]["C3"].value, 255)
        self.assertEqual(values["汇总"]["B1"].value, 120)
        self.assertIsNone(values["汇总"]["C4"].value)
        self.assertEqual(formulas["汇总"]["C4"].value, "=B1/B2")
        self.assertEqual(values["汇总"]["C5"].data_type, "e")
        self.assertEqual(values["汇总"]["C6"].value, "通过")
        self.assertIs(values["汇总"]["C7"].value, False)
        self.assertEqual(values["汇总"]["C8"].value, 0)
        self.assertEqual(values["交叉核对"]["A1"].value, 510)
        self.verify_only_part_changed(edited, final, ["xl/worksheets/sheet1.xml", "xl/worksheets/sheet2.xml"])
        with self.assertRaises(ValueError):
            merge_formula_caches(edited, computed, final, "汇总", "C3")


if __name__ == "__main__":
    main()
