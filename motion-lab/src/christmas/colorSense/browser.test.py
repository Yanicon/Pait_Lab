from playwright.sync_api import sync_playwright,expect
import os
from pathlib import Path
from functools import partial
from tempfile import TemporaryDirectory
from threading import Thread
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
root=Path(__file__).resolve().parents[3]
tmp=TemporaryDirectory()
(Path(tmp.name)/'Pait_Lab').symlink_to(root/'dist',target_is_directory=True)
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*a): pass
srv=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=tmp.name))
Thread(target=srv.serve_forever,daemon=True).start()
pws=sync_playwright().start()
b=pws.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'), args=['--no-sandbox','--disable-gpu'])
p=b.new_page(viewport={'width':1440,'height':900},reduced_motion='reduce')
p.clock.install()
errors=[]
p.on('pageerror',lambda e: errors.append(str(e)))
p.goto(f'http://127.0.0.1:{srv.server_port}/Pait_Lab/#/games/color-sense')
p.locator('.gate-form input').fill('Color Sense QA')
p.locator('.gate-form button[type=submit]').click()
game=p.locator('.x-csense')
game.wait_for()
expect(game.get_by_text('+1 с',exact=True)).to_be_visible()
assert '+5 с' not in game.inner_text()
def fit(w,h):
 p.set_viewport_size({'width':w,'height':h})
 p.wait_for_function("([w,h]) => innerWidth===w && innerHeight===h && document.documentElement.scrollWidth===w && document.documentElement.scrollHeight===h", arg=[w,h], timeout=3000)
 data=game.evaluate("""g=>{const r=g.getBoundingClientRect(), q=g.querySelectorAll('button,.x-csense-hud,.x-csense-footer');return {
 scroll:[document.documentElement.scrollWidth,document.documentElement.scrollHeight],
 result:[window.innerWidth,window.innerHeight],
 overflow:[...q].filter(x=>{const a=x.getBoundingClientRect();return a.left<r.left-.5||a.right>r.right+.5||a.top<r.top-.5||a.bottom>r.bottom+.5}).map(x=>x.textContent),
 background:[getComputedStyle(g).backgroundImage,getComputedStyle(g).backgroundColor],
 hasScenery:!!g.querySelector('canvas, .x-csense-workshop, .x-csense-vignette')
 }}""")
 assert data['result']==data['scroll'] and not data['overflow'],(w,h,data)
 background,rgb=data['background']
 channels=rgb.removeprefix('rgb(').removesuffix(')').split(', ')
 assert background=='none' and len(channels)==3 and len(set(channels))==1 and not data['hasScenery'],data
 return w
dims=[(1440,900),(390,844),(320,568),(768,1024),(740,390),(568,320)]
for w,h in dims: fit(w,h)
p.get_by_role('button',name='Начать игру').press('Enter')
grid=game.locator('.x-csense-board')
expect(grid).to_have_attribute('data-size','2')
expect(p.locator('.x-csense-tile:focus')).to_have_attribute('aria-label','Плитка 1')
p.keyboard.press('ArrowDown');expect(p.locator('.x-csense-tile:focus')).to_have_attribute('aria-label','Плитка 3')
for w,h in dims: fit(w,h)
def odd_index():
 cs=p.locator('.x-csense-tile').evaluate_all('(xs)=>xs.map(x=>x.style.backgroundColor)')
 return next(i for i,v in enumerate(cs) if cs.count(v)==1)
timer=game.locator('.x-csense-timer dd')
def seconds():return int(timer.inner_text().split()[0])
i=odd_index()
before=seconds()
p.locator('.x-csense-tile').nth((i+1)%4).click()
after=seconds()
assert 3<=before-after<=4,(before,after)
expect(grid).to_have_attribute('data-size','2')
p.clock.run_for(250)
p.get_by_role('button',name='Меню').click()
frozen=seconds()
p.clock.run_for(15000)
assert game.locator('.x-csense-card').count()==0
assert seconds()==frozen
p.get_by_role('button',name='Закрыть окно').click()
for level in range(1,10):
 before=seconds()
 p.locator('.x-csense-tile').nth(odd_index()).click()
 expect(game.get_by_role('status')).to_have_text('+1 с · точно')
 assert 0<=seconds()-before<=1,(before,seconds())
 p.clock.run_for(260)
 expect(grid).to_have_attribute('data-size',str(min(8,level+2)))
 expect(game.locator('.x-csense-scores > div').nth(1).locator('dd')).to_have_text(str(level+1))
for w,h in dims:
 fit(w,h)
 if w in (390,1440,568) and os.environ.get('SENSE_SCREEN_DIR'): p.screenshot(path=str(Path(os.environ['SENSE_SCREEN_DIR'])/f'color-sense-{w}.png'))
p.clock.fast_forward(60000)
expect(game.get_by_role('heading',name='Время вышло')).to_be_visible()
expect(game.locator('[data-test=sense-result-score]')).to_have_text('9')
assert p.evaluate("""() => Object.keys(localStorage).filter(k=>k.includes('winter-town/score-v1/')).map(k=>JSON.parse(localStorage[k]).sense)[0]""")['recent']=={'score':9,'maxGrid':8,'wrong':1}
p.reload()
expect(game.get_by_text('рекорд',exact=False)).to_contain_text('9')
p.get_by_role('button',name='Начать игру').click()
p.clock.fast_forward(15200)
expect(game.get_by_role('heading',name='Время вышло')).to_be_visible()
for w,h in dims: fit(w,h)
p.get_by_role('button',name='Играть ещё').click()
expect(grid).to_have_attribute('data-size','2')
assert not errors,errors
print('Color Sense integrated browser: 6 viewport sizes, solid neutral backdrop, keyboard and pointer, 2×2 → 8×8, exact +1 s response and difficulty beyond 8×8, wrong penalties, paused clock survives 15 seconds, result persisted and restart.')
b.close()
