import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {quadrats,nearest,districts,ripley,density,field,W,cols,type Site} from '../src/analysis/spatial'
const read=(name:string)=>JSON.parse(readFileSync(new URL('../public/data/'+name+'.json',import.meta.url),'utf8'))
const sites:Site[]=read('deaths'),pumps:Site[]=read('pumps')
test('样方计数与裁切面积',()=>{
 for(const size of [25,50,100,150,200]){
  const cells=quadrats(sites,size)
  assert.equal(cells.reduce((s,c)=>s+c.deaths,0),489)
  assert.equal(cells.reduce((s,c)=>s+c.sites,0),250)
  assert.equal(cells.reduce((s,c)=>s+c.area,0),600000)
  if(size===50){assert.equal(cells.length,240);assert.equal(cells.filter(c=>c.sites).length,54);assert.equal(cells[8*15+5].value,15200)}
 }
})
test('八处分区归属',()=>{
 const zones=districts(sites,pumps)
 assert.deepEqual(zones.map(z=>[z.sites.length,z.value]),[[171,340],[36,65],[2,5],[0,0],[19,40],[13,27],[0,0],[9,12]])
 assert.ok(Math.abs(zones.reduce((s,c)=>s+c.area,0)-600000)<.1)
})
test('地点间距及平移校正统计',()=>{
 const nn=nearest(sites),kl=ripley(sites)
 assert.ok(Math.abs(nn.observed-10.0596)<.0001);assert.ok(Math.abs(nn.R-.41068)<.00001)
 assert.ok(Math.abs(kl.K[19]-152596.316)<.001);assert.ok(Math.abs(kl.L[19]-120.393)<.001)
 assert.equal(kl.K.length,40);assert.equal(read('csr').K[0].length,40)
})
test('加权核密度和峰坐标',()=>{
 const point={id:'x',x:W[0]+202.5,y:W[3]-202.5,count:1}
 const grid=density([point],60),twice=density([{...point,count:2}],60)
 assert.equal(grid.length,24000);assert.ok(grid.every(v=>Number.isFinite(v)&&v>=0))
 assert.equal(twice[40*cols+40],2*Math.max(...grid))
 const {peaks}=field(grid,60,90,true);assert.deepEqual(peaks.map(p=>[p.x,p.y]),[[point.x,point.y]])
})