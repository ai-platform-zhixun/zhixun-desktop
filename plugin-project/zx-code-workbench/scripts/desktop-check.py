"""Drive the delivered Windows installer twice with an isolated local profile."""
from contextlib import contextmanager, suppress
from hashlib import file_digest
import json
import os
from pathlib import Path
import platform
import re
import socket
import subprocess
import sys
import tempfile
import time
from urllib.parse import urlsplit
from urllib.request import urlopen

from playwright.sync_api import Error, expect, sync_playwright
import psutil

sys.dont_write_bytecode = True
from graph_theme import check_theme


plugin = Path(__file__).resolve().parents[1]
workspace = plugin.parents[1]
projects = [workspace, (workspace.parent / "zhixun-server").resolve(strict=True)]
question = "从对话历史找回以前做的图，在哪里校验修订号？"
title = "历史作品修订号验收"
note = "读取结果的修订号需要和请求一致。"


def digest(file):
    with file.open("rb") as source:
        return file_digest(source, "sha256").hexdigest()


def capture(page, shots, name):
    if shots:
        page.locator(".ck-app").screenshot(path=shots / f"desktop-{name}.png", timeout=5000, animations="disabled")


class PreviewStopped(RuntimeError):
    pass


def find_workspace(playwright, process, endpoint):
    skipped = False
    for _ in range(150):
        if process.poll() is not None:
            raise PreviewStopped("Preview stopped before opening its renderer.")
        try:
            with urlopen(endpoint + "/json/list", timeout=1) as ready:
                targets = [tab["url"] for tab in json.load(ready) if tab["type"] == "page"]
        except OSError:
            targets = []
        # Electron destroys the welcome browser context, so attach to the new web contents separately.
        if any(url.startswith("dsh-app://app/") for url in targets):
            browser = playwright.chromium.connect_over_cdp(endpoint)
            page = next(p for c in browser.contexts for p in c.pages if p.url.startswith("dsh-app://app/"))
            page.locator(".dsh-wt_publishedDrawer").wait_for(timeout=45_000)
            return page
        if not skipped and any("/welcome.html" in url for url in targets):
            browser = playwright.chromium.connect_over_cdp(endpoint)
            welcome = next(p for c in browser.contexts for p in c.pages if "/welcome.html" in p.url)
            welcome.locator("#preview-skip:visible, #skip-key:visible").first.click(timeout=10_000)
            skipped = True
        time.sleep(0.4)
    raise TimeoutError("The installed workspace did not appear.")


def close_preview(process):
    try:
        return process.wait(timeout=15)
    except subprocess.TimeoutExpired:
        # A failed test can leave the welcome page open. Never kill by image name alone.
        for child in psutil.Process(process.pid).children():
            with suppress(psutil.NoSuchProcess):
                executable = Path(child.exe())
                if executable.name == "DCE SUPER HARNESS.exe" and executable.parent.name.startswith("DCE-Preview-"):
                    subprocess.run(["taskkill", "/PID", str(child.pid), "/T", "/F"],
                                   capture_output=True, timeout=15, check=False)
                    child.wait(timeout=10)
        return process.wait(timeout=40)


def wait_for_preview_slot():
    """Leave other pilot previews and their extraction directories alone."""
    for attempt in range(240):
        for process in psutil.process_iter(["name", "exe", "cmdline"]):
            attrs = process.info
            if attrs["name"] == "node.exe" and any(
                arg.endswith("preview-pilot.ts") for arg in attrs["cmdline"] or []
            ):
                break
            if (attrs["name"] == "DCE SUPER HARNESS.exe"
                    and Path(attrs["exe"] or "").parent.name.startswith("DCE-Preview-")):
                break
        else:
            return
        if attempt == 0:
            print("Waiting for another preview to exit.", flush=True)
        time.sleep(2)
    raise TimeoutError("Another preview is still active.")


@contextmanager
def preview(playwright, installer, sha, profile, storage, shots):
    wait_for_preview_slot()
    with socket.socket() as listener:
        listener.bind(("127.0.0.1", 0))
        port = listener.getsockname()[1]
    endpoint = f"http://127.0.0.1:{port}"
    env = {
        key: value for key, value in os.environ.items()
        if not re.search(r"key|token|secret|password|^GIT_CONFIG_|^DSH_|^ZX_CODE_WORKBENCH_|^NODE_OPTIONS$|^ELECTRON_RUN_AS_NODE$", key, re.I)
    }
    env.update(DSH_PREVIEW_DEBUG_PORT=str(port), DSH_TELEMETRY_DISABLED="1",
               ZHIXUN_MARKET_URL="http://127.0.0.1:1", ZX_CODE_WORKBENCH_STORAGE=storage,
               ZX_CODE_WORKBENCH_PROJECTS=json.dumps([str(Path(storage)/"sources"/p.name) for p in projects]))
    with tempfile.TemporaryFile(mode="w+b") as log:
        process = subprocess.Popen(
            ["node", "--import", "tsx", "apps/desktop/scripts/preview-pilot.ts",
             "--installer", str(installer), "--preview-root", profile],
            cwd=workspace, env=env, stdin=subprocess.DEVNULL, stdout=log, stderr=log,
        )
        page = None
        completed = False
        try:
            try:
                page = find_workspace(playwright, process, endpoint)
            except PreviewStopped as failure:
                log.seek(0)
                if "已有预览在运行" in log.read().decode("utf-8", errors="replace"):
                    raise PreviewStopped("已有预览在运行") from failure
                raise
            log.seek(0)
            assert sha in log.read().decode("utf-8", errors="replace").lower()
            page.set_default_timeout(15_000)
            external = []
            errors = []

            def observe(request):
                url = urlsplit(request.url)
                if url.scheme in {"http", "https"} and url.hostname not in {"127.0.0.1", "localhost", "::1"}:
                    external.append(url.scheme)

            page.on("request", observe)
            page.on("pageerror", lambda error: errors.append(error.name))
            yield page
            assert not external, f"Unexpected remote renderer requests: {len(external)}"
            assert not errors, errors
            completed = True
        finally:
            if page and not page.is_closed():
                with suppress(Error):
                    if not completed and page.locator(".ck-app").is_visible():
                        capture(page, shots, "failure")
                with suppress(Error):
                    page.close()
            status = close_preview(process)
            if not completed or status:
                log.seek(0)
                print(log.read().decode("utf-8", errors="replace")[-1800:], file=sys.stderr)
            if completed:
                assert status == 0, f"Preview exited with status {status}"


def ready(panel):
    expect(panel.locator(":scope > .ck-status[role=status]")).to_have_count(0, timeout=320_000)
    expect(panel.locator(":scope > .ck-error[role=alert]")).to_have_count(0)


def ensure_knowledge(panel, page=None, shots=None):
    ready(panel)
    expect(panel.locator(".cx-body")).to_be_visible(timeout=320_000)
    if panel.locator(".ck-board").is_visible() and panel.locator(".cx-mode").is_disabled():
        panel.locator(".cx-ai").click()
        expect(panel.locator(".ck-assistant [data-composer-input]").first).to_be_visible(timeout=30_000)
        panel.get_by_role("button", name="开始建设", exact=True).click()
        ready(panel)
        expect(panel.locator(".ck-checks")).to_contain_text("双向追溯")
        if page and shots:
            capture(page, shots, "native-build")
        panel.get_by_role("button", name="启用此版本").click()
        ready(panel)
        panel.get_by_role("button", name="使用", exact=True).click()
    ready(panel)
    if not panel.locator(".ck-assistant").is_visible():
        panel.locator(".cx-ai").click()


def open_workbench(page, shots=None):
    composer = page.locator("[data-composer-input][contenteditable=true]:visible").first
    if not composer.is_visible():
        page.get_by_role("button", name=re.compile("^(新建会话|New session)$", re.I)).first.click()
    expect(composer).to_be_visible()
    drawer = page.locator(".dsh-wt_publishedDrawer")
    entry = drawer.get_by_role("button", name=re.compile("代码知识工作台"))
    if not entry.is_visible():
        drawer.get_by_role("button", name=re.compile("^(工作台|Worktable)$")).click()
    expect(entry).to_have_count(1)
    started = time.monotonic()
    entry.click()
    panel = page.locator(".ck-app")
    expect(panel.locator(".cx-repos button")).to_have_count(2)
    if shots:
        capture(page,shots,"home")
    panel.locator(".cx-repos button").first.click()
    selector = panel.get_by_label("选择项目")
    expect(selector.locator("option")).to_have_count(3)
    expect(selector.locator("option:checked")).to_contain_text("zhixun-desktop")
    ensure_knowledge(panel, page, shots)
    expect(panel.locator(".cx-map, [role=alert]").first).to_be_visible(timeout=320_000)
    ready(panel)
    expect(panel.locator(".cx-map")).to_be_visible()
    print(panel.locator(".ck-index-stats summary").inner_text(), flush=True)
    print(f"PASS initial desktop graph in {time.monotonic() - started:.2f}s", flush=True)
    panel.get_by_role("button", name="项目问答", exact=True).click()
    return panel


def check_layout(page, panel, shots):
    surface = panel.locator(".cx-map")
    panel.get_by_role("button", name="收起侧栏").click()
    for theme in ("light", "dark"):
        page.emulate_media(color_scheme=theme)
        expect(surface).to_have_attribute("data-graph-theme",theme)
        for width, height in [(1920,1080),(1440,900),(1280,800),(900,820)]:
            page.set_viewport_size({"width":width,"height":height})
            page.evaluate("() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))")
            expect(surface).to_be_visible()
            assert panel.evaluate("el => el.scrollWidth <= el.clientWidth"), (theme,width)
            if width in {1440,900}:
                capture(page,shots,f"{theme}-{width}")
    page.set_viewport_size({"width":1440,"height":900})
    panel.locator(".cx-ai").click()
    capture(page,shots,"native-chat")
    page.emulate_media(color_scheme="light")
    print("PASS both themes and 1920, 1440, 1280, 900px renderer widths",flush=True)


def check_graph(page,panel):
    panel.get_by_role("button",name="过滤器").click()
    panel.get_by_label("深度").select_option("2")
    ready(panel)
    panel.get_by_label("方向").select_option("downstream")
    ready(panel)
    panel.get_by_role("button",name="顺序布局").click()
    view=panel.locator(".cx-map")
    expect(view).to_have_attribute("data-layout","sequence")
    def bitmap():
        page.wait_for_timeout(180)
        return view.evaluate("el=>el.toDataURL()")
    start=bitmap()
    bounds=view.bounding_box()
    page.mouse.move(bounds["x"]+12,bounds["y"]+12)
    page.mouse.down()
    page.mouse.move(bounds["x"]+72,bounds["y"]+60,steps=8)
    page.mouse.up()
    assert bitmap()!=start
    panel.get_by_role("button",name="放大",exact=True).click()
    assert bitmap()!=start
    panel.get_by_role("button",name="适应画布").click()
    assert bitmap()==start
    point=view.evaluate("""el=>{
        const c=el.getContext('2d'), pixels=c.getImageData(0,0,el.width,el.height).data
        for(let i=0;i<pixels.length;i+=4){
            if(Math.abs(pixels[i]-59)<4&&Math.abs(pixels[i+1]-130)<4&&Math.abs(pixels[i+2]-246)<4&&pixels[i+3]>=70){
                const x=(i/4%el.width)*el.clientWidth/el.width
                const y=Math.floor(i/4/el.width)*el.clientHeight/el.height
                if(y>60&&y<el.clientHeight-72&&x<el.clientWidth-64)return {x,y:y+3}
            }
        }
    }""")
    assert point
    view.click(position=point)
    ready(panel)
    expect(panel.locator(".ck-snippet")).to_be_visible()
    panel.locator(".ck-return").click()
    ready(panel)
    panel.get_by_role("button",name="浏览器",exact=True).click()
    panel.locator(".ck-citations button").first.click()
    ready(panel)
    expect(panel.locator(".ck-snippet")).to_contain_text("applyRollback")
    print("PASS downstream graph, depth, pan, zoom, reset, click and return",flush=True)


def first_run(page, shots):
    panel = open_workbench(page, shots)
    panel.locator(".ck-assistant").get_by_role("button", name="智询 AI", exact=True).click()
    expect(panel.locator(".ck-native [data-composer-input]").first).to_be_visible(timeout=30_000)
    check_layout(page, panel, shots)
    panel.get_by_role("button", name="项目问答", exact=True).click()
    panel.get_by_role("button", name="修改 loadSessionWorkbench 会影响哪些功能？").click()
    ready(panel)
    expect(panel.locator(".ck-impact-row").first).to_be_visible()
    panel.locator(".ck-impact-row").first.click()
    expect(panel.locator(".ck-trace button").last).to_have_text("loadSessionWorkbench")
    path = panel.locator(".ck-trace button").all_text_contents()
    for label in ("环形弦图", "星群网络", "影响涟漪"):
        button = panel.get_by_role("button", name=label, exact=True)
        button.click()
        expect(button).to_have_attribute("aria-pressed", "true")
        assert panel.locator(".ck-trace button").all_text_contents() == path
        expect(panel.locator(".ck-map button[data-path=true]")).to_have_count(len(path))
        surface = panel.locator(".ck-map-scroll")
        for theme in ("dark", "light"):
            page.emulate_media(color_scheme=theme)
            expect(surface).to_have_attribute("data-graph-theme", theme)
            check_theme(surface, theme)
            assert panel.locator(".ck-trace button").all_text_contents() == path
    print("PASS all layouts preserve the active impact chain", flush=True)
    expect(panel.locator(".ck-layer canvas").first).to_be_attached()
    capture(page, shots, "impact")
    panel.get_by_role("button", name="收起检查器", exact=True).click()
    panel.get_by_role("button", name="收起", exact=True).click()
    module_name = "plugin-project/zx-visual-workbench"
    panel.get_by_label("筛选模块").fill(module_name)
    module = panel.locator(".ck-module").first
    module.click()
    ready(panel)
    expect(module).to_have_attribute("aria-current", "true")
    expect(panel.locator(".ck-scope")).to_contain_text(module_name)
    panel.get_by_label("搜索代码").fill("loadSessionWorkbench")
    panel.get_by_role("button", name="检索", exact=True).click()
    ready(panel)
    expect(panel.locator(".ck-citations")).to_contain_text("loadSessionWorkbench")
    expect(panel.locator(".ck-scope")).to_contain_text(module_name)
    refs = panel.locator(".ck-citation small").all_text_contents()
    assert refs and all(ref.startswith(module_name + "/src/") for ref in refs)
    capture(page, shots, "module")
    panel.get_by_role("button", name="清除模块范围").click()
    expect(panel.locator(".ck-scope")).to_have_count(0)
    panel.get_by_role("button", name=question).click()
    ready(panel)
    expect(panel.locator(".ck-answer-text")).to_contain_text("loadSessionWorkbench")
    expect(panel.locator(".ck-citations")).to_contain_text("loadSessionWorkbench")
    capture(page, shots, "answer")
    panel.locator(".ck-citations").get_by_role("button", name=re.compile("loadSessionWorkbench")).click()
    expect(panel.locator(".ck-snippet")).to_contain_text("stored.revisionId !== revisionId")
    panel.get_by_role("button", name="保存知识").click()
    panel.get_by_label("标题").fill(title)
    panel.get_by_label("知识正文").fill(note)
    panel.get_by_role("button", name="保存", exact=True).click()
    expect(panel.get_by_role("heading", name=title)).to_be_visible()
    print("PASS desktop module, answer, revision comparison and saved knowledge", flush=True)
    panel.get_by_label("选择项目").select_option(index=1)
    ensure_knowledge(panel)
    panel.get_by_role("button", name="项目问答", exact=True).click()
    server = panel.get_by_role("button", name="员工配置怎么回退？")
    expect(server).to_be_visible(timeout=320_000)
    ready(panel)
    expect(panel.get_by_text(title)).to_have_count(0)
    server.click()
    expect(panel.locator(".ck-citations")).to_contain_text("applyRollback")
    ready(panel)
    check_graph(page, panel)
    capture(page, shots, "server")
    panel.get_by_role("button", name="修改影响", exact=True).click()
    ready(panel)
    expect(panel.locator(".ck-review")).to_contain_text("market-approvals.ts:148")
    panel.locator(".ck-review button").first.click()
    expect(panel.locator(".ck-line-hit")).to_contain_text("configuration.applyRollback")
    capture(page, shots, "review")
    panel.locator(".ck-return").click()
    ready(panel)
    panel.locator(".ck-citations").get_by_role("button", name=re.compile("applyRollback")).click()
    expect(panel.locator(".ck-snippet")).to_contain_text("configuration-artifact-changed")
    panel.locator(".cx-header [aria-label=设置]").click()
    panel.get_by_role("button", name="检查更新").click()
    ready(panel)
    expect(panel.locator(".ck-snippet")).to_contain_text("configuration-artifact-changed")
    panel.get_by_role("button", name="返回智询会话").click()
    expect(panel).to_have_count(0)
    expect(page.locator("[data-composer-input][contenteditable=true]:visible").first).to_be_visible()
    print("PASS server isolation, source, refresh and return", flush=True)


def second_run(page, shots):
    panel = open_workbench(page)
    panel.get_by_role("navigation", name="项目知识").get_by_role("button", name=title).click()
    expect(panel.locator(".ck-note-text")).to_contain_text(note)
    capture(page, shots, "reopened")
    panel.get_by_role("button", name="返回智询会话").click()
    expect(panel).to_have_count(0)
    panel = open_workbench(page)
    panel.get_by_role("button", name=question).click()
    ready(panel)
    panel.locator(".ck-assistant").get_by_role("button", name="智询 AI",exact=True).click()
    panel.get_by_text("查看将提供给 AI 的依据",exact=True).click()
    expect(panel.locator(".ck-context")).to_contain_text("调用链")
    panel.get_by_role("button", name="把当前依据填入草稿").click()
    draft = panel.locator("[data-composer-input][contenteditable=true]:visible").first
    expect(draft).to_contain_text(question)
    original = draft.element_handle()
    panel.locator(".cx-header [aria-label=设置]").click()
    panel.get_by_role("button", name="侧栏移到左侧").click()
    panel.get_by_role("button", name="收起侧栏").click()
    expect(panel.locator(".ck-assistant")).to_be_hidden()
    panel.locator(".cx-ai").click()
    panel.get_by_role("button", name="项目问答", exact=True).click()
    panel.locator(".ck-assistant").get_by_role("button", name="智询 AI", exact=True).click()
    expect(draft).to_contain_text(question)
    assert draft.evaluate("(el, old) => el === old", original)
    area = panel.locator(".ck-assistant").bounding_box()
    assert area["x"] < panel.locator(".cx-map").bounding_box()["x"]
    # The editable content can be taller than its scrollport. Its card and
    # controls must fit, and the final line must be reachable by scrolling.
    card = panel.locator(".ck-native [data-composer-card]:visible").first
    box = card.bounding_box()
    for axis, dimension in (("x","width"), ("y","height")):
        assert box[axis] >= area[axis] - 1, (box, area)
        assert box[axis] + box[dimension] <= area[axis] + area[dimension] + 1, (box, area)
    assert draft.evaluate("""el => {
        const port = el.closest('[data-input-scroll]')
        port.scrollTop = port.scrollHeight
        const fits = el.getBoundingClientRect().bottom <= port.getBoundingClientRect().bottom + 2
        port.scrollTop = 0
        return fits
    }""")
    capture(page, shots, "native-draft")
    page.emulate_media(color_scheme="dark")
    expect(panel.locator(".cx-map")).to_have_attribute("data-graph-theme", "dark")
    capture(page, shots, "native-draft-dark")
    page.emulate_media(color_scheme="light")
    before = draft.inner_text()
    panel.get_by_role("button", name="把当前依据填入草稿").click()
    expect(panel.locator(".ck-chat .ck-error")).to_contain_text("原草稿已保留")
    assert draft.inner_text() == before
    expect(draft).to_contain_text("sessionNavigation.ts:79")
    expect(draft).to_contain_text("调用链")
    expect(draft).not_to_contain_text("stored.revisionId !== revisionId")
    print("PASS persisted note after full restart and unsent native conversation draft", flush=True)


def main():
    installer = Path(sys.argv[1]).resolve(strict=True)
    shots = Path(sys.argv[2]).resolve() if len(sys.argv) > 2 else None
    if shots:
        shots.mkdir(parents=True, exist_ok=True)
    sha = digest(installer)
    print(platform.platform(), "Installer SHA256", sha, flush=True)
    with (tempfile.TemporaryDirectory(prefix="dce-preview-acceptance-", dir=installer.parent) as profile,
          tempfile.TemporaryDirectory(prefix="zx-code-storage-") as storage, sync_playwright() as playwright):
        subprocess.run(["node",str(plugin/"scripts/acceptance-source.mjs"),storage],check=True)
        for run in (first_run, second_run):
            # Another pilot may acquire the desktop lock during extraction.
            for attempt in range(3):
                try:
                    with preview(playwright, installer, sha, profile, storage, shots) as page:
                        run(page, shots)
                    break
                except PreviewStopped as failure:
                    if attempt == 2 or "已有预览在运行" not in str(failure):
                        raise
                    print("Desktop lock acquired elsewhere. Keeping the same isolated profile for retry.", flush=True)
                    time.sleep(2)
            assert digest(installer) == sha, "Installer changed during the test."
            snapshots = list(Path(storage).glob("*/current.json"))
            assert len(snapshots) == 2, "Missing or unexpected project snapshot."
            for snapshot in snapshots:
                meta = json.loads(snapshot.read_text(encoding="utf-8"))
                print(meta["name"], "generation", meta["generation"], flush=True)
    print("PASS both isolated Windows launches, zero external renderer requests and unchanged installer")


if __name__ == "__main__":
    main()
