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
                page.on("request", lambda req: errors.append(req.url) if not req.url.startswith(url + "/") else None)

                def ready(timeout=180_000):
                    expect(page.get_by_role("status")).to_have_count(0, timeout=timeout)
                    expect(page.get_by_role("alert")).to_have_count(0)

                def capture(name):
                    if artifacts:
                        artifacts.mkdir(parents=True, exist_ok=True)
                        page.locator(".ck-app").evaluate(
                            "el => Promise.allSettled(el.getAnimations({subtree:true}).map(a => a.finished))"
                        )
                        page.screenshot(path=artifacts / f"code-workbench-{name}.png")

                page.goto(url + "/?launcher=1")
                drawer = page.get_by_role("navigation", name="工作台")
                expect(drawer.get_by_role("button", name="代码知识工作台")).to_have_count(1)
                drawer.get_by_role("button", name="代码知识工作台").click()
                expect(page.get_by_role("heading", name="代码知识工作台")).to_be_visible()
                projects = page.get_by_label("选择项目")
                expect(projects.locator("option")).to_have_count(2)
                expect(page.locator(".ck-graph")).to_be_visible(timeout=180_000)
                ready()
                expect(page.locator(".ck-map button[aria-current=false]").first).to_be_visible()
                capture("desktop")
                module_name = "plugin-project/zx-visual-workbench"
                page.get_by_label("筛选模块").fill(module_name)
                module = page.locator(".ck-module").first
                module.click()
                ready()
                expect(module).to_have_attribute("aria-current", "true")
                expect(page.locator(".ck-scope")).to_contain_text(module_name)
                page.get_by_label("搜索代码").fill("loadSessionWorkbench")

                def is_search(request):
                    return request.method == "POST" and request.post_data_json.get("action") == "search"

                with page.expect_request(is_search) as scoped:
                    page.get_by_role("button", name="检索", exact=True).click()
                assert scoped.value.post_data_json["module"] == module_name
                ready()
                expect(page.locator(".ck-focus strong")).to_have_text("loadSessionWorkbench")
                expect(page.locator(".ck-scope")).to_contain_text(module_name)
                expect(module).to_have_attribute("aria-current", "true")
                paths = page.locator(".ck-citation small").all_text_contents()
                assert paths and all(path.startswith(module_name + "/src/") for path in paths), paths
                capture("module")
                page.get_by_role("button", name="清除模块范围").click()
                expect(page.locator(".ck-scope")).to_have_count(0)
                with page.expect_request(is_search) as global_search:
                    page.get_by_role("button", name="从对话历史找回以前做的图，在哪里校验修订号？").click()
                assert "module" not in global_search.value.post_data_json
                ready()
                expect(page.locator(".ck-answer-text")).to_contain_text("loadSessionWorkbench")
                expect(page.locator(".ck-focus strong")).to_have_text("loadSessionWorkbench")
                page.locator(".ck-citation").first.click()
                expect(page.locator(".ck-snippet")).to_contain_text("stored.revisionId !== revisionId")
                capture("source")
                page.get_by_role("button", name="保存知识").click()
                page.get_by_label("知识正文").fill("仅在桌面项目保留本段草稿。")
                projects.select_option(index=1)
                expect(page.get_by_label("知识正文")).to_have_count(0)
                expect(page.get_by_role("button", name="员工配置怎么回退？")).to_be_visible(timeout=60_000)
                ready()
                page.get_by_role("button", name="员工配置怎么回退？").click()
                ready()
                expect(page.locator(".ck-citations")).to_contain_text("applyRollback")
                expect(page.locator(".ck-graph")).to_be_visible()
                page.get_by_label("深度").select_option("2")
                expect(page.get_by_role("status")).to_have_count(0)
                page.get_by_label("方向").select_option("downstream")
                expect(page.get_by_role("status")).to_have_count(0)
                capture("light")
                view = page.locator(".ck-map-scroll")
                origin = page.locator(".ck-map button[aria-current=true]")
                before = origin.bounding_box()
                bounds = view.bounding_box()
                page.mouse.move(bounds["x"] + 12, bounds["y"] + 12)
                page.mouse.down()
                page.mouse.move(bounds["x"] + 72, bounds["y"] + 60, steps=8)
                page.mouse.up()
                assert origin.bounding_box()["x"] > before["x"] + 50
                page.get_by_role("button", name="重置图谱比例").click()
                assert abs(origin.bounding_box()["x"] - before["x"]) < 1
                light_color = view.evaluate("node => getComputedStyle(node).backgroundColor")
                page.get_by_role("button", name="深色主题").click()
                expect(page.locator("html")).to_have_attribute("data-theme", "dark")
                assert view.evaluate("node => getComputedStyle(node).backgroundColor") != light_color
                expect(page.locator(".ck-map button[aria-current=false]").first).to_have_css(
                    "background-color", "rgb(27, 36, 32)"
                )
                capture("dark")
                page.locator(".ck-graph").get_by_role("button", name="historical", exact=True).click()
                expect(page.locator(".ck-focus strong")).to_have_text("historical")
                page.get_by_role("button", name="返回上个焦点").click()
                expect(page.locator(".ck-focus strong")).to_have_text("applyRollback")
                ready()
                page.get_by_role("button", name="放大图谱").click()
                expect(page.get_by_role("button", name="重置图谱比例")).to_have_text("120%")
                page.locator(".ck-citations").get_by_role("button", name="applyRollback", exact=False).click()
                expect(page.locator(".ck-snippet")).to_contain_text("applyRollback")
                page.get_by_role("button", name="保存知识").click()
                page.get_by_label("标题").fill("员工配置回退复核")
                page.get_by_label("知识正文").fill("保留审批后重新校验资源的源码依据。")
                page.get_by_role("button", name="保存", exact=True).click()
                expect(page.get_by_role("heading", name="员工配置回退复核")).to_be_visible()
                projects.select_option(index=0)
                ready()
                expect(page.get_by_label("知识正文")).to_have_value("仅在桌面项目保留本段草稿。")
                expect(page.get_by_role("button", name="员工配置回退复核")).to_have_count(0)
                page.get_by_role("button", name="取消", exact=True).click()
                page.reload()
                page.get_by_role("navigation", name="工作台").get_by_role("button", name="代码知识工作台").click()
                projects.select_option(index=1)
                page.get_by_role("navigation", name="项目知识").get_by_role("button", name="员工配置回退复核").click()
                expect(page.locator(".ck-note-text")).to_contain_text("重新校验资源")
                with page.expect_download() as download:
                    page.get_by_role("button", name="导出 Markdown").click()
                assert download.value.suggested_filename == "员工配置回退复核.md"
                ready()
                page.route("**/api/zx-code-workbench", lambda route: route.fulfill(
                    status=503, json={"error": "测试模拟索引更新失败"}
                ), times=1)
                page.get_by_role("button", name="更新索引").click()
                expect(page.get_by_role("alert")).to_contain_text("测试模拟索引更新失败")
                expect(page.locator(".ck-note-text")).to_contain_text("重新校验资源")
                capture("simulated-refresh-error")
                page.get_by_role("button", name="更新索引").click()
                ready()
                expect(page.get_by_role("button", name="员工配置回退复核")).to_be_visible()
                for width in (1280, 1000, 900, 620, 375):
                    page.set_viewport_size({"width": width, "height": 820})
                    page.evaluate("() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done())))")
                    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
                    assert page.locator(".ck-app").evaluate("node => node.scrollWidth <= node.clientWidth"), width
                    expect(page.locator(".ck-graph")).to_be_visible()
                    bounds = view.bounding_box()
                    center = origin.bounding_box()
                    assert bounds["x"] <= center["x"] <= bounds["x"] + bounds["width"] - center["width"], width
                    if width == 375:
                        capture("narrow")
                        view.scroll_into_view_if_needed()
                        capture("narrow-graph")
                page.get_by_label("搜索代码").fill("zxneverpresent93c110")
                page.get_by_role("button", name="检索", exact=True).click()
                ready()
                expect(page.locator(".ck-answer-text")).to_contain_text("未找到依据")
                expect(page.locator(".ck-map")).to_have_count(0)
                capture("no-match")
                page.get_by_role("button", name="返回智询会话").click()
                expect(page.get_by_role("heading", name="代码知识工作台")).to_have_count(0)
                assert not errors, errors
            finally:
                browser.close()
    finally:
        if preview.poll() is None:
            try:
                preview.communicate(input="stop\n", timeout=60)
            except subprocess.TimeoutExpired:
                preview.kill()
                preview.communicate()
                raise
print("Browser checks passed: projects, modules, answers, graph navigation, themes, notes, refresh, narrow viewport.")
