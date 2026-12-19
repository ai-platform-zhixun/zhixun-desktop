"""Run on generated local impact pages with cached Chromium."""
import json
import os
from pathlib import Path
from time import monotonic
from playwright.sync_api import expect, sync_playwright

lab=Path(__file__).resolve().parents[6]/'AI_Project_Dev'/'RepoWiki-research'
binary=Path(os.environ['LOCALAPPDATA'])/'ms-playwright/chromium_headless_shell-1217/chrome-headless-shell-win64/chrome-headless-shell.exe'
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=str(binary) if binary.exists() else None,args=['--enable-unsafe-swiftshader'])
    try:
        page=browser.new_page(viewport={'width':1500,'height':900})
        errors=[]
        page.on('request',lambda r: errors.append(r.url) if r.url.startswith(('https:','http:')) else None)
        page.on('pageerror',lambda e: errors.append(str(e)))
        page.on('console',lambda m: errors.append(m.text[:140]) if m.type=='error' else None)
        page.set_default_timeout(6000)
        start=monotonic()
        page.goto((lab/'impact.html').as_uri())
        page.locator('canvas.sigma-nodes').wait_for(timeout=16000)
        expect(page.locator('.fallback')).to_have_count(0)
        print('Ready seconds',round(monotonic()-start,3),page.locator('.summary').inner_text(),page.locator('.mapinfo').inner_text())
        page.wait_for_timeout(700)
        page.screenshot(path=lab/'preview/impact-desktop.png')
        expect(page.locator('.tools')).to_contain_text('loadSessionWorkbench')
        expect(page.locator('.summary')).to_contain_text('7 个直接调用')
        page.locator('.results button').last.click()
        expect(page.locator('.path button')).to_have_count(4)
        page.wait_for_timeout(350)
        page.locator('article').screenshot(path=lab/'preview/impact-path.png')
        print(page.locator('.path').inner_text())
        page.get_by_text('以此为焦点').click()
        expect(page.locator('.tools')).to_contain_text('ProjectsPage')
        expect(page.locator('canvas.sigma-nodes')).to_be_visible()
        page.get_by_label('上个焦点').click()
        expect(page.locator('.tools')).to_contain_text('loadSessionWorkbench')
        page.get_by_label('追溯深度').select_option('1')
        expect(page.locator('.summary')).to_contain_text('0 个间接调用')
        page.get_by_label('追溯深度').select_option('0')
        expect(page.locator('.summary')).to_contain_text('8 个间接调用')
        for action in ['放大','缩小','复位','切换大图','切换大图','切换主题']:
            page.get_by_label(action,exact=True).click()
        with page.expect_download() as event:
            page.locator('.export').click()
        report=json.loads(event.value.path().read_bytes())
        assert len(report['upstream'])==15
        assert len(report['downstream'])==4
        event.value.delete()
        page.get_by_label('定位符号').fill('readWorkbenchReceipt')
        page.locator('.matches button').first.click()
        expect(page.locator('.tools')).to_contain_text('readWorkbenchReceipt')
        page.get_by_label('项目').select_option('server')
        page.locator('.notice').click()
        page.locator('.results button').first.click()
        expect(page.locator('.location')).to_contain_text('market-approvals.ts:148')
        for width in [1440,960,390]:
            page.set_viewport_size({'width':width,'height':878})
            page.wait_for_timeout(450)
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            if width==1440:page.screenshot(path=lab/'preview/impact-server.png')
        assert not errors,errors
        assert not page.locator('.fallback').count()
        print('PASS WebGL, navigation, depth, source path, export, project switch, missing target, layouts, no HTTP requests')
    finally:
        browser.close()
