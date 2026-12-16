from pathlib import Path
from playwright.sync_api import sync_playwright, expect
import os
import subprocess
import sys
import tempfile

base = Path(__file__).resolve().parent.parent
artifacts = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else None

with tempfile.TemporaryDirectory(prefix="zx-code-browser-") as storage:
    preview = subprocess.Popen(
        ["node", "scripts/preview.mjs", "--test", "--storage", storage],
        cwd=base, stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True,
    )
    try:
        url = preview.stdout.readline().strip()
        assert url.startswith("http://127.0.0.1:"), url
        with sync_playwright() as playwright:
            cached = Path(os.environ["LOCALAPPDATA"]) / "ms-playwright/chromium_headless_shell-1217/chrome-headless-shell-win64/chrome-headless-shell.exe"
            browser = playwright.chromium.launch(executable_path=str(cached))
            try:
                page = browser.new_page(viewport={"width": 1440, "height": 900}, accept_downloads=True)
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.goto(url + "/?launcher=1")
                drawer = page.get_by_role("navigation", name="工作台")
                expect(drawer.get_by_role("button", name="代码知识工作台")).to_have_count(1)
                drawer.get_by_role("button", name="代码知识工作台").click()
                expect(page.get_by_role("heading", name="代码知识工作台")).to_be_visible()
                expect(page.get_by_role("button", name="员工配置怎么回退？")).to_be_visible()
                page.get_by_role("button", name="员工配置怎么回退？").click()
                expect(page.locator(".ck-citations")).to_contain_text("applyRollback")
                expect(page.locator(".ck-graph")).to_be_visible()
                page.get_by_label("深度").select_option("2")
                expect(page.get_by_role("status")).to_have_count(0)
                page.get_by_label("方向").select_option("downstream")
                expect(page.get_by_role("status")).to_have_count(0)
                if artifacts:
                    artifacts.mkdir(parents=True, exist_ok=True)
                    page.screenshot(path=artifacts / "code-workbench-light.png")
                page.get_by_role("button", name="深色主题").click()
                expect(page.locator("html")).to_have_attribute("data-theme", "dark")
                expect(page.locator(".ck-citation").first).to_have_css("background-color", "rgb(27, 36, 32)")
                if artifacts:
                    page.screenshot(path=artifacts / "code-workbench-dark.png")
                page.locator(".ck-graph").get_by_role("button", name="resolveProfile", exact=True).click()
                expect(page.locator(".ck-focus strong")).to_have_text("resolveProfile")
                page.get_by_role("button", name="放大图谱").click()
                expect(page.get_by_role("button", name="重置图谱比例")).to_have_text("120%")
                page.locator(".ck-citations").get_by_role("button", name="applyRollback", exact=False).click()
                expect(page.locator(".ck-snippet")).to_contain_text("applyRollback")
                page.get_by_role("button", name="保存知识").click()
                page.get_by_label("标题").fill("员工配置回退复核")
                page.get_by_label("知识正文").fill("保留审批后重新校验资源的源码依据。")
                page.get_by_role("button", name="保存", exact=True).click()
                expect(page.get_by_role("heading", name="员工配置回退复核")).to_be_visible()
                page.reload()
                page.get_by_role("navigation", name="工作台").get_by_role("button", name="代码知识工作台").click()
                page.get_by_role("navigation", name="项目知识").get_by_role("button", name="员工配置回退复核").click()
                expect(page.locator(".ck-note-text")).to_contain_text("重新校验资源")
                with page.expect_download() as download:
                    page.get_by_role("button", name="导出 Markdown").click()
                assert download.value.suggested_filename == "员工配置回退复核.md"
                for width in (1280, 900, 620, 375):
                    page.set_viewport_size({"width": width, "height": 820})
                    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
                if artifacts:
                    page.screenshot(path=artifacts / "code-workbench-narrow.png")
                page.get_by_role("button", name="返回智询会话").click()
                expect(page.get_by_role("heading", name="代码知识工作台")).to_have_count(0)
                assert not errors, errors
            finally:
                browser.close()
    finally:
        if preview.poll() is None:
            preview.communicate(input="stop\n", timeout=15)
print("Browser checks passed: drawer, server search, graph, themes, saved knowledge, download, narrow viewport.")
