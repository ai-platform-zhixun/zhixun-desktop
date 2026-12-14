"""Exercise the packaged Office libraries with local, synthetic Chinese data."""

import unittest
from pathlib import Path
from tempfile import TemporaryDirectory

from docx import Document
from openpyxl import Workbook, load_workbook
from pptx import Presentation


class OfficeRoundTrip(unittest.TestCase):
    def test_weekly_report(self) -> None:
        with TemporaryDirectory(prefix="zhixun-office-") as temp:
            root = Path(temp)
            title = "本周办公事项汇总"
            rows = [("会议材料", 3), ("项目简报", 2)]
            sheet_path = root / "事项台账.xlsx"
            workbook = Workbook()
            sheet = workbook.active
            sheet.title = "已完成事项"
            sheet.append(["事项", "份数"])
            for row in rows:
                sheet.append(row)
            sheet.append(["合计", "=SUM(B2:B3)"])
            workbook.save(sheet_path)
            workbook.close()

            check = load_workbook(sheet_path, read_only=True)
            try:
                actual = list(check["已完成事项"].values)
                self.assertEqual(actual[1:3], rows)
                self.assertEqual(actual[-1], ("合计", "=SUM(B2:B3)"))
                total = sum(row[1] for row in actual[1:3])
            finally:
                check.close()

            summary = f"本周完成材料 {total} 份。"
            report_path = root / "周报.docx"
            report = Document()
            report.add_heading(title, 0)
            report.add_paragraph(summary)
            report.save(report_path)
            saved = Document(report_path)
            self.assertEqual([p.text for p in saved.paragraphs], [title, "本周完成材料 5 份。"])

            slides_path = root / "周会汇报.pptx"
            presentation = Presentation()
            slide = presentation.slides.add_slide(presentation.slide_layouts[0])
            slide.shapes.title.text = saved.paragraphs[0].text
            slide.placeholders[1].text = saved.paragraphs[1].text
            presentation.save(slides_path)
            reopened = Presentation(slides_path).slides[0]
            self.assertEqual(reopened.shapes.title.text, title)
            self.assertEqual(reopened.placeholders[1].text, "本周完成材料 5 份。")


if __name__ == "__main__":
    unittest.main()
