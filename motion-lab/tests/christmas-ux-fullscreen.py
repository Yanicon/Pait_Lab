"""PAIT_CHROMIUM=/tmp/chromium PAIT_URL=http://localhost:3000/ python tests/christmas-ux-fullscreen.py"""
import os
from playwright.sync_api import sync_playwright

url = os.environ.get('PAIT_URL', 'http://127.0.0.1:3000/')
widths = ((320, 568), (390, 844), (1440, 900), (740, 360))

def contained(page, where):
    page.evaluate('async () => { await document.fonts.ready; await new Promise(requestAnimationFrame); }')
    sizes = page.evaluate('''() => {
      const room=document.querySelector('.eux'), dock=room.querySelector('.eux-dock-content');
      return {page:[document.documentElement.scrollWidth,innerWidth,document.documentElement.scrollHeight,innerHeight],
        bottom:room.getBoundingClientRect().bottom, roomH:room.clientHeight,
        railH:room.querySelector('.eux-yard').clientHeight,
        dock:[dock.scrollWidth,dock.clientWidth,dock.scrollHeight,dock.clientHeight]};
    }''')
    a,b,c,d=sizes['page']
    e,f,g,h=sizes['dock']
    assert a<=b+1 and c<=d+1 and sizes['bottom']<=d+1 and sizes['railH']>=85, (where,sizes)
    assert e<=f+1 and g<=h+1, (where,sizes)

with sync_playwright() as pw:
    chromium_path = os.environ.get('PAIT_CHROMIUM')
    b=pw.chromium.launch(executable_path=chromium_path,args=['--no-sandbox','--disable-dev-shm-usage'])
    for w,h in widths:
        p=b.new_page(viewport={'width':w,'height':h},has_touch=w<=390)
        errors=[]
        p.on('pageerror', lambda e: errors.append(str(e)))
        p.goto(url)
        p.locator('.gate-form input').fill(f'UX Fullscreen {w}')
        p.locator('.gate-form button[type=submit]').click()
        p.get_by_role('link', name='Зимние игры').click()
        p.locator('button.x-location').nth(1).click()
        p.get_by_role('link', name='Играть',exact=False).click()
        p.locator('.eux').wait_for()
        assert p.url.endswith('#/games/ux-express')
        tabs=p.locator('.eux-tabs')
        for label in ('Пульт','Задача','Этапы','Отчёт'):
            tabs.get_by_role('button',name=label,exact=True).click()
            contained(p,(w,h,label))
        tabs.get_by_role('button',name='Пульт',exact=True).click()
        def graph_transform():
            return p.locator('.eux-railway').evaluate("(el) => el.style.transform")
        fit=graph_transform()
        p.get_by_role('button',name='Увеличить карту').click()
        assert graph_transform()!=fit
        p.get_by_role('region',name='Сеть Северной железной дороги.',exact=False).focus()
        p.keyboard.press('ArrowLeft')
        assert '45px' in graph_transform()
        p.get_by_role('button',name='Показать всю карту').click()
        assert graph_transform()==fit
        p.get_by_role('combobox',name='Станция отправления').select_option('letter')
        p.get_by_role('combobox',name='Станция назначения').select_option('finish')
        p.get_by_role('button',name='Добавить путь · 1',exact=True).click()
        contained(p,(w,h,'after edit'))
        p.get_by_role('button',name='Запустить симуляцию',exact=True).click()
        contained(p,(w,h,'running'))
        p.get_by_role('button',name='Пауза',exact=True).click()
        clock=p.get_by_role('progressbar',name='Время воспроизведения')
        value=clock.get_attribute('value')
        p.wait_for_timeout(175)
        assert clock.get_attribute('value')==value
        p.get_by_role('button',name='К отчёту',exact=True).click()
        p.get_by_text('Подарки доставлены',exact=True).wait_for()
        assert p.locator('.eux-results-title .x-stars').get_attribute('aria-label')=='3 из 3 звёзд'
        contained(p,(w,h,'result'))
        p.get_by_role('button',name='Страница отчёта: дальше').click()
        p.get_by_text('Почему отказались',exact=True).wait_for()
        contained(p,(w,h,'result details'))
        p.get_by_role('button',name='Следующий этап').click()
        p.locator('.eux-plate').get_by_text('Выбрать подарок',exact=True).wait_for()
        # Layout-only fixture: unlock the densest graph; no award/playthrough is claimed.
        p.evaluate("""() => {
          const key=Object.keys(localStorage).find(k=>k.includes('christmas-release/save/'));
          const prior=JSON.parse(localStorage.getItem(key));
          prior.marks.ux=Array.from({length:10},(_,i)=>({stars:i<9?3:0,score:i<9?300:0}));
          prior.drafts.ux={stage:9,moves:[]};
          localStorage.setItem(key,JSON.stringify(prior));
        }""")
        p.reload()
        p.locator('.eux-plate').get_by_text('Последний поезд года',exact=True).wait_for()
        for value in ('line','station','patterns','rails'):
            p.get_by_role('combobox',name='Раздел пульта').select_option(value)
            contained(p,(w,h,'late editor',value))
        tabs.get_by_role('button',name='Задача',exact=True).click()
        next_page=p.get_by_role('button',name='Карточка задания: дальше')
        for _ in range(10):
            contained(p,(w,h,'late objective page'))
            if not next_page.is_enabled():
                break
            next_page.click()
        assert not errors, (w,h,errors)
        print(f'{w} × {h}: course → map → UX → edit → pause → three-star report → next; all panels fit')
        p.close()
    b.close()
