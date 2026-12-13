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
 root.locator('.x-santa-campaign').wait_for()
 dimensions=[(1440,900),(390,844),(320,568),(740,390),(668,375)]
 def fits(context, size):
  w,h=size
  p.set_viewport_size({'width':w,'height':h})
  p.evaluate("() => new Promise(requestAnimationFrame).then(() => new Promise(requestAnimationFrame))")
  result=p.evaluate("""() => {
    const doc=document.documentElement, root=document.querySelector('.x-santa'), stage=root.getBoundingClientRect();
    const nodes=[...root.querySelectorAll('.x-santa-hud button,.x-santa-hud a,.x-santa-copy h2,.x-santa-copy p')].filter(e => e.getClientRects().length);
    return { viewport:[innerWidth,innerHeight], document:[doc.scrollWidth,doc.scrollHeight],
      stage:[stage.left,stage.top,stage.right,stage.bottom],
      rootOverflow:getComputedStyle(doc).overflow,
      scrollOffset:[window.scrollX,window.scrollY],
      ancestorTrail:[doc,document.body,document.querySelector('#root'),root.closest('.x-immersive')].filter(Boolean).map(e=>[e.className,e.clientHeight,e.scrollHeight,getComputedStyle(e).overflow]),
      clipped:nodes.filter(e => {const r=e.getBoundingClientRect();return r.top < stage.top-1 || r.bottom > stage.bottom+1 || r.left < stage.left-1 || r.right > stage.right+1;}).map(e=>e.textContent),
      internal:[root,...root.querySelectorAll('*')].filter(x=>x.scrollHeight>x.clientHeight+1 && ['auto','scroll'].includes(getComputedStyle(x).overflowY)).map(x=>x.className) };
   }""")
  assert result['viewport']==result['document'] and not result['clipped'] and not result['internal'], (context,size,result)
  if context in ('activity','catalog') and w in (390,1440):
   p.screenshot(path=str(screens/f'pait-santa-{context}-{w}.png'))
 for size in dimensions: fits('catalog',size)
 root.get_by_role('button',name='Главы: вперёд').click()
 assert root.get_by_role('button',name='Закрыто').is_disabled()
 root.get_by_role('button',name='Главы: назад').click()
 root.get_by_role('button',name='Начать',exact=True).press('Enter')
 root.locator('.x-santa-incident h2').wait_for()
 assert p.locator('.x-santa-meters progress').count()==5
 for size in dimensions:
  root.get_by_role('button',name='День',exact=True).click()
  fits('activity',size)
  root.get_by_role('button',name='Выбрать решение').click()
  fits('choice',size)
  root.get_by_role('button',name='Решения: вперёд').press('Enter')
  assert root.get_by_label('Решения: позиция').inner_text().startswith('2 / ')
  for tab in ('Методы','Журнал','План','Правила'):
   root.get_by_role('button',name=tab,exact=True).click()
   fits(tab,size)
 root.get_by_role('button',name='Методы',exact=True).click()
 root.get_by_role('button',name='Исследование').click()
 assert 'осталось 1' in root.locator('.x-santa-toolbox .x-santa-plate').inner_text().lower()
 assert root.get_by_role('button',name='Исследование').is_disabled()
 def choose_first():
  root.get_by_role('button',name='День',exact=True).click()
  root.get_by_role('button',name='Выбрать решение').click()
  root.locator('.x-santa-choice').press('Enter')
 choose_first()
 choose_first()
 assert 'ДЕНЬ 3 / 15' in root.locator('.x-santa-top .x-kicker').inner_text()
 assert root.locator('.x-santa-incident h2').inner_text()=='Интервью принесли неожиданность'
 p.reload()
 root.wait_for()
 assert 'ДЕНЬ 3 / 15' in root.locator('.x-santa-top .x-kicker').inner_text()
 assert 'Интервью принесли' in root.locator('.x-santa-incident h2').inner_text()
 root.get_by_role('button',name='План',exact=True).click()
 def plan_items():
  root.get_by_role('button',name='План',exact=True).click()
  panel=root.locator('.x-santa-copy')
  out=[panel.inner_text()]
  control=root.get_by_role('button',name='План: вперёд')
  while control.is_enabled():
   control.click()
   out.append(panel.inner_text())
  return '\n'.join(out)
 assert 'Результаты интервью' in plan_items()
 choose_first()
 assert 'Результаты интервью' not in plan_items()
 for _ in range(15):
  if root.locator('.x-santa-result').count(): break
  choose_first()
 root.locator('.x-santa-result').wait_for()
 for size in dimensions: fits('results',size)
 p.goto(base+'#/games')
 p.locator('.x-world-scene').first.wait_for()
 assert not errors,errors
 assert not broken,broken
 print('Santa fullscreen HUD: real route, login, 1440×900, 390×844, 320×568, 668×375, all tabs, keyboard choices, locked chapter, one-shot effects, save/reload and map return.')
 p.close();b.close()
