import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
const cwd=fileURLToPath(new URL('../',import.meta.url))
const port=process.env.GESSR_TEST_PORT||'4296'
const url='http://127.0.0.1:'+port+'/'
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port',port,'--strictPort'],{cwd,stdio:'ignore'})
let browser
try {
  for(let i=0;;i++){
    if(i>90)throw Error('Vite did not start')
    try{if((await fetch(url)).ok)break}catch{}
    await new Promise(resolve=>setTimeout(resolve,150))
  }
  browser=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']})
  const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto(url+'#/games/color-gessr')
  const gate=page.locator('.gate-form input')
  if(await gate.isVisible()) {
    await gate.fill('Gessr Scope'); await page.locator('.gate-form button[type=submit]').click()
    if(!page.url().includes('color-gessr'))await page.goto(url+'#/games/color-gessr')
  }
  await page.locator('.cg-root').waitFor()
  await page.clock.install()
  const dimensions=async()=>{
    for(const [width,height] of [[1440,900],[390,844],[320,568],[768,1024],[568,320],[700,300]]){
      await page.setViewportSize({width,height})
      await page.clock.runFor(60)
      await page.waitForFunction(h=>Math.abs(document.querySelector(".x-immersive").getBoundingClientRect().height-h)<1,height,{timeout:3500})
      // The shell can reach its new height before its nested dock and fonts
      // settle. Measure the rendered frame rather than transient resize geometry.
      await page.evaluate(async()=>{
        await document.fonts.ready
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
      })
      const measure=()=>page.locator('.cg-root').evaluate(el=>{
        const out=[]
        const scene=el.getBoundingClientRect()
        const {backgroundColor,backgroundImage}=getComputedStyle(el)
        const rgb=backgroundColor.match(/[0-9]+/g)??[]
        if(backgroundImage!=='none'||rgb.length!==3||new Set(rgb).size!==1||el.querySelector('canvas,.cg-scene,.cg-vignette'))out.push(['non-flat backdrop',backgroundColor,backgroundImage])
        const swatch=el.querySelector('.cg-target-color')
        if(swatch&&(Math.min(swatch.clientWidth,swatch.clientHeight)<32||getComputedStyle(swatch).filter!=='none'))out.push(['invalid swatch surface',swatch.clientWidth,swatch.clientHeight])
        for(const node of el.querySelectorAll('.cg-head,.cg-target,.cg-dock,.cg-dock input,.cg-dock button')){
          const box=node.getBoundingClientRect()
          if(box.bottom>scene.bottom+1||box.right>scene.right+1||box.top<scene.top-1||box.left<scene.left-1)out.push([node.className||node.textContent,box.toJSON()])
        }
        if(el.dataset.phase==='summary'){
          const dock=el.querySelector('.cg-dock'),cta=dock.querySelector('.cg-footer button')
          const card=dock.getBoundingClientRect(),button=cta.getBoundingClientRect()
          if(dock.scrollHeight>dock.clientHeight+1||button.bottom>card.bottom+1)out.push(['clipped result action',button.toJSON(),card.toJSON()])
        }
        if([...el.querySelectorAll('.cg-history .x-button')].some(b=>b.scrollWidth>b.clientWidth+1))out.push(['clipped history control'])
        if(document.documentElement.scrollWidth>innerWidth+1)out.push(['document horizontal scroll',document.documentElement.scrollWidth])
        if(scene.bottom>innerHeight+1)out.push(['game vertical overflow',scene.bottom])
        return out
      })
      let out=await measure()
      // Chromium can report the new viewport while one painted layout is still
      // from its previous size. Persistent overflows still fail the assertion.
      for(let attempt=0;out.length&&attempt<5;attempt++){
        await new Promise(resolve=>setTimeout(resolve,60))
        out=await measure()
      }
      assert.deepEqual(out,[],width+'×'+height)
    }
  }
  const exact=async()=>await page.locator('.cg-target-color').evaluate(el=>'#'+getComputedStyle(el).backgroundColor.match(/[\d]+/g).slice(0,3).map(n=>Number(n).toString(16).padStart(2,'0')).join('').toUpperCase())
  await dimensions()
  await page.getByRole('button',{name:'Начать наблюдение'}).click()
  assert.match(await page.locator('.cg-counter').textContent(),/1 \/ 15/)
  await dimensions()
  await page.getByRole('button',{name:'Ползунки',exact:true}).click()
  await page.getByRole('slider',{name:'Насыщенность'}).press('ArrowRight')
  await page.getByRole('button',{name:'Палитра',exact:true}).click()
  await page.locator('.cg-color-field').press('Shift+ArrowUp')
  const hex=page.getByRole('textbox',{name:'HEX'})
  await hex.fill('#QQQQQQ')
  assert(await page.getByRole('button',{name:'Подтвердить'}).isDisabled())
  await page.getByRole('button',{name:'Меню',exact:true}).click()
  const pausedTime=await page.locator('.cg-counter span').nth(1).textContent()
  await page.clock.fastForward(10_000)
  assert.equal(await page.locator('.cg-counter span').nth(1).textContent(),pausedTime)
  await page.keyboard.press('Escape')
  const target=await exact()
  assert(!(await page.locator('.cg-root').textContent()).includes(target))
  await hex.fill(target.toLowerCase())
  await hex.press('Enter')
  assert.match(await page.locator('.cg-scoreline').textContent(),/1.000.*ΔE 0/)
  await dimensions()
  await page.getByRole('button',{name:'Далее →'}).click()
  await page.clock.fastForward(61_000)
  await page.getByRole('heading',{name:'Время вышло'}).waitFor()
  assert.match(await page.locator('.cg-scoreline').textContent(),/\+0 очков/)
  assert.match(await page.locator('.cg-sample-label').last().textContent(),/Пропуск/)
  await page.clock.fastForward(4_300)
  assert.match(await page.locator('.cg-counter').textContent(),/3 \/ 15/)
  for(let round=3;round<=15;round++) {
    await hex.fill(await exact())
    await page.getByRole('button',{name:'Подтвердить'}).click()
    await page.getByRole('button',{name:round===15?'Итоги':'Далее →',exact:true}).click()
  }
  assert.match(await page.locator('.cg-dock h2').textContent(),/14.000.*15 000/)
  assert.match(await page.locator('.cg-stats').textContent(),/93,33%.*933,33/)
  await dimensions()
  for(let i=1;i<15;i++)await page.getByRole('button',{name:'Следующий раунд',exact:true}).click()
  assert.match(await page.locator('.cg-history').textContent(),/15 \/ 15/)
  assert(await page.getByRole('button',{name:'Следующий раунд',exact:true}).isDisabled())
  await page.reload()
  assert.match(await page.locator('.cg-dock .cg-footer').textContent(),/14.000/)
  const phone=await browser.newContext({viewport:{width:320,height:568},hasTouch:true,isMobile:true,reducedMotion:'reduce'})
  const touch=await phone.newPage()
  touch.on('pageerror',e=>errors.push(e.message))
  await touch.goto(url+'#/games/color-gessr')
  const phoneGate=touch.locator('.gate-form input')
  if(await phoneGate.isVisible()){
    await phoneGate.fill('Gessr Touch');await touch.locator('.gate-form button[type=submit]').tap()
    if(!touch.url().includes('color-gessr'))await touch.goto(url+'#/games/color-gessr')
  }
  await touch.getByRole('button',{name:'Начать наблюдение'}).tap()
  const touchHex=touch.getByRole('textbox',{name:'HEX'})
  const previous=await touchHex.inputValue()
  await touch.locator('.cg-color-field').tap({position:{x:46,y:7}})
  assert.notEqual(await touchHex.inputValue(),previous,'Touch should change saturation and brightness')
  if(process.env.GESSR_SCREENSHOT)await touch.screenshot({path:process.env.GESSR_SCREENSHOT})
  await touch.getByRole('button',{name:'Подтвердить'}).tap()
  assert.match(await touch.locator('.cg-dock h2').textContent(),/Сверка/)
  await phone.close()
  assert.deepEqual(errors,[])
  console.log('Color Gessr actual route: solid neutral backdrop, responsive, complete 15 rounds including timeout, history and saved best passed.')
}finally{await browser?.close();server.kill()}
