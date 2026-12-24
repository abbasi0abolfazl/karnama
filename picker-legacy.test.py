"""Shared dialog acceptance in the standalone legacy web app (no network data)."""
from datetime import datetime
from zoneinfo import ZoneInfo
from pathlib import Path
import os
from playwright.sync_api import sync_playwright, expect

ROOT=Path(__file__).resolve().parent
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'))
    for width,height in [(320,568),(390,640),(525,552),(768,700),(1440,900)]:
        page=browser.new_page(locale=os.getenv('CLOCK_LOCALE','fa-IR'),viewport={'width':width,'height':height},timezone_id='Asia/Tehran')
        page.set_default_timeout(6000)
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.clock.set_fixed_time(datetime(2026,12,23,10,tzinfo=ZoneInfo('Asia/Tehran')))
        page.goto((ROOT/'index.html').as_uri())
        page.locator('[data-act="addTask"]').first.click()
        page.locator('#draft').fill('پیگیری گزارش')
        expect(page.locator('#prev')).to_be_visible()
        page.wait_for_function('document.querySelector("#sheet").getBoundingClientRect().bottom<=innerHeight+1')
        assert page.locator('#sheet').evaluate('e=>e.scrollHeight<=e.clientHeight+1 && e.scrollWidth<=e.clientWidth+1'),(width,height,page.locator('#sheet').evaluate('e=>[e.scrollHeight,e.clientHeight,e.scrollWidth,e.clientWidth]'))
        if os.getenv('KARNAMA_SCREENSHOT_DIR') and width in (320,390,525):
            page.mouse.move(0,0);page.screenshot(path=os.path.join(os.environ['KARNAMA_SCREENSHOT_DIR'],f'actual-legacy-form-{width}.png'))
        page.locator('#draft').fill('پیگیری هفتگی گزارش ساعت ۱۶:۳۰')
        page.locator('#prev [data-f="date"]').click()
        d=page.locator('#karnama-picker')
        expect(d).to_be_visible()
        assert d.evaluate('el=>el.scrollWidth<=el.clientWidth')
        expected=page.evaluate('S.pv.date')
        d.locator('[data-kp-date="2026-12-22"]').click()
        page.keyboard.press('Escape')
        expect(d).to_be_hidden()
        assert page.evaluate('S.pv.date')==expected
        page.locator('#prev [data-f="date"]').click()
        d.locator('[data-kp-date="2026-12-22"]').click()
        d.locator('[data-kp-confirm]').click()
        assert page.evaluate('S.pv.date')=='2026-12-22'
        page.locator('#task-hour').fill('۱۷')
        page.locator('#task-hour').press('Tab')
        page.locator('#task-minute').fill('۲۳')
        page.locator('#task-minute').press('Tab')
        assert page.evaluate('S.pv.time')=='17:23'
        page.locator('[data-f="until"]').click()
        d.locator('#kp-month').select_option('11')
        d.locator('#kp-year').select_option('1405')
        d.locator('[data-kp-date="2027-01-21"]').click()
        d.locator('[data-kp-confirm]').click()
        assert page.evaluate('S.pv.until')=='2027-01-21'
        page.locator('[data-f="until"]').click()
        d.locator('[data-kp-clear]').click()
        d.locator('[data-kp-confirm]').click()
        assert page.evaluate('S.pv.until') is None
        # Follow-up and reschedule use the same actual dialog; its callback
        # commits the date only, preserving typed time/note in the parent.
        page.evaluate("""() => {
          document.getElementById('ov').classList.remove('show');
          const t={id:42,title:'پیگیری نمونه',time:'11:00',date:TODAY(),p:0,c:4,s:1,meta:{domain:'work'}};
          document.getElementById('pick').classList.add('show');
          followupRetryPicker(t);
        }""")
        page.locator('#followup-time-hour').fill('۱۵')
        page.locator('#followup-time-minute').fill('٣٠')
        page.locator('#followup-note').fill('نمونهٔ یادداشت')
        page.locator('#followup-date-day').click()
        expect(d.locator('[data-kp-date="2026-12-22"]')).to_be_disabled()
        d.locator('[data-kp-date="2026-12-27"]').click()
        d.locator('[data-kp-confirm]').click()
        expect(page.locator('#followup-date')).to_have_value('2026-12-27')
        expect(page.locator('#followup-time')).to_have_value('15:30')
        expect(page.locator('#followup-note')).to_have_value('نمونهٔ یادداشت')
        for field,setup in [
            ('reschedule-time',"delegatedReschedulePicker({id:43,date:TODAY(),meta:{delegated:{}}})"),
            ('outbox-edit-time',"openOutboxEditModal({heading:'آزمایش',sample:{title:'نمونه',date:TODAY()}})"),
            ('defer-time',"""S.tasks.push({id:44,title:'نمونه',date:TODAY(),meta:{domain:S.space}});
              decisionRejectPicker(44,'');document.querySelector('#reject-time').click()"""),
        ]:
            page.evaluate('()=>{'+setup+'}')
            hour=page.locator('#'+field+'-hour')
            hour.fill('۲۴')
            page.fill('#'+field+'-minute','00')
            assert not hour.evaluate('e=>e.validity.valid')
            hour.fill('١٣')
            page.fill('#'+field+'-minute','۳۷')
            expect(page.locator('#'+field)).to_have_value('13:37')
            assert hour.evaluate('e=>e.closest(".kc-box").scrollWidth<=e.closest(".kc-box").clientWidth+1')
            if field!='defer-time':
                page.locator('#pick .kc-clear').click()
                expect(page.locator('#'+field)).to_have_value('')
            else:
                assert not page.locator('#pick .kc-clear').count()
        assert not errors, errors
        print(f'{width}px: date cancel/confirm, time, recurrence end, follow-up state PASS')
        page.close()
    browser.close()
