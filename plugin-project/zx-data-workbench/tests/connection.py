"""Edge acceptance. Run against an empty isolated synthetic preview only."""
import argparse
from pathlib import Path
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument('--port', required=True, type=int)
parser.add_argument('--live', action='store_true')
parser.add_argument('--resume', action='store_true', help='Resume the isolated sample after a rejected inference')
opts = parser.parse_args()
out = Path('.work')
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='msedge')
    page = browser.new_page(viewport={'width': 1250, 'height': 800})
    page.set_default_timeout(15000)
    calls, errors = [], []
    page.on('request', lambda r: calls.append(r.post_data_json['action']) if r.url.endswith('/api/zx-data-workbench/v1') else None)
    page.on('pageerror', lambda e: errors.append(str(e)))
    def btn(label):
        return page.get_by_role('button', name=label, exact=True).first
    def check(label):
        return page.get_by_text(label, exact=False).first
    def capture(label):
        page.wait_for_timeout(200)
        page.screenshot(path=out/('connect-'+label+'.png'))
    def expect_success(locator):
        alert = page.get_by_role('alert').first
        locator.or_(alert).first.wait_for(timeout=100000)
        if not locator.is_visible():
            raise AssertionError(alert.inner_text())
    try:
        page.goto('http://127.0.0.1:'+str(opts.port))
        if opts.resume:
            assert opts.live
            check('已确认的业务规则').wait_for()
        else:
            btn('连接 PostgreSQL').click()
            page.get_by_label('数据库', exact=True).fill('demo')
            page.get_by_label('只读用户名').fill('readonly')
            page.get_by_label('密码',exact=True).fill('test-only')
            capture('form')
            assert calls == ['load']
            btn('关闭').click()
            page.get_by_role('button',name='体验 AI 选表').click()
            btn('查看可用表').click()
            check('6 张可用表').wait_for()
            assert calls == ['load','sampleNames']
            if opts.live:
                btn('请 AI 推荐').click()
                expect_success(btn('重新选范围'))
                capture('suggest')
                if btn('是，加入相关表').is_visible():
                    btn('否，只选核心表').click()
                    core = page.locator('.zo-tablelist input:checked').count()
                    btn('是，加入相关表').click()
                    assert page.locator('.zo-tablelist input:checked').count() > core
                    btn('否，只选核心表').click()
                assert calls == ['load','sampleNames','advise']
            else:
                assert not btn('请 AI 推荐').count()
                btn('清空选择').click()
                assert not btn('导入所选表').is_enabled()
                for name in ['orders','customers']:
                    page.get_by_label(name,exact=True).check()
            btn('导入所选表').click()
            expect_success(check('按客户核对订单金额'))
            capture('start')
            if opts.live:
                btn('请 AI 找疑点').click()
                assert calls[-1]=='sample'
                btn('请助手提问').click()
                expect_success(page.locator('.zo-option').first)
                capture('question')
                page.locator('.zo-option').first.click()
                check('已确认的业务规则').wait_for()
                page.reload()
                check('已确认的业务规则').wait_for()
        if opts.live:
            btn('AI 归纳').click()
            check('将发送已确认的回答').wait_for()
            capture('context')
            btn('开始归纳').click()
            expect_success(btn('采纳为草稿'))
            btn('采纳为草稿').click()
            btn('保存草稿').click()
            check('已保存').wait_for()
            page.reload()
            check('已确认的业务规则').wait_for()
            btn('撤销这条回答').click()
            btn('请 AI 找疑点').wait_for()
        else:
            assert 'advise' not in calls
            page.reload()
            check('按客户核对订单金额').wait_for()
            btn('换源').click()
            btn('连接 PostgreSQL').click()
            page.emulate_media(color_scheme='dark')
            page.set_viewport_size({'width':800,'height':670})
            assert not page.get_by_label('密码',exact=True).input_value()
            capture('dark')
        assert not errors,errors
        print('PASS',calls)
    finally:
        browser.close()
