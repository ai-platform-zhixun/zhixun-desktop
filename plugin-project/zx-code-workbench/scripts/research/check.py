"""Check the offline research page, using the existing local Chromium installation."""
import os
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

lab = Path(__file__).resolve().parents[6] / 'AI_Project_Dev' / 'RepoWiki-research'
page_path = lab / 'engine-comparison.html'
with sync_playwright() as pw:
    binary = Path(os.environ['LOCALAPPDATA']) / 'ms-playwright/chromium_headless_shell-1217/chrome-headless-shell-win64/chrome-headless-shell.exe'
    browser = pw.chromium.launch(executable_path=str(binary) if binary.exists() else None)
    try:
        page = browser.new_page(viewport={'width': 1500, 'height': 880})
        page.set_default_timeout(4000)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('request', lambda r: errors.append(r.url) if r.url.startswith(('https:', 'http:')) else None)
        page.goto(page_path.as_uri())
        expect(page.locator('.net-stats')).to_contain_text('2,414')
        page.screenshot(path=lab / 'preview' / 'comparison-original.png')
        sources = ['original', 'codegraph', 'gitnexus', 'typescript']
        assert page.locator('#source option').evaluate_all("items=>items.map(item=>item.value)") == sources
        page.get_by_role('button', name='查看 CodeGraph 实测').click()
        expect(page.locator('#source')).to_have_value('codegraph')
        for source in sources + ['gitnexus']:
            page.select_option('#source', source)
            expect(page.locator('canvas')).to_be_visible()
            if source == 'gitnexus':
                expect(page.locator('.net-stats')).to_contain_text('578')
                expect(page.locator('aside')).to_contain_text('MCP')
            if source == 'codegraph':
                expect(page.locator('.net-stats')).to_contain_text('344 对调用')
                expect(page.locator('aside h2')).to_contain_text('CodeGraph')
            if source != 'original':
                expect(page.locator('footer')).to_contain_text('sessionNavigation.ts:79')
                page.locator('summary').click()
                expect(page.locator('details')).to_contain_text('published.tsx')
                page.locator('summary').click()
            page.get_by_label('搜索图谱').fill('loadSessionWorkbench')
            page.locator('.net-results button').first.click()
            expect(page.locator('.net-info')).to_contain_text('loadSessionWorkbench')
            page.get_by_label('只看直接关联').click()
            page.get_by_label('放大').click()
            page.get_by_label('重置视野').click()
            page.locator('footer button').last.click()
            page.get_by_role('button',name='图例').click()
            expect(page.locator('.net-guide')).to_be_visible()
            page.get_by_role('button',name='图例').click()
            page.locator('footer button').first.click()
            page.get_by_label('切换主题').click()
            for width in [1500, 960, 390]:
                page.set_viewport_size({'width': width, 'height': 880})
                page.wait_for_timeout(180)
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
                if width == 1500 and source == 'gitnexus':
                    page.screenshot(path=lab / 'preview' / ('comparison-' + source + '.png'))
            page.set_viewport_size({'width': 1500, 'height': 880})
        assert not errors, errors
        print('PASS research view, data switching, search, navigation, themes, three widths, no HTTP(S)')
    finally:
        browser.close()
