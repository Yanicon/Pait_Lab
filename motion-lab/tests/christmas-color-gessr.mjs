import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { fileURLToPath } from 'node:url'
const file=fileURLToPath(new URL('../src/christmas/colorGessr/color.ts',import.meta.url))
const {outputFiles}=await build({entryPoints:[file],bundle:true,write:false,platform:'node',format:'esm'})
const {deltaE2000,hexToLab,hexToHsv,hsvToHex,scoreDelta,normalizeHex,palette,judge}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'))
// Published Sharma–Wu–Dalal supplementary test vectors.
for (const [a,b,expected] of [
 [[50,2.6772,-79.7751],[50,0,-82.7485],2.0425],
 [[50,3.1571,-77.2803],[50,0,-82.7485],2.8615],
 [[50,2.8361,-74.0200],[50,0,-82.7485],3.4412],
 [[50,-1.3802,-84.2814],[50,0,-82.7485],1.0000],
 [[50,0,0],[50,-1,2],2.3669],
 [[50,2.49,-.001],[50,-2.49,.0009],7.1792],
 [[50,2.49,-.001],[50,-2.49,.0011],7.2195],
 [[50,2.5,0],[73,25,-18],27.1492],
 [[36.4612,47.858,18.3852],[36.2715,50.5065,21.2231],1.4146],
 [[60.2574,-34.0099,36.2677],[60.4626,-34.1751,39.4387],1.2644]
]) {
  const d=deltaE2000(a,b)
  assert(Math.abs(d-expected)<=0.00006,[a,b,expected,d].join(' / '))
  assert(Math.abs(d-deltaE2000(b,a))<1e-10)
}
assert.deepEqual(hexToLab('#000000'),[0,0,0])
assert(Math.abs(hexToLab('#FFFFFF')[0]-100)<.00001)
assert.equal(judge('#1300AA','#1300AA').score,1000)
assert.equal(judge('#FFFFFF','#000000').score,0)
assert.deepEqual(judge('#123456',null),{target:'#123456',guess:null,deltaE:null,score:0})
assert.equal(scoreDelta(25.55),745)
assert.equal(scoreDelta(140),0)
assert.equal(normalizeHex(' 01F '),'#0011FF')
assert.equal(normalizeHex('ABCG'),null)
for(let x=0;x<4096;x++){
 const target='#'+(x*4079).toString(16).padStart(6,'0').toUpperCase()
 assert.equal(hsvToHex(hexToHsv(target)),target)
}
for(let i=0;i<50;i++) {
 const targets=palette()
 assert.equal(targets.length,15)
 assert.equal(new Set(targets).size,15)
 assert(targets.every(x=>normalizeHex(x)===x))
}
console.log('Color Gessr: CIEDE2000 reference vectors, HSV/HEX round trip, 15-color runs and scoring passed')
