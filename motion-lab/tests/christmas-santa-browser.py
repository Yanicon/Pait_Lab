from functools import partial
from pathlib import Path
from threading import Thread
from tempfile import TemporaryDirectory,gettempdir
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
import os,json
from playwright.sync_api import sync_playwright
repo=Path(__file__).resolve().parents[1]
screens=Path(os.environ.get('SANTA_SCREEN_DIR',gettempdir()))
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*a): pass
with TemporaryDirectory() as tmp,sync_playwright() as pw:
 (Path(tmp)/'Pait_Lab').symlink_to(repo/'dist',target_is_directory=True)
 srv=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=tmp))
 Thread(target=srv.serve_forever,daemon=True).start()
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'), args=['--no-sandbox','--disable-gpu'])
 base=f'http://127.0.0.1:{srv.server_port}/Pait_Lab/'
 p=b.new_page(viewport={'width':1440,'height':900},reduced_motion='reduce')
 errors=[]; broken=[]
 p.on('pageerror',lambda e: errors.append(str(e)))
 p.on('response', lambda r: broken.append(r.url) if r.status >= 400 else None)
 p.goto(base+'#/games/santa-startup')
 p.locator('.gate-form input').fill('Santa 116 QA')
 p.locator('.gate-form button[type=submit]').click()
 root=p.locator('.x-santa'); root.wait_for()
 p.locator('.x-santa-campaign').first.wait_for()
 def widths(context):
  for w in [1440,768,390,320]:
   p.set_viewport_size({'width':w,'height':820})
   result=p.evaluate("""() => ({vw:innerWidth,sw:document.documentElement.scrollWidth,
    offending:[...document.querySelectorAll('.x-santa *')].filter(e => e.getBoundingClientRect().right > innerWidth+1).slice(0,12).map(e => [e.tagName,e.className?.baseVal ?? e.className,Math.round(e.getBoundingClientRect().right)])})""")
   assert result['vw'] == result['sw'], (context,result)
   if w in [390,1440]: p.screenshot(path=str(screens/f'pait-santa-{context}-{w}.png'))
 widths('catalog')
 assert root.locator('.x-santa-campaign:disabled').count()==9
 root.locator('.x-santa-campaign').first.press('Enter')
 root.locator('.x-santa-incident h2').wait_for()
 assert p.locator('.x-santa-meters progress').count()==5
 widths('active')
 assert root.locator('.x-santa-choice').count()==4
 root.get_by_role('button',name='Исследование').click()
 assert 'осталось 1' in root.get_by_role('button',name='Исследование').inner_text()
 assert root.get_by_role('button',name='Исследование').is_disabled()
 root.locator('.x-santa-choice').first.press('Enter')
 root.locator('.x-santa-choice').first.click()
 assert 'ДЕНЬ 3 / 15' in root.locator('.x-santa-top .x-kicker').inner_text()
 assert root.locator('.x-santa-incident h2').inner_text()=='Интервью принесли неожиданность'
 p.reload()
 root.wait_for()
 assert 'ДЕНЬ 3 / 15' in root.locator('.x-santa-top .x-kicker').inner_text()
 assert 'Интервью принесли' in root.locator('.x-santa-incident h2').inner_text()
 root.locator('.x-santa-choice').first.click()
 assert root.locator('.x-santa-feedback').get_by_text('Отложенный эффект:').count()==0
 p.goto(base+'#/games')
 p.locator('.x-world-scene').first.wait_for()
 assert not errors,errors
 assert not broken,broken
 print('Santa deep link, login, 1440→768→390→320 catalog and campaign, keyboard decision, limited tool, follow-up, reload, and return to map verified.')
 p.close();b.close()
