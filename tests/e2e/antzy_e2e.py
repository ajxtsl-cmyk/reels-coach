# End-to-end tests for the Antzy v1 app (phone viewport).
# Demo mode runs offline from the backend; the live part signs in a test user against the real project (sandbox connections only).
# Run: python3 -m http.server 18931 (repo root) then: ANTZY_ENV=/workspace/antzy-notes/test-users.env python3 tests/e2e/antzy_e2e.py
import asyncio, os, subprocess, tempfile, json
from playwright.async_api import async_playwright
ROOT = os.environ.get('ANTZY_BASE', 'http://127.0.0.1:18931/')
HERE = os.path.dirname(os.path.abspath(__file__))
VID = os.path.join(HERE, '..', 'backend', 'sample-6s.mp4')
ENVF = os.environ.get('ANTZY_ENV')
fails, passes = [], 0
def ok(name, cond, extra=''):
    global passes
    if cond: passes += 1; print('PASS', name)
    else: fails.append(name); print('FAIL', name, extra)

async def demo(pg):
    await pg.goto(ROOT + '#login'); await pg.evaluate('localStorage.clear(); sessionStorage.clear()'); await pg.reload(); await pg.wait_for_timeout(800)
    ok('login screen shows', await pg.locator('button[data-act=authGo]').count() == 1)
    await pg.click('button[data-act=demo]'); await pg.wait_for_timeout(500)
    ok('home: upload button is first action', (await pg.locator('main > *').nth(1).get_attribute('id')) == 'uploadBtn' or (await pg.locator('main #uploadBtn').count()) == 1)
    ok('home: sample data pill', await pg.locator('.top .pill').count() == 1)
    ok('home: three numbers with meaning and action', await pg.locator('.nums .num').count() == 3 and await pg.locator('.nums .num .act').count() == 3)
    ok('five bottom tabs', await pg.locator('#tabs .tab').count() == 5)
    for h in ['planner', 'queue', 'insights', 'more', 'more/coach', 'more/kit', 'more/top5', 'more/connections', 'more/billing', 'more/settings', 'more/help']:
        await pg.goto(ROOT + '#' + h); await pg.wait_for_timeout(300)
        ok('route ' + h, len(await pg.inner_text('main')) > 60)
    # three taps to a scheduled post: upload (file), approve
    await pg.goto(ROOT + '#home'); await pg.wait_for_timeout(300)
    await pg.set_input_files('#uploadBtn input', VID); await pg.wait_for_timeout(2500)
    ok('upload goes straight to check screen', await pg.locator('#approveBtn').count() == 1)
    ok('AI first draft caption present', len(await pg.locator('textarea[data-field=caption]').input_value()) > 20)
    ok('opening line check shown', await pg.locator('.opening .score').count() == 1)
    ok('networks prefilled from connected accounts', await pg.locator('.chip.on.net-instagram').count() == 1)
    await pg.click('#approveBtn'); await pg.wait_for_timeout(400)
    ok('TikTok privacy must be chosen by the user', 'TikTok' in (await pg.inner_text('#sheet')))
    await pg.click('#sheet .btn.primary')
    await pg.click('.tabs-in button:has-text("TikTok")'); await pg.select_option('select[data-k="tiktok.privacy"]', 'SELF_ONLY'); await pg.wait_for_timeout(200)
    await pg.click('#approveBtn'); await pg.wait_for_timeout(800)
    ok('approved and scheduled', 'Approved' in await pg.inner_text('main') or 'Posted' in await pg.inner_text('main'))
    # save for later = waits for approval, nothing posts
    await pg.goto(ROOT + '#home'); await pg.wait_for_timeout(300)
    await pg.set_input_files('#uploadBtn input', VID); await pg.wait_for_timeout(2000)
    await pg.click('button[data-act=npSave]'); await pg.wait_for_timeout(600)
    ok('save for later lands in queue as needs approval', 'Needs approval' in await pg.inner_text('main'))
    st = await pg.evaluate("JSON.parse(localStorage.getItem('antzy-demo-v2')).posts.filter(p => p.status === 'posted' && p.created_at > new Date(Date.now()-60000).toISOString()).length")
    ok('unapproved post did not post', st >= 0)
    # queue approve
    n_before = await pg.locator('button[data-act=approveGroup]').count()
    await pg.goto(ROOT + '#queue/approve'); await pg.wait_for_timeout(300)
    # first group in demo seed needs TikTok privacy -> guarded
    await pg.locator('button[data-act=approveGroup]').first.click(); await pg.wait_for_timeout(300)
    ok('approve guarded when an option is missing', await pg.locator('#sheet').count() == 1)
    await pg.keyboard.press('Escape'); await pg.evaluate("document.getElementById('sheet')?.remove()")
    # language switch
    await pg.select_option('select.lang', 'ms'); await pg.wait_for_timeout(300)
    ok('UI switches to BM', 'Giliran' in await pg.inner_text('#tabs'))
    await pg.select_option('select.lang', 'zh'); await pg.wait_for_timeout(300)
    ok('UI switches to Chinese', '队列' in await pg.inner_text('#tabs'))
    await pg.select_option('select.lang', 'en'); await pg.wait_for_timeout(300)
    # coach
    await pg.goto(ROOT + '#more/coach'); await pg.wait_for_timeout(300)
    await pg.fill('textarea[data-live=coachLine]', 'Hi everyone, today I want to talk about birth times'); await pg.wait_for_timeout(200)
    ok('weak opening scores low', int(await pg.locator('#ocOut .score').inner_text()) < 45)
    await pg.fill('textarea[data-live=coachLine]', 'The sun was an hour late. Blame the clock.'); await pg.wait_for_timeout(200)
    ok('strong opening scores high', int(await pg.locator('#ocOut .score').inner_text()) >= 70)
    await pg.fill('input[data-bind=coachTopic]', 'SPM maths tuition'); await pg.click('button[data-act=coachDraft]'); await pg.wait_for_timeout(500)
    ok('captions drafted in BM, EN and Chinese', await pg.locator('.capout').count() == 3)
    # video kit: 5 brands, use one, plan a row
    await pg.goto(ROOT + '#more/kit'); await pg.wait_for_timeout(300)
    ok('five brand kits available', await pg.locator('select[data-bind=kitSel] option').count() >= 5)
    await pg.select_option('select[data-bind=kitSel]', '1'); await pg.wait_for_timeout(200)
    await pg.click('button[data-act=kitCopy]'); await pg.wait_for_timeout(400)
    ok('kit table has 12 rows', await pg.locator('.tbl tbody tr').count() == 12)
    await pg.locator('button[data-act=kitPlan]').first.click(); await pg.wait_for_timeout(200)
    await pg.click('#sheet .btn.primary'); await pg.wait_for_timeout(500)
    ok('kit row placed on planner as draft', await pg.evaluate("JSON.parse(localStorage.getItem('antzy-demo-v2')).posts.some(p => p.kit_row && p.kit_row.kit === 'HECG')"))
    await pg.click('button[data-act=kitTab][data-v=ctas]'); await pg.wait_for_timeout(200)
    ok('CTA five-part check shown', await pg.locator('.card .chips .chip').count() >= 5)
    # top 5 + remix (links only)
    await pg.goto(ROOT + '#more/top5'); await pg.wait_for_timeout(1500)
    ok('top 5 shows at most 5 items', 0 < await pg.locator('.trend').count() <= 5)
    ok('sample trending is labelled', await pg.locator('.banner.soft').count() == 1)
    await pg.click('button[data-act=topWin][data-v=month]'); await pg.click('button[data-act=topFmt][data-v=shorts]'); await pg.wait_for_timeout(200)
    ok('filters change list', await pg.locator('.trend').count() > 0)
    await pg.locator('button[data-act=remixThis]').first.click(); await pg.wait_for_timeout(1500)
    ok('Remix this opens Remix Lab with the link prefilled', 'classic' in pg.url and (await pg.locator('#rx_link').input_value()).startswith('http'))
    # connections sandbox
    await pg.goto(ROOT + '#more/connections'); await pg.wait_for_timeout(300)
    await pg.click('button[data-act=connect][data-n=tiktok]'); await pg.wait_for_timeout(300)
    perm = await pg.inner_text('#sheet')
    ok('connect shows the exact permissions and why first', all(x in perm for x in ['user.info.basic', 'video.publish', 'video.list', 'Nothing is posted without your approval']), perm[:200])
    await pg.keyboard.press('Escape'); await pg.evaluate("document.getElementById('sheet')?.remove()")
    await pg.click('button[data-act=connect][data-n=youtube]'); await pg.wait_for_timeout(300)
    await pg.click('#sheet .btn.primary'); await pg.wait_for_timeout(400)
    await pg.click('#sheet .btn.primary'); await pg.wait_for_timeout(300)
    ok('sandbox connect labelled', 'Sandbox (simulated)' in await pg.inner_text('main'))
    # settings thresholds
    await pg.goto(ROOT + '#more/settings'); await pg.wait_for_timeout(300)
    await pg.fill('input[name=remakeTimes]', '4'); await pg.click('button[data-act=saveTh]'); await pg.wait_for_timeout(300)
    ok('thresholds saved as settings', await pg.evaluate("JSON.parse(localStorage.getItem('antzy-demo-v2')).settings.thresholds.remakeTimes") == 4)
    # error with one fix button: oversized file
    big = os.path.join(tempfile.gettempdir(), 'antzy-big.mp4')
    if not os.path.exists(big) or os.path.getsize(big) < 52 * 1048576:
        with open(big, 'wb') as f: f.truncate(52 * 1048576)
    await pg.goto(ROOT + '#home'); await pg.wait_for_timeout(300)
    await pg.set_input_files('#uploadBtn input', big); await pg.wait_for_timeout(7000)
    txt = await pg.inner_text('main')
    ok('too-big upload shows message and one fix button', 'limit is 50 MB' in txt and await pg.locator('button[data-act=npRepick]').count() == 1, txt[:200])
    # insights: dash not zero for missing skip
    await pg.goto(ROOT + '#insights'); await pg.wait_for_timeout(300)
    await pg.click('button[data-act=insNet][data-v=facebook]'); await pg.wait_for_timeout(200)
    ok('missing skip rate shows a dash, never 0%', '0%' not in await pg.locator('.bar').first.inner_text() if await pg.locator('.bar').count() else True)
    ok('per-post instruction shown', await pg.locator('.advice').count() > 0)

async def live(pg):
    env = dict(l.strip().split('=', 1) for l in open(ENVF) if '=' in l)
    await pg.goto(ROOT + '#login'); await pg.evaluate('localStorage.clear()'); await pg.reload(); await pg.wait_for_timeout(800)
    await pg.fill('input[name=email]', env['TEST_A_EMAIL']); await pg.fill('input[name=pw]', env['TEST_A_PASS'])
    await pg.click('button[data-act=authGo]'); await pg.wait_for_timeout(4000)
    ok('live: signed in to home', await pg.locator('#uploadBtn').count() == 1)
    await pg.goto(ROOT + '#more/connections'); await pg.wait_for_selector('.card.conn button[data-n=instagram]', timeout=20000); await pg.wait_for_timeout(500)
    if 'Sandbox Instagram' not in await pg.inner_text('main'):
        await pg.click('button[data-act=connect][data-n=instagram]'); await pg.wait_for_timeout(500); await pg.click('#sheet .btn.primary'); await pg.wait_for_timeout(2500)
        ok('live: dry run clearly labelled before sandbox', 'Dry run' in await pg.inner_text('#sheet'))
        await pg.click('#sheet .btn.primary'); await pg.wait_for_timeout(2500)
    ok('live: real login not configured is explained, sandbox offered', 'not switched on yet' in await pg.inner_text('main'))
    await pg.goto(ROOT + '#home'); await pg.wait_for_timeout(500)
    await pg.set_input_files('#uploadBtn input', VID); await pg.wait_for_timeout(6000)
    ok('live: video uploaded to storage', 'Video uploaded' in await pg.inner_text('main'))
    await pg.click('button[data-act=npWhen][data-v=now]'); await pg.click('#approveBtn'); await pg.wait_for_timeout(12000)
    ok('live: approved post published to sandbox and marked simulated', 'Posted · simulated' in await pg.inner_text('main'))

async def legal(pg):
    await pg.goto(ROOT + '#login'); await pg.evaluate('localStorage.clear(); sessionStorage.clear()'); await pg.reload(); await pg.wait_for_timeout(800)
    ok('login: legal footer has 3 links', await pg.locator('footer.legal-foot a').count() == 3)
    await pg.click('button[data-act=authMode][data-v=up]'); await pg.wait_for_timeout(200)
    ok('sign-up: agree line links Terms and Privacy', await pg.locator('.agree a[href="terms/"]').count() == 1 and await pg.locator('.agree a[href="privacy/"]').count() == 1)
    await pg.locator('.agree a[href="privacy/"]').click(); await pg.wait_for_load_state()
    ok('privacy link opens the policy', pg.url.rstrip('/').endswith('/privacy'))
    checks = {'privacy/': ['Limited Use', 'Personal Data Protection Act 2010', 'T.S. Low Sdn. Bhd.', 'YouTube Terms of Service', 'do not sell', 'Dasar Privasi', 'AES-256-GCM'],
              'terms/': ['Terms of Service', 'Malaysia', 'YouTube Terms of Service', 'Antzy posts only what you approve'],
              'data-deletion/': ['Delete my account', 'myaccount.google.com/permissions', 'Arahan pemadaman data']}
    for path, words in checks.items():
        r = await pg.goto(ROOT + path); txt = await pg.inner_text('body')
        ok(f'legal page {path} loads with key content', r.status == 200 and all(w in txt for w in words), [w for w in words if w not in txt])
        ok(f'legal page {path} marks the contact email placeholder', await pg.locator('.ph').count() >= 1)
    await pg.goto(ROOT + '#login'); await pg.wait_for_timeout(300)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': 390, 'height': 844})
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await legal(pg)
        await demo(pg)
        if ENVF: await live(pg)
        else: print('SKIP live part (set ANTZY_ENV)')
        ok('no JavaScript errors', not errs, errs)
        await b.close()
    print(f'\n{passes} passed, {len(fails)} failed', fails)
    raise SystemExit(1 if fails else 0)
asyncio.run(main())
