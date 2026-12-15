"""Draws the brand pictures: the horseshoe of flags (hall.svg), the browser icons and the link preview.
Run: python3 test/art.py   (needs Playwright and Pillow)"""
import io, math, re
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
pub = Path(__file__).parent.parent / 'public'
body = lambda t: re.search(r'<svg[^>]*>(.*)</svg>', t, re.S)[1].strip()

# ---- the hall: three horseshoe tables with a flag at every seat. Small, simple flags only, so it stays light.
listed = set(re.findall(r'\["([a-z]{2})"', (pub / 'countries.js').read_text())) - {'un', 'eu'}
names = [f.stem for f in sorted((pub / 'flags').glob('*.svg')) if f.stem in listed and f.stat().st_size < 1800 and ' id=' not in body(f.read_text())]
step = next(s for s in (29, 31, 37, 41, 43, 1) if math.gcd(s, len(names)) == 1)
order = [names[(i * step) % len(names)] for i in range(len(names))]  # mixes the alphabet, so neighbours differ
W, H, CX, CY = 2100, 1000, 1050, 620
out, desks, used, k = [], [], {}, 0
for n, (rx, ry, gap, w) in enumerate([(690, 452, 112, 66), (822, 566, 122, 74), (962, 688, 132, 82)]):
    h = w * .75; d = h / 2 + 18
    desks.append(f'<path d="M{CX-rx+d:.0f} {H}V{CY}A{rx-d:.0f} {ry-d:.0f} 0 0 1 {CX+rx-d:.0f} {CY}V{H}"/>')
    # walk along one side from the top so the seats are evenly spaced, then mirror
    pts, acc, prev = [(CX, CY - ry, 0)], 0, (CX, CY - ry)
    for i in range(1, 4001):
        a = math.pi / 2 * i / 4000; x, y = CX + rx * math.sin(a), CY - ry * math.cos(a); acc += math.dist((x, y), prev); prev = (x, y)
        if acc >= gap: acc -= gap; pts.append((x, y, math.degrees(math.atan2(math.sin(a) * ry, math.cos(a) * rx))))
    y = CY + gap - acc
    while y < H + h: pts.append((CX + rx, y, 90)); y += gap
    for i, (x, y, t) in enumerate(pts):
        for s in ((1,) if i == 0 else (1, -1)):
            c = order[k % len(order)]; k += 1; used[c] = 1
            out.append(f'<g transform="translate({CX + s * (x - CX):.0f} {y:.0f})rotate({s * t:.0f})"><g class="s" style="animation-delay:{.1 + n * .14 + i * .045:.2f}s"><rect x="{-w/2-5:.0f}" y="{-h/2-5:.0f}" width="{w+10}" height="{h+10:.0f}" rx="8"/><use href="#{c}" x="{-w/2:.0f}" y="{-h/2:.0f}" width="{w}" height="{h:.0f}"/></g></g>')
defs = ''.join(f'<symbol id="{c}" viewBox="{re.search(chr(34).join(["viewBox=", "([^", "]+)", ""]), t)[1]}">{body(t)}</symbol>' for c in used for t in [(pub / 'flags' / f'{c}.svg').read_text()])
(pub / 'hall.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}"><style>.s{{animation:s .5s cubic-bezier(.2,.8,.3,1) both}}.s rect{{fill:#fff;stroke:#c3d7f7;stroke-width:1.5}}@keyframes s{{from{{opacity:0;transform:translateY(-22px)}}}}@media(prefers-reduced-motion:reduce){{.s{{animation:none}}}}</style><defs>{defs}</defs><g fill="none" stroke="#d6e6fd" stroke-width="14">{"".join(desks)}</g>{"".join(out)}</svg>')

# ---- the mark: a horseshoe table with the chair in the middle, which also reads as a C
def mark(cx, R, r, dot, o=42):
    p = lambda a, q: f'{cx + q * math.cos(math.radians(a)):.2f} {32 + q * math.sin(math.radians(a)):.2f}'
    return f'<path d="M{p(o, R)}A{R} {R} 0 1 1 {p(-o, R)}L{p(-o, r)}A{r} {r} 0 1 0 {p(o, r)}Z"/><circle cx="{cx}" cy="32" r="{dot}"/>'
svg = lambda inner: f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">{inner}</svg>'
tile = lambda rx, m: svg(f'<rect width="64" height="64" rx="{rx}" fill="#1257d6"/><g fill="#fff">{m}</g>')
(pub / 'icon.svg').write_text(tile(15, mark(33, 22.5, 13.2, 6.2)))
print('Logo in ui.js:', mark(33, 30, 17.6, 8.2))
with sync_playwright() as pw:
    b = pw.chromium.launch()
    def shot(html, w, h, wait=0):
        p = b.new_page(viewport=dict(width=w, height=h)); p.goto((pub / 'icon.svg').as_uri()); p.goto('about:blank'); p.set_content(html); p.wait_for_timeout(wait); d = p.screenshot(omit_background=True); p.close(); return Image.open(io.BytesIO(d))
    px = lambda s, n: shot(f'<style>*{{margin:0}}svg{{display:block}}</style>{s.replace("<svg ", f"<svg width={n} height={n} ", 1)}', n, n)
    small = tile(13, mark(33, 24.5, 13.8, 7))  # a little bolder for the tiny sizes
    ic = [px(small, n) for n in (16, 32, 48)]; ic[2].save(pub / 'favicon.ico', sizes=[(16, 16), (32, 32), (48, 48)], append_images=ic[:2])
    px(tile(0, mark(33, 20, 11.7, 5.5)), 180).convert('RGB').save(pub / 'apple-touch-icon.png')
    for n in (192, 512): px(tile(0, mark(33, 19, 11.1, 5.2)), n).convert('RGB').save(pub / f'icon-{n}.png')
    import base64; font = base64.b64encode((pub / 'fonts/ui.woff2').read_bytes()).decode()
    og = f'''<style>@font-face{{font-family:U;src:url(data:font/woff2;base64,{font});font-weight:400 900}}*{{margin:0}}body{{width:1200px;height:630px;overflow:hidden;background:#fff;position:relative;font-family:U;color:#0c1e42;text-align:center}}.h svg{{position:absolute;width:1480px;left:-140px;top:-30px}}.s{{animation:none!important}}main{{position:absolute;inset:262px 0 0}}h1{{font-size:78px;line-height:1;letter-spacing:-.035em;font-weight:850}}p{{font-size:30px;margin-top:26px;color:#4c6085}}.l{{display:flex;gap:14px;justify-content:center;align-items:center;font-size:38px;font-weight:850;color:#1257d6;margin-top:40px}}</style><div class="h">{(pub / "hall.svg").read_text()}</div><main><h1>Model UN without<br>the paperwork</h1><p>Signups, resolutions, notes and voting</p><div class="l">{(pub / "icon.svg").read_text().replace("<svg ", "<svg width=46 height=46 ", 1)}Comity</div></main>'''
    shot(og, 1200, 630, 400).convert('RGB').save(pub / 'preview.png', optimize=False); b.close()
print(k, 'seats,', {f.name: f'{f.stat().st_size / 1024:.1f} KB' for f in map(pub.joinpath, ['hall.svg', 'favicon.ico', 'apple-touch-icon.png', 'icon-512.png', 'preview.png'])})
