"""Takes the screenshots for the How it works page from the demo MUN. Needs Playwright and Pillow.
Run: python3 test/shots.py"""
import io, os, shutil, subprocess, sys, tempfile, time
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
root = Path(__file__).parent.parent; out = root / 'public/help'; out.mkdir(exist_ok=True)
data = tempfile.mkdtemp(); B = 'http://localhost:4610'
srv = subprocess.Popen(['node', 'server.js'], cwd=root, env={**os.environ, 'PORT': '4610', 'DATA_DIR': data}, stdout=subprocess.DEVNULL); time.sleep(2)
DO = "([a,b])=>fetch('/api/do',{method:'POST',headers:{'x-munos':'1','content-type':'application/json'},body:JSON.stringify({...b,a})}).then(r=>r.json())"
try:
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        def user(u, staff=True):
            c = b.new_context(viewport=dict(width=1100, height=690), device_scale_factor=1.5, timezone_id='Asia/Qatar'); c.set_default_timeout(8000); p = c.new_page(); p.on('pageerror', lambda e: print('ERROR', u, e))
            p.add_init_script("localStorage.setItem('munos-tip','1')"); p.goto(B + '/#/login')
            if staff: p.click('.loginpage .seg button:nth-child(2)')
            p.fill('input[autocomplete=username]', u); p.fill('input[autocomplete=current-password]', u); p.click('button[type=submit]'); p.wait_for_selector('.shell'); return p
        def shot(p, n, path=None, wait=None):
            if path: p.goto(B + '/#/' + path)
            if wait: p.wait_for_selector(wait)
            p.wait_for_timeout(700); p.evaluate("document.querySelectorAll('.toasts').forEach(t=>t.style.display='none')")
            Image.open(io.BytesIO(p.screenshot())).convert('RGB').save(out / (n + '.webp'), quality=80)
        c, d, g = user('chair'), user('delegate', False), user('organiser')
        shot(d, 'd-proj', 'projector', '.proj canvas')
        c.goto(B + '/#/resolutions/debate'); c.click('.live .more summary'); c.click('text=Cancel this vote'); c.click('.ask'); c.wait_for_selector('.ams')
        shot(d, 'd-home', 'home/today', '.hcols'); shot(d, 'd-reso', 'resolutions'); d.click('text=Teaching digital'); shot(d, 'd-reso', wait='.word')
        d.goto(B + '/#/resolutions'); d.click('text=Upload a resolution'); shot(d, 'd-upload', wait='dialog'); d.click('dialog [aria-label=Close]')
        d.goto(B + '/#/notes'); d.click('.threads a >> text=Kenya'); shot(d, 'd-notes', wait='.msg')
        shot(c, 'c-home', 'home/today', '.todo'); shot(c, 'c-roll', 'people/roll', '.rw'); shot(c, 'c-marks', 'people/marks', '.mr'); shot(c, 'c-review', 'resolutions/review', '.word'); shot(c, 'c-motions', 'motions', '.pt'); shot(c, 'c-notes', 'notes', '.cards .pt')
        shot(c, 'c-amend', 'resolutions/debate', '.am.on'); c.click('text=Vote on the resolution')
        c.wait_for_selector('.live'); d.wait_for_selector('.vbar'); ids = {p['name']: p['id'] for p in c.evaluate("()=>import('/ui.js').then(m=>m.delegates())")}; v = c.evaluate("()=>import('/ui.js').then(m=>m.list('votes',v=>v.open)[0].id)")
        for n, x in (('Kenya', 'for'), ('Japan', 'for'), ('France', 'against')): c.evaluate(DO, ['vote.cast', {'id': v, 'uid': ids[n], 'v': x}])
        shot(c, 'c-vote'); c.click('.live .more summary'); c.click('text=Cancel this vote'); c.click('.ask'); c.click('text=Stop debate'); shot(c, 'c-pick', wait='.pickr')
        shot(g, 'o-coms', 'admin/committees', '.clist'); shot(g, 'o-signups', 'admin/signups', '.bigstat'); shot(g, 'o-people', 'admin/people', '.rw')
        b.close()
finally: srv.terminate(); shutil.rmtree(data, ignore_errors=True)
print(sum(f.stat().st_size for f in out.iterdir()) // 1024, 'KB')
