"""Run only against the isolated preview on loopback, with synthetic data."""
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright

shots=Path('.work')
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='msedge')
    page=browser.new_page(viewport={'width':1380,'height':840})
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)[:180]))
    page.on('console',lambda m:print('console',m.text[:150],flush=True) if m.type=='error' else None)
    def snap(name):
        page.wait_for_timeout(600)
        page.screenshot(path=shots/(name+'.png'))
    def click(name):
        page.get_by_role('button',name=name).first.click(timeout=14000)
    def wait(name):
        page.get_by_text(name,exact=True).first.wait_for(timeout=45000)
    try:
        page.goto('http://127.0.0.1:4179/')
        page.locator('.zx-onto').wait_for(timeout=6000)
        page.wait_for_timeout(800)
        if page.get_by_text('换源').count():
            click('换源')
        else:
            snap('start')
        click('载入六表样本')
        wait('核对订单归属')
        snap('board')
        if '--live' in sys.argv:
            click('AI 归纳')
            click('开始归纳')
            wait('采纳为草稿')
            print('AI',page.locator('.zo-review').all_inner_texts(),flush=True)
            click('采纳为草稿')
            click('保存草稿')
            wait('核对订单归属')
            snap('ai')
            boxes=page.locator('.react-flow__node').evaluate_all('(nodes)=>nodes.map(n=>n.getBoundingClientRect().toJSON())')
            assert len(boxes)>1
            for i,a in enumerate(boxes):
                for b in boxes[i+1:]:
                    assert a['bottom']<=b['top'] or b['bottom']<=a['top'] or a['right']<=b['left'] or b['right']<=a['left'], 'overlap'
        click('核对订单归属')
        wait('订单凭证吻合')
        click('关闭')
        page.get_by_label('购买方关联到客户').select_option('id')
        click('保存草稿')
        click('核对订单归属')
        wait('金额合计正确，客户归属错误')
        click('关闭')
        page.reload()
        wait('核对订单归属')
        assert page.get_by_label('购买方关联到客户').input_value()=='id'
        page.emulate_media(color_scheme='dark')
        page.set_viewport_size({'width':950,'height':720})
        snap('dark')
        assert not errors,errors
        print('PASS preview')
    finally:
        print('errors',errors[:3])
        print(page.locator('body').inner_text()[:270])
        snap('last')
        browser.close()
