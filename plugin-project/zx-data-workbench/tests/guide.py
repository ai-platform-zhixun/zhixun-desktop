"""Browser acceptance on isolated synthetic projects. The caller starts the local preview."""
import argparse
from pathlib import Path
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument('--port',type=int,default=4180)
parser.add_argument('--live',action='store_true')
opts = parser.parse_args()
out = Path('.work')
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='msedge')
    page = browser.new_page(viewport={'width':1340,'height':810})
    page.set_default_timeout(10000)
    calls,errors=[],[]
    page.on('request',lambda r: calls.append(r.post_data_json['action']) if r.url.endswith('/api/zx-data-workbench/v1') else None)
    page.on('pageerror',lambda e: errors.append(str(e)))
    def button(label):
        return page.get_by_role('button',name=label,exact=True).first
    def see(label):
        page.get_by_text(label,exact=False).first.wait_for(timeout=50000)
    def shot(label):
        page.wait_for_timeout(400)
        page.screenshot(path=out/(label+'.png'))
    try:
        page.goto('http://127.0.0.1:'+str(opts.port))
        page.get_by_role('heading',name='从数据表建立业务本体').wait_for()
        assert '购买方' in page.locator('main').inner_text()
        assert 'AI' in page.locator('main').inner_text()
        shot('guide-home')
        button('载入六表样本').click()
        see('核对订单归属')
        assert 'infer' not in calls
        if opts.live:
            see('尚未调用 AI')
            button('AI 归纳').click()
            see('不会发送业务行')
            assert 'infer' not in calls
            shot('guide-confirm')
            # Simulate an invalid model answer before retrying on the real sample.
            endpoint = '**/api/zx-data-workbench/v1'
            def rejected(route):
                assert route.request.post_data_json['action'] == 'infer'
                route.fulfill(status=400, json={'error':'模型返回的表、字段或格式未通过检查，已保留原稿。'})
            page.route(endpoint, rejected, times=1)
            button('开始归纳').click()
            see('已保留原稿')
            assert not button('采纳为草稿').count() and 'save' not in calls
            button('开始归纳').click()
            button('采纳为草稿').or_(page.get_by_role('alert')).first.wait_for(timeout=100000)
            if page.get_by_role('alert').count() and not button('采纳为草稿').count():
                raise AssertionError(page.get_by_role('alert').first.inner_text())
            assert calls.count('infer')==2  # First intercepted locally, second live.
            see('当前草稿')
            shot('guide-review')
            button('保留原稿').click()
            assert 'save' not in calls
            button('查看 AI 建议').click()
            button('采纳为草稿').click()
            button('撤回采纳').click()
            assert 'save' not in calls
            button('查看 AI 建议').click()
            button('采纳为草稿').click()
            button('保存草稿').click()
            see('已保存')
            button('核对订单归属').click()
            see('订单凭证吻合')
            button('关闭').click()
            page.reload()
            see('已采纳 AI 建议')
            shot('guide-saved')
        else:
            see('未连接模型')
            button('手工整理').click()
            assert page.get_by_label('业务名称').first.evaluate('(e)=>document.activeElement===e')
            page.get_by_label('业务名称').fill('分摊事件')
            button('保存草稿').click()
            see('已保存')
            assert 'infer' not in calls
        button('使用指南').click()
        see('购买方')
        page.emulate_media(color_scheme='dark')
        page.set_viewport_size({'width':800,'height':670})
        shot('guide-dark')
        assert not errors,errors
        print('PASS',calls)
    finally:
        browser.close()
