/** Serve rendered production tree at a non-root GitHub Pages-style base and decode in Chromium. */
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, readdir } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
const root=process.argv[2] ? pathToFileURL(resolve(process.argv[2])+sep) : new URL('../../dist/christmas/art/',import.meta.url);
const items=(await readdir(root)).filter(name=>/^[-a-z\d]+\.webp$/.test(name)).sort();
assert.ok(items.length === 133, 'Build and generate all assets first');
const base='/Pait_Lab/';
const server=createServer(async (req,res)=>{
  const path=new URL(req.url,'http://127.0.0.1').pathname;
  if(path===base){res.setHeader('content-type','text/html');return res.end('<!doctype html><meta charset="utf-8"><title>PAIT art decoder verification</title>');}
  const name=path.startsWith(base+'christmas/art/')&&path.split('/').at(-1);
  if(!name||name.includes(sep)||!items.includes(name)){res.writeHead(404);return res.end();}
  res.setHeader('content-type','image/webp');
  res.end(await readFile(new URL(name,root)));
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let browser;
try {
  browser = await chromium.launch({executablePath:process.env.PAIT_CHROMIUM || undefined});
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2});
  const failures=[];
  page.on('response', r=>{if(r.status()>=400 && !r.url().endsWith('favicon.ico')) failures.push(r.url()+' '+r.status());});
  await page.goto('http://127.0.0.1:'+server.address().port+base);
  const loaded=await page.evaluate(async list=>{
    const report={};
    for(let i=0;i<list.length;i+=8){
      await Promise.all(list.slice(i,i+8).map(async name=>{
        const img=new Image();
        img.src='christmas/art/'+name;
        await img.decode();
        report[name]=[img.naturalWidth,img.naturalHeight];
      }));
    }
    return report;
  },items);
  assert.deepEqual(failures,[]);
  assert.equal(Object.keys(loaded).length,items.length);
  assert.deepEqual(loaded['world.webp'],[1440,900]);
  assert.deepEqual(loaded['biome-6.webp'],[1040,480]);
  console.log(`Chromium: decoded all ${items.length} art assets at ${base} without errors or WebGL.`);
} finally { await browser?.close(); await new Promise(resolve=>server.close(resolve)); }
