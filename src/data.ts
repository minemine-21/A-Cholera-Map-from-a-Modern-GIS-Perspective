import {shallowRef,ref} from 'vue'
import {W,radii,type Site} from './analysis/spatial'
export type Envelope={K:number[][],L:number[][],n:number,extent:number[],algorithm:string,radiiM:number[]}
type Meta={crs:string,studyExtent:number[],raster:{path:string,extent:number[],width:number,height:number},attribution:string}
export const dataset=shallowRef<{sites:Site[],pumps:Site[],meta:Meta}>()
export const csr=shallowRef<Envelope>(), failure=ref(''),csrWarning=ref('')
export const asset=(path:string)=>import.meta.env.BASE_URL+path
async function read(name:string){const r=await fetch(asset('data/'+name+'.json'));if(!r.ok)throw Error(name+' '+r.status);return r.json()}
export async function load(){
 try{
   const [meta,sites,pumps]=await Promise.all(['meta','deaths','pumps'].map(read))
   if(meta.crs!=='EPSG:27700'||String(meta.studyExtent)!==String(W)||sites.length!==250||pumps.length!==8)throw Error('数据口径与研究窗不一致')
   dataset.value={meta,sites,pumps}
   try{
    const e=await read('csr') as Envelope
    if(e.n!==sites.length||String(e.extent)!==String(W)||String(e.radiiM)!==String(radii)||e.algorithm!=='translation-v1'||![e.K,e.L].every(b=>b?.length===2&&b.every(s=>s.length===40&&s.every(Number.isFinite))))throw Error()
    csr.value=e
   }catch{csrWarning.value='模拟包络不可用，请重新生成 csr.json。仍可查看观测曲线。'}
 }catch(e){failure.value='地图数据加载失败：'+String(e)}
}