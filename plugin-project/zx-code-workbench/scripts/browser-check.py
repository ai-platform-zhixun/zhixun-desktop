from pathlib import Path
from playwright.sync_api import sync_playwright, expect
import os
import subprocess
import sys
import tempfile
import json
import re
from hashlib import sha256

sys.dont_write_bytecode = True
from graph_theme import check_theme

base = Path(__file__).resolve().parent.parent
artifacts = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else None

with tempfile.TemporaryDirectory(prefix="zx-code-browser-") as storage:
    if "--reuse" in sys.argv[2:]:
        # Seed only generated data. Never copy a real user's notes into a browser test.
        knowledge = base.parents[3] / 'AI_Project_Dev' / 'knowledge'
        for repo in [base.parents[1],base.parents[1].parent/'zhixun-server']:
            project_id = sha256(str(repo.resolve()).encode()).hexdigest()
            folder = knowledge/project_id
            pointer = folder/'current.json'
            assert pointer.resolve() == pointer
            meta = json.loads(pointer.read_text(encoding='utf8'))
            assert meta['projectId']==project_id and re.fullmatch('[0-9a-f]{64}', meta['generation'])
            rel = Path('snapshots')/meta['generation']/'graph.json'
            assert (folder/rel).resolve() == folder/rel
            content = (folder/rel).read_bytes()
            assert sha256(content).hexdigest() == meta['sha256']
            output = Path(storage)/project_id
            (output/rel).parent.mkdir(parents=True)
            (output/rel).write_bytes(content)
            (output/'current.json').write_text(json.dumps(meta),encoding='utf8')
    if "--reuse" not in sys.argv[2:]:
        subprocess.run(["node","scripts/acceptance-source.mjs",storage],cwd=base,check=True)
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
                if "--software" in sys.argv[2:]:
                    page.add_init_script("""const context=HTMLCanvasElement.prototype.getContext
                        HTMLCanvasElement.prototype.getContext=function(kind,...params){
                          return kind.startsWith('webgl') ? null : context.call(this,kind,...params)
                        }""")
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.on("request", lambda req: errors.append(req.url) if not req.url.startswith(url + "/") else None)

                def ready(timeout=320_000):
                    expect(page.get_by_role("status")).to_have_count(0, timeout=timeout)
                    if page.get_by_role("alert").count():
                        raise AssertionError(page.get_by_role("alert").first.inner_text())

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
                def build_project(name):
                    ready()
                    page.get_by_role("button", name="建设", exact=True).click()
                    if "--reuse" not in sys.argv[2:]:
                        expect(page.get_by_role("button",name="使用",exact=True)).to_be_disabled()
                    page.get_by_role("button", name="开始建设", exact=True).click()
                    ready()
                    expect(page.locator(".ck-task")).to_have_count(7)
                    expect(page.get_by_role("button",name="启用此版本")).to_be_enabled()
                    expect(page.locator(".ck-checks")).to_contain_text("双向追溯")
                    capture(name+"-verified")
                    page.get_by_role("button", name="启用此版本", exact=True).click()
                    ready()
                    page.get_by_role("button", name="使用", exact=True).click()
                    ready()
                build_project("desktop")
                expect(page.locator(".ck-graph")).to_be_visible(timeout=320_000)
                page.get_by_role("button", name="Wiki", exact=True).click()
                expect(page.locator(".ck-wiki")).to_contain_text("loadSessionWorkbench")
                page.get_by_role("button", name="交给 Coding Agent", exact=True).click()
                ready()
                expect(page.get_by_label("任务上下文")).to_have_value(re.compile("索引 [a-f0-9]{64}"))
                copy = page.get_by_role("button",name="复制上下文",exact=True)
                assert copy.evaluate("el=>getComputedStyle(el).backgroundColor !== 'rgba(0, 0, 0, 0)'")
                task = page.get_by_label("任务上下文")
                text = task.input_value()
                assert "sessionNavigation.ts:79" in text and "上游文件" in text and "回归建议" in text
                assert "stored.revisionId !== revisionId" not in text
                capture("handoff")
                # Exercise copy without changing the developer's system clipboard.
                page.evaluate("""Object.defineProperty(navigator,'clipboard',{configurable:true,
                    value:{writeText:async (value)=>{window.copiedTask=value}}})""")
                task.fill(text + "\n仅评审，不写文件。")
                copy.click()
                assert page.evaluate("window.copiedTask") == task.input_value()
                page.evaluate("delete navigator.clipboard")
                page.get_by_role("button", name="关闭交接").click()
                page.get_by_role("button", name="调用图谱", exact=True).click()
                ready()
                expect(page.locator(".ck-map button[aria-current=false]").first).to_be_visible()
                print("renderer",page.locator(".ck-layer").get_attribute("data-renderer"),flush=True)
                if "--software" in sys.argv[2:]:
                    expect(page.locator(".ck-layer")).to_have_attribute("data-renderer","canvas")
                dock = page.locator(".ck-assistant")
                surface = page.locator(".ck-map-scroll")
                focus_id = page.locator(".ck-focus strong").inner_text()
                assert surface.bounding_box()["height"] >= .60 * page.locator(".ck-areas").bounding_box()["height"]
                assert dock.bounding_box()["x"] < surface.bounding_box()["x"]
                page.get_by_role("button",name="侧栏移到右侧").click()
                assert dock.bounding_box()["x"] > surface.bounding_box()["x"]
                width = surface.bounding_box()["width"]
                page.get_by_role("button",name="收起侧栏").click()
                expect(dock).to_be_hidden()
                assert surface.bounding_box()["width"] > width
                page.get_by_role("button",name="展开侧栏").click()
                page.get_by_role("button",name="侧栏移到左侧").click()
                expect(page.locator(".ck-focus strong")).to_have_text(focus_id)
                capture("desktop")
                page.get_by_role("button",name="Excel 和 PPT 的文件名怎么搜索？").click()
                ready()
                expect(page.locator(".ck-focus strong")).to_have_text("conversationHistory")
                expect(page.locator(".ck-answer-chain")).to_contain_text("match")
                page.get_by_role("button",name="Wiki",exact=True).click()
                expect(page.locator(".ck-wiki")).to_contain_text("保留 PPT")
                capture("office-wiki")
                page.get_by_role("button",name="修改影响",exact=True).click()
                ready()
                expect(page.locator(".ck-impact")).to_contain_text("Excel")
                page.get_by_role("navigation",name="项目知识").get_by_role("button",name="从会话历史找回数图").click()
                ready()
                page.get_by_role("button",name="收起",exact=True).click()
                surface = page.locator(".ck-map-scroll")
                check_theme(surface, "light")
                requests = []
                page.on("request", lambda req: requests.append(req.url) if req.method == "POST" else None)

                def layouts(names):
                    focus = page.locator(".ck-focus strong").inner_text()
                    initial = len(requests)
                    path = page.locator(".ck-trace button").all_text_contents()
                    for label, mode in names:
                        button = page.get_by_role("button", name=label, exact=True)
                        button.click()
                        expect(button).to_have_attribute("aria-pressed", "true")
                        expect(page.locator(".ck-map-scroll")).to_have_attribute("data-layout", mode)
                        expect(page.locator(".ck-focus strong")).to_have_text(focus)
                        paths = page.locator(".ck-map svg path[marker-end]")
                        assert paths.count() and paths.evaluate_all("els=>els.every(el=>/[QC]/i.test(el.getAttribute('d')))")
                        assert page.locator(".ck-trace button").all_text_contents() == path
                        if path:
                            expect(page.locator(".ck-map button[data-path=true]")).to_have_count(len(path))
                        if path:
                            transform = page.locator(".ck-map").evaluate("el => el.style.transform")
                            light = check_theme(surface, "light")
                            canvas = page.locator(".ck-layer > canvas")
                            original = canvas.evaluate("el => el.toDataURL()")
                            page.get_by_role("button", name="深色主题").click()
                            expect(surface).to_have_attribute("data-graph-theme","dark")
                            dark = check_theme(surface, "dark")
                            assert dark["edge"] != light["edge"]
                            assert dark["group"] != light["group"]
                            assert canvas.evaluate("(el, original) => el.toDataURL() !== original", original)
                            assert page.locator(".ck-map").evaluate("el => el.style.transform") == transform
                            assert page.locator(".ck-trace button").all_text_contents() == path
                            if artifacts:
                                page.locator(".ck-graph").screenshot(path=artifacts / f"impact-{mode}-dark.png")
                            page.get_by_role("button", name="浅色主题").click()
                            expect(surface).to_have_attribute("data-graph-theme","light")
                            check_theme(surface, "light")
                        if artifacts:
                            prefix = "impact" if path else "calls"
                            page.locator(".ck-graph").screenshot(path=artifacts / f"{prefix}-{mode}.png")
                    assert len(requests) == initial

                options = [("影响涟漪","ripple"),("环形弦图","chord"),("星群网络","cluster")]
                # An explicit light preference wins even when Windows uses dark mode.
                page.emulate_media(color_scheme="dark")
                check_theme(surface, "light")
                page.emulate_media(color_scheme="light")
                layouts(options)
                page.get_by_role("button",name="哪些模块之间耦合最多？",exact=True).click()
                ready()
                expect(page.locator(".ck-map-scroll")).to_have_attribute("data-layout","chord")
                expect(page.locator(".ck-answer-text")).to_contain_text("跨模块静态调用")
                expect(page.locator(".ck-map button[data-path=true]")).to_have_count(2)
                capture("coupling")
                page.get_by_role("button",name="收起",exact=True).click()
                page.get_by_role("button",name="从对话历史找回以前做的图，在哪里校验修订号？").click()
                ready()
                expect(page.locator(".ck-map-scroll")).to_have_attribute("data-layout","cluster")
                expect(page.locator(".ck-map button[data-path=true]")).to_have_count(2)
                capture("qa-cluster")
                page.get_by_role("button",name="跨文件依赖",exact=True).click()
                ready()
                expect(page.locator(".ck-map-scroll")).to_have_attribute("data-layout","chord")
                expect(page.locator(".ck-focus strong")).to_have_text("loadSessionWorkbench")
                page.get_by_role("button",name="分析影响",exact=True).click()
                ready()
                expect(page.locator(".ck-map-scroll")).to_have_attribute("data-layout","ripple")
                page.locator(".ck-impact-row").first.click()
                selected = page.locator(".ck-trace button").first.inner_text()
                expect(page.locator(".ck-answer-chain button").first).to_have_text(selected)
                capture("qa-ripple")
                page.get_by_role("button",name="保存知识",exact=True).click()
                note = page.get_by_label("知识正文").input_value()
                assert "调用链" in note and selected in note and "sessionNavigation.ts:79" in note
                page.get_by_role("button",name="取消",exact=True).click()
                page.get_by_role("button",name="解释功能",exact=True).click()
                ready()
                page.get_by_label("搜索代码").fill("谁调用它？")
                page.get_by_role("button",name="检索",exact=True).click()
                ready()
                expect(page.locator(".ck-answer-text")).to_contain_text("loadSessionWorkbench")
                selected = page.locator(".ck-answer-chain button").first.inner_text()
                page.locator(".ck-answer-chain button").first.click()
                ready()
                expect(page.locator(".ck-snippet")).to_be_visible()
                page.get_by_role("button",name="解释功能",exact=True).click()
                ready()
                expect(page.locator(".ck-focus strong")).to_have_text(selected)
                page.get_by_role("button",name="收起",exact=True).click()
                page.get_by_role("button",name="从对话历史找回以前做的图，在哪里校验修订号？").click()
                ready()
                expect(page.locator(".ck-map-scroll")).to_have_attribute("data-layout","cluster")
                page.get_by_role("button",name="收起",exact=True).click()
                page.get_by_role("button",name="修改影响",exact=True).click()
                ready()
                expect(page.locator(".ck-impact-row").first).to_be_visible()
                capture("impact")
                layouts(options[1:]+options[:1])
                with page.expect_download() as exported:
                    page.get_by_role("button",name="导出影响清单").click()
                assert exported.value.suggested_filename.endswith(".json")
                page.get_by_role("button",name="调用图谱",exact=True).click()
                page.get_by_role("button",name="扩大画布").click()
                expect(page.locator(".ck-expanded")).to_be_visible()
                page.get_by_role("button", name="放大图谱").click()
                page.get_by_label("图内定位").fill("loadSessionWorkbench")
                expect(page.locator(".ck-find button").first).to_be_visible()
                page.evaluate("document.documentElement.dataset.theme='dark'")
                expect(surface).to_have_attribute("data-graph-theme","dark")
                check_theme(surface, "dark")
                expect(page.get_by_role("button",name="重置图谱比例")).to_have_text("120%")
                expect(page.get_by_label("图内定位")).to_have_value("loadSessionWorkbench")
                page.evaluate("document.documentElement.dataset.theme='light'")
                expect(surface).to_have_attribute("data-graph-theme","light")
                page.get_by_role("button",name="重置图谱比例").click()
                page.keyboard.press("Escape")
                page.get_by_role("button",name="局部",exact=True).click()
                expect(page.get_by_role("button",name="全景",exact=True)).to_be_visible()
                page.get_by_role("button",name="全景",exact=True).click()
                page.get_by_label("图内定位").fill("loadSessionWorkbench")
                expect(page.locator(".ck-find button").first).to_be_visible()
                page.get_by_label("图内定位").fill("")
                page.get_by_role("button", name="修改 loadSessionWorkbench 会影响哪些功能？").click()
                ready()
                expect(page.locator(".ck-impact")).to_be_visible()
                expect(page.locator(".ck-answer-text")).to_contain_text("间接调用方")
                page.locator(".ck-impact-row").first.click()
                expect(page.locator(".ck-trace button").last).to_have_text("loadSessionWorkbench")
                page.get_by_role("button",name="调用图谱",exact=True).click()
                page.get_by_role("button",name="收起",exact=True).click()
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
                build_project("server")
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
                expect(page.locator(".ck-layer canvas").first).to_be_attached()
                page.get_by_role("button",name="修改影响",exact=True).click()
                ready()
                expect(page.locator(".ck-review")).to_contain_text("market-approvals.ts:148")
                page.locator(".ck-review button").first.click()
                expect(page.locator(".ck-line-hit")).to_contain_text("configuration.applyRollback")
                page.get_by_role("button", name="返回上个焦点").click()
                ready()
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
                page.get_by_role("button", name="检查更新").click()
                expect(page.get_by_role("alert")).to_contain_text("测试模拟索引更新失败")
                expect(page.locator(".ck-note-text")).to_contain_text("重新校验资源")
                capture("simulated-refresh-error")
                page.get_by_role("button", name="检查更新").click()
                ready()
                expect(page.get_by_role("button", name="员工配置回退复核")).to_be_visible()
                expect(page.locator(".ck-note-text")).to_contain_text("重新校验资源")
                expect(page.locator(".ck-snippet")).to_be_visible()
                page.get_by_role("button",name="调用图谱",exact=True).click()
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
