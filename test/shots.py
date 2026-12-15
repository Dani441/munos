"""Takes the screenshots for the How it works page from the demo MUN. Needs Playwright and Pillow.
Run: python3 test/shots.py"""
import io, os, shutil, subprocess, sys, tempfile, time
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
root = Path(__file__).parent.parent; out = root / 'public/help'; out.mkdir(exist_ok=True)
data = tempfile.mkdtemp(); B = 'http://localhost:4610'
srv = subprocess.Popen(['node', 'server.js'], cwd=root, env={**os.environ, 'PORT': '4610', 'NO_DNS': '1', 'ADMIN_USER': 'admin123', 'ADMIN_PASS': 'admin123', 'DATA_DIR': data}, stdout=subprocess.DEVNULL); time.sleep(2)
DO = "([a,b])=>fetch('/api/do',{method:'POST',headers:{'x-munos':'1','content-type':'application/json'},body:JSON.stringify({...b,a})}).then(r=>r.json())"
try:
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        def user(code):
            c = b.new_context(viewport=dict(width=1100, height=690), device_scale_factor=1.5, timezone_id='Asia/Qatar'); c.set_default_timeout(8000); p = c.new_page(); p.on('pageerror', lambda e: print('ERROR', code, e))
            p.add_init_script("localStorage.setItem('munos-tip','1')"); p.goto(B + '/#/c/' + code); p.wait_for_selector('.shell'); p.wait_for_timeout(500); return p
        def shot(p, n, path=None, wait=None):
            if path: p.goto(B + '/#/' + path)
            if wait: p.wait_for_selector(wait)
            p.wait_for_timeout(700); p.add_style_tag(content='html{scrollbar-gutter:auto!important}::-webkit-scrollbar{display:none}'); p.wait_for_timeout(250); p.evaluate("document.querySelectorAll('.toasts').forEach(t=>t.style.display='none')")
            Image.open(io.BytesIO(p.screenshot())).convert('RGB').save(out / (n + '.webp'), quality=80)
        c, d, g, g2, t2 = (user(x) for x in ('CHAIR', 'DELEGATE', 'ORGANISER', 'ORGANISER2', 'SCHOOL2'))
        shot(d, 'd-proj', 'projector', '.proj canvas')
        c.goto(B + '/#/resolutions/debate'); c.click('.live .more summary'); c.click('text=Cancel this vote'); c.click('.ask'); c.wait_for_selector('.ams')
        shot(d, 'd-home', 'home/today', '.hcols'); shot(d, 'd-reso', 'resolutions'); d.click('text=Training teachers'); shot(d, 'd-reso', wait='.word')
        d.goto(B + '/#/resolutions'); d.click('text=Upload a resolution'); shot(d, 'd-upload', wait='dialog'); d.click('dialog [aria-label=Close]')
        d.goto(B + '/#/notes'); d.click('.threads a >> text=Kenya'); shot(d, 'd-notes', wait='.msg')
        shot(c, 'c-home', 'home/today', '.todo'); shot(c, 'c-roll', 'people/roll', '.rw'); c.goto(B + '/#/people/points'); c.click('text=Most points'); c.click('.pr >> text=Kenya'); shot(c, 'c-points', wait='.give'); shot(c, 'c-review', 'resolutions/review', '.word'); shot(c, 'c-motions', 'motions', '.pt'); shot(c, 'c-notes', 'notes', '.cards .pt')
        shot(c, 'c-amend', 'resolutions/debate', '.am.on'); c.click('text=Vote on the resolution')
        c.wait_for_selector('.live'); d.wait_for_selector('.vbar'); ids = {p['name']: p['id'] for p in c.evaluate("()=>import('/ui.js').then(m=>m.delegates())")}; v = c.evaluate("()=>import('/ui.js').then(m=>m.list('votes',v=>v.open)[0].id)")
        for n, x in (('Kenya', 'for'), ('Japan', 'for'), ('France', 'against')): c.evaluate(DO, ['vote.cast', {'id': v, 'uid': ids[n], 'v': x}])
        shot(c, 'c-vote'); c.click('.live .more summary'); c.click('text=Cancel this vote'); c.click('.ask'); c.click('text=Stop debate'); shot(c, 'c-pick', wait='.pickr')
        shot(g, 'o-coms', 'admin/committees', '.clist'); shot(g, 'o-people', 'admin/people', '.rw')
        c.goto(B + '/#/people/winners'); c.click('text=Save the winners'); shot(c, 'c-winners', wait='.awl'); shot(g2, 'o-signups', 'admin/signups', '.rw'); g2.goto(B + '/#/admin/countries'); g2.select_option('select', index=1); shot(g2, 'o-matrix', wait='.mx.mine'); shot(t2, 's-team', 'team/students', '.st'); shot(t2, 's-pick', 'team/countries', '.mx')
        # an organiser's first steps
        a = b.new_context(viewport=dict(width=1100, height=690), device_scale_factor=1.5, timezone_id='Asia/Qatar').new_page(); a.set_default_timeout(8000); a.goto(B + '/#/apply'); a.wait_for_selector('.askf'); a.select_option('select', 'qa')
        for q, v in (('[autocomplete=name]', 'Amal Nasser'), ('[placeholder^=Teacher]', 'Teacher'), ('[autocomplete=organization]', 'Pearl School'), ('[autocomplete=email]', 'amal@pearlschool.example'), ('[inputmode=url]', 'pearlschool.example')): a.fill(q, v)
        shot(a, 'o-ask'); o = b.new_context().new_page(); o.goto(B + '/#/login/email'); o.fill('input[autocomplete=username]', 'admin123'); o.fill('input[autocomplete=current-password]', 'admin123'); o.click('button[type=submit]'); o.wait_for_selector('.shell')
        t = o.evaluate(DO, ['req.invite', {'person': 'Amal Nasser', 'school': 'Pearl School', 'country': 'qa', 'email': 'amal@pearlschool.example'}])['token']
        a.goto(B + '/#/invite/' + t); a.fill('input[autocomplete=new-password]', 'pearl-school'); a.click('text=Open my account'); a.click('a:has-text("Set up your MUN")'); a.fill('[placeholder^="Doha Youth"]', 'Pearl MUN'); a.fill('[placeholder=DYMUN]', 'PMUN'); a.fill('.field:has-text("City") input', 'Doha'); a.click('text=Continue'); a.fill('input[type=date] >> nth=0', time.strftime('%Y-%m-%d', time.localtime(time.time() + 60 * 86400))); a.fill('input[type=date] >> nth=1', time.strftime('%Y-%m-%d', time.localtime(time.time() + 61 * 86400))); a.fill('textarea', 'Day 1\n08:00 Registration\n09:00 Opening ceremony\n10:00 Lobbying\n\nDay 2\n08:30 Debate\n13:00 Awards'); a.evaluate('document.activeElement.blur()'); shot(a, 'o-new')
        a.click('text=Continue'); a.click('text=Continue'); a.fill('[placeholder="Human Rights Council"]', 'Human Rights Council'); a.fill('[placeholder=UNHRC]', 'UNHRC'); a.click('.chips button >> nth=1'); a.click('text=Continue'); a.click('text=Put it on the site'); a.wait_for_selector('dialog .logins'); a.click('dialog [aria-label=Close]'); a.click('text=Start the MUN'); shot(a, 'o-start', wait='dialog')
        v = b.new_context(viewport=dict(width=1100, height=690), device_scale_factor=1.5, timezone_id='Asia/Qatar').new_page(); v.goto(B + '/#/login'); v.fill('.codein', 'K7RP2MXW'); shot(v, 'd-login'); v.goto(B + '/'); i = v.evaluate("fetch('/api/public').then(r=>r.json()).then(j=>j.muns.find(m=>m.signup==='open').id)"); shot(v, 's-ways', 'mun/' + i, '.ways')
        b.close()
finally: srv.terminate(); shutil.rmtree(data, ignore_errors=True)
print(sum(f.stat().st_size for f in out.iterdir()) // 1024, 'KB')
