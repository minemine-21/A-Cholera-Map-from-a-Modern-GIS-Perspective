import { Delaunay } from 'd3-delaunay'
import { contours } from 'd3-contour'

export type Site = {id:string,x:number,y:number,count?:number,name?:string}
export type Area = {rings:number[][][][], value:number, label:string, detail:string, id?:string}
export type Peak = {x:number,y:number,value:number}
export const W:[number,number,number,number] = [529100,180600,529850,181400]
export const A = (W[2]-W[0])*(W[3]-W[1])
export const radii = Array.from({length:40},(_,i)=>(i+1)*5)
export const fmt = (x:number,d=0)=>x.toLocaleString('zh-CN',{maximumFractionDigits:d})
const distance=(a:Site,b:Site)=>Math.hypot(a.x-b.x,a.y-b.y)

export function quadrats(sites:Site[],size:number){
  const cols=Math.ceil((W[2]-W[0])/size), rows=Math.ceil((W[3]-W[1])/size)
  const cells=Array.from({length:rows*cols},(_,i)=>{
    const col=i%cols,row=Math.floor(i/cols), x=W[0]+col*size,y=W[1]+row*size
    const right=Math.min(x+size,W[2]),top=Math.min(y+size,W[3])
    return {col,row,sites:0,deaths:0,area:(right-x)*(top-y),rings:[[[[x,y],[right,y],[right,top],[x,top],[x,y]]]]}
  })
  for(const s of sites){
    const col=Math.min(cols-1,Math.floor((s.x-W[0])/size)),row=Math.min(rows-1,Math.floor((s.y-W[1])/size))
    const cell=cells[row*cols+col]; cell.sites++; cell.deaths+=s.count!
  }
  return cells.map(c=>({...c,value:c.deaths*1e6/c.area,label:'样方 ('+[c.col,c.row].join(', ')+')',
    detail:fmt(c.area)+' m² · '+c.sites+' 个地点 · '+c.deaths+' 例死亡 · '+fmt(c.deaths*1e6/c.area)+' 例/km²'}))
}

export function districts(sites:Site[],pumps:Site[]){
  const vor=Delaunay.from(pumps,p=>p.x,p=>p.y).voronoi(W)
  return pumps.map((p,i)=>{
    const ring=vor.cellPolygon(i)!
    const area=Math.abs(ring.slice(1).reduce((sum,b,j)=>sum+(ring[j][0]-W[0])*(b[1]-W[1])-(b[0]-W[0])*(ring[j][1]-W[1]),0))/2
    return {id:p.id,label:p.id,detail:p.name||'水泵分区',rings:[[ring]],area,value:0,sites:[] as string[]}
  }).map((zone,i)=>{
    for(const s of sites){
      const ds=pumps.map(p=>distance(p,s)),min=Math.min(...ds)
      if(ds.findIndex(d=>d<=min+1e-8)===i){zone.sites.push(s.id); zone.value+=s.count!}
    }
    return zone
  })
}

export function nearest(sites:Site[]){
  const links=sites.map(s=>{
    let best=Infinity, to=s
    for(const other of sites){const d=distance(s,other); if(s!==other && d<best){best=d;to=other}}
    return {from:s,to,d:best}
  })
  const observed=links.reduce((a,b)=>a+b.d,0)/sites.length, expected=.5*Math.sqrt(A/sites.length)
  return {links,observed,expected,R:observed/expected}
}
export function ripley(sites:Site[]){
  const bins=radii.map(()=>0)
  for(let i=0;i<sites.length;i++)for(let j=i+1;j<sites.length;j++){
    const dx=Math.abs(sites[i].x-sites[j].x),dy=Math.abs(sites[i].y-sites[j].y)
    const idx=Math.max(0,Math.ceil(Math.hypot(dx,dy)/5)-1)
    if(idx<bins.length)bins[idx]+=1/((W[2]-W[0]-dx)*(W[3]-W[1]-dy))
  }
  let sum=0
  const K=bins.map(v=>(sum+=v)*2*A*A/(sites.length*(sites.length-1)))
  return {K,L:K.map((k,i)=>Math.sqrt(k/Math.PI)-radii[i])}
}
export const cols=150,rows=160,step=5
export function density(sites:Site[],h:number){
  const values=new Float64Array(cols*rows)
  // A Gaussian separates into two one-dimensional factors.
  for(const s of sites){
    const xs=Array.from({length:cols},(_,c)=>Math.exp(-.5*((W[0]+(c+.5)*step-s.x)/h)**2))
    for(let r=0;r<rows;r++){
      const factor=s.count!*1e6/(2*Math.PI*h*h)*Math.exp(-.5*((W[3]-(r+.5)*step-s.y)/h)**2)
      for(let c=0;c<cols;c++)values[r*cols+c]+=factor*xs[c]
    }
  }
  return values
}
export function field(values:Float64Array,h:number,percent:number,hot:boolean){
  const max=Math.max(...values), sorted=hot?values.slice().sort():null
  const levels=sorted?[sorted[Math.ceil(percent/100*values.length)-1]]:[.08,.22,.4,.6,.8].map(f=>f*max)
  const areas=contours().size([cols,rows]).thresholds(levels)(Array.from(values)).map(c=>({
    value:c.value,label:'密度等值面',detail:'≥ '+fmt(c.value,1)+' 例/km²',
    rings:c.coordinates.map(poly=>poly.map(ring=>ring.map(([u,v])=>[W[0]+step*u,W[3]-step*v])))
  }))
  const peaks:Peak[]=[]
  if(hot){
    const seen=new Uint8Array(values.length),candidates:number[]=[]
    for(let i=0;i<values.length;i++){
      if(seen[i]||values[i]<levels[0])continue
      let isPeak=true
      const stack=[i];seen[i]=1
      while(stack.length){
        const cur=stack.pop()!,r=Math.floor(cur/cols),c=cur%cols
        for(let y=Math.max(0,r-1);y<=Math.min(rows-1,r+1);y++)
          for(let x=Math.max(0,c-1);x<=Math.min(cols-1,c+1);x++){
            const j=y*cols+x
            if(values[j]>values[i])isPeak=false
            if(!seen[j]&&values[j]===values[i]){seen[j]=1;stack.push(j)}
          }
      }
      if(isPeak)candidates.push(i)
    }
    for(const i of candidates.sort((a,b)=>values[b]-values[a]||a-b)){
      const x=W[0]+(i%cols+.5)*step,y=W[3]-(Math.floor(i/cols)+.5)*step
      if(peaks.every(p=>Math.hypot(x-p.x,y-p.y)>=h))peaks.push({x,y,value:values[i]})
    }
  }
  return {areas,levels,peaks,max}
}