import { build } from 'esbuild';
import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

// Regenerate offline fallback renders from the map's own geometry.
// Run from motion-lab with optionally PAIT_CHROMIUM=/path/to/chromium.
const { chromium }=createRequire(import.meta.url)('playwright');
const here=new URL('../',import.meta.url);
const resolve=path=>fileURLToPath(new URL(path,here));
const snowData='data:image/webp;base64,'+(await readFile(resolve('public/christmas/materials/snow-diffuse.webp'))).toString('base64');
const {outputFiles}=await build({
  stdin:{
    contents:"export * from './src/christmas/city/model'; export {drawTrain} from './src/christmas/city/locomotive';",
    resolveDir:resolve('./'),
  },
  bundle:true,format:'iife',globalName:'Valley',write:false,
});
const browser=await chromium.launch({
  headless:true,args:['--disable-dev-shm-usage'],
  ...(process.env.PAIT_CHROMIUM?{executablePath:process.env.PAIT_CHROMIUM}:{}),
});
try {
  const page=await browser.newPage();
  await page.addScriptTag({content:outputFiles[0].text});
  for(const [name,w,h] of [['wide',1300,760],['tall',550,1050]]) {
    const encoded=await page.evaluate(async ([w,h,snowData])=>{
      const c=document.createElement('canvas');c.width=w;c.height=h;
      const paint=c.getContext('2d'), frame=Valley.metric(w,h);
      const snow=new Image();snow.src=snowData;await snow.decode();
      Valley.paintBase(paint,frame,0,false,false,snow);
      Valley.drawTrain(paint,frame,.15,true,false);
      return c.toDataURL('image/webp',.88).split(',')[1];
    },[w,h,snowData]);
    await writeFile(resolve('public/christmas/art/valley-'+name+'.webp'),Buffer.from(encoded,'base64'));
    console.log('Prepared valley-'+name+'.webp');
  }
} finally {
  await browser.close();
}
