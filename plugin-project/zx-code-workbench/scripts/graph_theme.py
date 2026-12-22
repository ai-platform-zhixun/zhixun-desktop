"""Check the rendered graph rather than the shell's current theme name."""
import re


def luminance(rgb):
    channels = [int(value) / 255 for value in re.findall(r'\d+', rgb)[:3]]
    linear = [v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in channels]
    return sum(c * v for c, v in zip((.2126, .7152, .0722), linear, strict=True))


def check_theme(surface, theme):
    surface.page.evaluate("() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done())))")
    state = surface.evaluate("""el => {
        const css = selector => getComputedStyle(el.querySelector(selector))
        const pair = selector => [css(selector).color,css(selector).backgroundColor]
        const edge = el.querySelector('path[marker-end]')
        const node = el.querySelector('button[aria-current=false][data-path=false]')
        return {
            base:getComputedStyle(el).backgroundColor,
            edge:edge && getComputedStyle(edge).stroke,
            group:node && getComputedStyle(node).backgroundColor,
            labels:['.ck-key','.ck-find input','.ck-mode button','.ck-zoom button',
                'button[aria-current=true] span','button[aria-current=false] span'].map(pair)
        }
    }""")
    base = luminance(state['base'])
    assert base > .80 if theme == 'light' else base < .06, (theme, state['base'])
    for fg, bg in state['labels']:
        a,b = sorted([luminance(fg),luminance(bg)])
        assert (b+.05)/(a+.05) >= 4.5, (theme, fg, bg)
    for color in (state['edge'],state['group']):
        if color:
            a,b = sorted([luminance(color),base])
            assert (b+.05)/(a+.05) >= 3, (theme, color, state['base'])
    return state
