from pathlib import Path
from playwright.sync_api import sync_playwright, expect
import os
import re
import socket
import subprocess
import sys
import tempfile
import time
from urllib.request import urlopen

workspace = Path(__file__).resolve().parents[3]
installer = Path(sys.argv[1]).resolve(strict=True)
shots = Path(sys.argv[2]).resolve() if len(sys.argv) > 2 else None
with socket.socket() as listener:
    listener.bind(("127.0.0.1", 0))
    port = listener.getsockname()[1]
debug = f"http://127.0.0.1:{port}"
safe_env = {
    key: value for key, value in os.environ.items()
    if not re.search(r"key|token|secret|password|^DSH_|^NODE_OPTIONS$|^ELECTRON_RUN_AS_NODE$", key, re.I)
}
safe_env.update(DSH_PREVIEW_DEBUG_PORT=str(port), DSH_TELEMETRY_DISABLED="1",
                ZX_CODE_WORKBENCH_REPO=str(workspace.parent / "zhixun-server"))

with tempfile.TemporaryDirectory(prefix="dce-preview-acceptance-", dir=installer.parent) as profile:
    with tempfile.TemporaryFile(mode="w+b") as log:
        process = subprocess.Popen(
            ["node", "--import", "tsx", "apps/desktop/scripts/preview-pilot.ts",
             "--installer", str(installer), "--preview-root", profile],
            cwd=workspace, env=safe_env, stdin=subprocess.DEVNULL, stdout=log, stderr=log,
        )
        completed = False
        try:
            for _ in range(150):
                try:
                    with urlopen(debug + "/json/version", timeout=1) as ready:
                        if ready.status == 200:
                            break
                except OSError:
                    if process.poll() is not None:
                        raise RuntimeError("Installer preview stopped before opening its renderer.")
                    time.sleep(0.4)
            else:
                raise RuntimeError("Installer preview did not open its renderer.")
            with sync_playwright() as playwright:
                browser = playwright.chromium.connect_over_cdp(debug)
                panel = None
                for _ in range(110):
                    for context in browser.contexts:
                        for page in context.pages:
                            skip = page.locator("#preview-skip, #skip-key").first
                            if skip.is_visible():
                                skip.click(timeout=3000)
                            shortcut = page.get_by_text("代码知识工作台", exact=True).first
                            if shortcut.is_visible():
                                panel = page
                                break
                        if panel:
                            break
                    if panel:
                        break
                    time.sleep(0.4)
                assert panel, "The installed drawer did not expose the code workbench."
                panel.get_by_text("代码知识工作台", exact=True).first.click()
                expect(panel.get_by_role("button", name="员工配置怎么回退？")).to_be_visible(timeout=25000)
                panel.get_by_role("button", name="员工配置怎么回退？").click()
                expect(panel.locator(".ck-graph")).to_be_visible()
                expect(panel.locator(".ck-focus strong")).to_have_text("applyRollback")
                panel.get_by_label("深度").select_option("2")
                expect(panel.locator(".ck-graph-count")).to_contain_text("8 条调用")
                if shots:
                    shots.mkdir(parents=True, exist_ok=True)
                    panel.screenshot(path=shots / "code-workbench-desktop.png")
                panel.locator(".ck-citations").get_by_role("button", name="applyRollback", exact=False).click()
                expect(panel.locator(".ck-snippet")).to_contain_text("configuration-artifact-changed")
                panel.get_by_role("button", name="保存知识").click()
                panel.get_by_label("标题").fill("配置回退验收")
                panel.get_by_label("知识正文").fill("回退重新核对历史资源版本及内容摘要。")
                panel.get_by_role("button", name="保存", exact=True).click()
                expect(panel.get_by_role("heading", name="配置回退验收")).to_be_visible()
                panel.get_by_role("button", name="返回智询会话").click()
                expect(panel.locator(".ck-app")).to_have_count(0)
                expect(panel.locator("[data-composer-input]").first).to_be_visible()
                panel.get_by_text("代码知识工作台", exact=True).first.click()
                panel.get_by_role("button", name="员工配置怎么回退？").click()
                panel.get_by_role("button", name="在智询会话中追问").click()
                expect(panel.locator(".ck-app")).to_have_count(0)
                expect(panel.locator("[data-composer-input]").first).to_contain_text("员工配置怎么回退？")
                panel.close()
                completed = True
        finally:
            if process.poll() is None:
                try:
                    process.wait(timeout=10)
                except subprocess.TimeoutExpired:
                    log.seek(0)
                    started = re.search(rb"started with Electron PID (\d+)", log.read())
                    if started:
                        subprocess.run(["taskkill", "/PID", started.group(1).decode("ascii"), "/T", "/F"],
                                       capture_output=True, timeout=10, check=False)
                    process.wait(timeout=20)
            if not completed:
                log.seek(0)
                print(log.read().decode("utf-8", errors="replace")[-3500:], file=sys.stderr)

print("Installed desktop checks passed: drawer, index, graph, source, knowledge, and native conversation draft.")
