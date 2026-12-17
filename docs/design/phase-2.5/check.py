from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=__import__('os').getenv('CHROMIUM_PATH'))
 for f in sorted(Path(__file__).resolve().parent.glob('Karnama-*.html')):
  for w,h in [(360,800),(820,1100),(1440,900)]:
   p=b.new_page(viewport=dict(width=w,height=h),has_touch=w<1000)
   p.set_default_timeout(2500)
   errs=[]
   p.on('pageerror',lambda e:errs.append(str(e)))
   p.goto(f.as_uri())
   p.locator('#rail button').nth(1).click()
   p.locator('#results .plain').first.click()
   p.evaluate('times(630,720)')
   p.click('#suggest')
   p.click('footer .primary')
   assert p.evaluate('find(5).a===690')
   p.locator('#rail button').nth(2).click()
   p.get_by_text('هفته',exact=True).first.click()
   assert p.locator('.col').count()==7
   p.locator('#rail button').nth(3).click()
   p.locator('.tiles button').nth(1).click()
   assert 'مطالعه مقاله' in p.inner_text('#results')
   p.locator('#results .edit').first.click()
   p.fill('#titleInput','آزمون مطالعه')
   p.click('footer .primary');p.reload()
   assert p.evaluate("data.some(t=>t.title==='آزمون مطالعه')")
   overflow=[]
   for n in p.evaluate('Object.keys(names)'):
    p.evaluate('x=>go(x)',n)
    if p.evaluate('document.documentElement.scrollWidth>innerWidth'):overflow.append(n)
   print(f.name,w,'overflow',overflow,'errors',errs)
   assert not overflow and not errs
   p.close()
