"""Exercise the desktop workbook reader against authorized, synthetic snapshots."""
import hashlib
import runpy
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from zipfile import ZipFile

from lxml import etree
from openpyxl import Workbook

reader = runpy.run_path(str(Path(__file__).parents[1] / "resources/office-reader/query-workbook.py"))
query = reader["summarize"]


class WorkbookQuery(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.source = self.root / "source.xlsx"
        self.calc = self.root / "calc.xlsx"
        self.out = self.root / "report.csv"
        self.make(self.source, "80")

    def make(self, path, amount, formula="=B2*20", kind="n", manual=False):
        book = Workbook()
        sheet = book.active
        sheet.title = "报送"
        sheet.append(["部门", "数量", "金额"])
        sheet.append(["一部", 6, formula])
        if "明细!" in formula:
            detail = book.create_sheet("明细")
            detail.append(["编号", "单价"])
            detail.append(["X", 20])
        if manual:
            book.calculation.calcMode = "manual"
        seed = self.root / "seed.xlsx"
        book.save(seed)
        with ZipFile(seed) as original, ZipFile(path, "w") as out:
            for item in original.infolist():
                data = original.read(item)
                if item.filename == "xl/worksheets/sheet1.xml":
                    root = etree.fromstring(data)
                    cell = root.find(".//{*}c[@r='C2']")
                    cell.set("t", kind)
                    cell.find("{*}v").text = amount
                    data = etree.tostring(root)
                out.writestr(item, data)

    def ask(self, sql='SELECT SUM("金额") FROM records', calculated=None, export=None, scope=None):
        before = hashlib.sha256(self.source.read_bytes()).digest()
        try:
            return query(SimpleNamespace(source=self.source, header_row=1, scope_file=scope,
                                         calculated=calculated, query=sql, export=export))
        finally:
            self.assertEqual(before, hashlib.sha256(self.source.read_bytes()).digest())

    def test_stale_missing_and_present_caches_need_evidence(self):
        for value in ("80", None, "120", "0"):
            self.make(self.source, value)
            report = self.ask(export=self.out)
            self.assertNotIn("rows", report)
            self.assertEqual(report["formulaCheck"]["status"], "needsRecalculation")
            self.assertIn("报送!C2", report["formulaCheck"]["locations"])
            self.assertFalse(self.out.exists())

    def test_constant_reads_and_filtering(self):
        self.assertEqual(self.ask("SELECT 数量 FROM records")["rows"], [(6,)])
        scope = self.root / "filter.json"
        scope.write_text('[{"column":"金额","value":80}]', encoding="utf8")
        self.assertNotIn("rows", self.ask("SELECT 数量 FROM records", scope=scope))
        self.assertNotIn("rows", self.ask("SELECT 数量 FROM records WHERE 金额=80"))

    def test_recalculated_copy_only(self):
        self.make(self.calc, "120")
        report = self.ask(calculated=self.calc, export=self.out)
        self.assertEqual(report["rows"], [(120,)])
        self.assertEqual(report["formulaCheck"]["status"], "verified")
        self.assertTrue(self.out.exists())

    def test_no_results_from_error_or_changed_formula(self):
        for amount, formula, kind in [("120", "=B2*30", "n"), (None, "=B2*20", "n"), ("#REF!", "=B2*20", "e")]:
            self.make(self.calc, amount, formula, kind)
            report = self.ask(calculated=self.calc, export=self.out)
            self.assertNotIn("rows", report)
            self.assertEqual(report["formulaCheck"]["status"], "blocked")
            self.assertFalse(self.out.exists())

    def test_zero_empty_and_cross_sheet(self):
        for formula, value, kind, expected in [
            ("=B2-B2", "0", "n", 0),
            ('=IF(B2>0,"",1)', "", "str", None),
            ("=B2*明细!B2", "120", "n", 120),
        ]:
            with self.subTest(formula=formula):
                self.make(self.source, "80", formula)
                self.make(self.calc, value, formula, kind)
                report = self.ask('SELECT 金额 FROM records WHERE _sheet=\'报送\'', calculated=self.calc)
                self.assertEqual(report["formulaCheck"]["status"], "verified")
                self.assertEqual(report["rows"], [(expected,)])

    def test_unsupported_and_division_error_never_export(self):
        for formula, error in [("=B2/0", "#DIV/0!"), ("=_xlfn.UNKNOWN(B2)", "#NAME?")]:
            self.make(self.source, "80", formula)
            self.make(self.calc, error, formula, "e")
            report = self.ask(calculated=self.calc, export=self.out)
            self.assertEqual(report["formulaCheck"]["status"], "blocked")
            self.assertNotIn("rows", report)
            self.assertFalse(self.out.exists())

    def test_manual_and_external_references(self):
        for formula, manual in [("=B2*20", True), ("='[1]Data'!B2", False)]:
            self.make(self.source, "80", formula, manual=manual)
            report = self.ask()
            self.assertNotIn("rows", report)
            self.assertEqual(report["formulaCheck"]["status"], "blocked")


if __name__ == "__main__":
    unittest.main()
