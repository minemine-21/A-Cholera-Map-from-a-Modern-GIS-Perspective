import {density,field,ripley,type Site} from './spatial'
let grid:Float64Array|undefined, bandwidth=0
self.onmessage=({data}:{data:{id:number,mode:string,sites:Site[],h:number,p:number}})=>{
  try{
    if(data.mode==='kl'){self.postMessage({id:data.id,curve:ripley(data.sites)});return}
    if(!grid||bandwidth!==data.h){grid=density(data.sites,data.h);bandwidth=data.h}
    self.postMessage({id:data.id,...field(grid,data.h,data.p,data.mode==='hot')})
  }catch(e){self.postMessage({id:data.id,error:String(e)})}
}