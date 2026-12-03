<script setup lang="ts">
import {ref,onMounted,onBeforeUnmount,watch} from 'vue'
import Map from 'ol/Map'
import View from 'ol/View'
import Feature from 'ol/Feature'
import {Point,LineString,MultiPolygon,Polygon} from 'ol/geom'
import {fromExtent} from 'ol/geom/Polygon'
import VectorSource from 'ol/source/Vector'
import Static from 'ol/source/ImageStatic'
import VectorLayer from 'ol/layer/Vector'
import ImageLayer from 'ol/layer/Image'
import {Style,Stroke,Fill,Circle as Dot,Icon,Text,RegularShape} from 'ol/style'
import ScaleLine from 'ol/control/ScaleLine'
import {defaults as interactions} from 'ol/interaction'
import proj4 from 'proj4'
import {register} from 'ol/proj/proj4'
import {densityPalette} from '../symbols'
import {dataset,asset} from '../data'
import {W,fmt,type Area,type Peak,type Site} from '../analysis/spatial'
const props=defineProps<{mode:string,areas:Area[],levels:number[],peaks:Peak[],selected:string,members:string[],link?:{from:Site,to:Site,d:number},showSites:boolean,showPumps:boolean,showWindow:boolean,opacity:number}>()
const emit=defineEmits<{pick:[kind:string,id:string]}>()
const host=ref<HTMLElement>(),note=ref(''),rasterError=ref(false)
let map:Map, raster:ImageLayer<Static>,observer:ResizeObserver
const vectors=new VectorSource()
const pumpUrl=new URL('../pump.svg',import.meta.url).href
const districtColors=['#dfab80','#83aaa3','#adb9c9','#b1b995','#d9bd88','#9ab5cb','#c4b2b9','#a7b7a4']
const line=(color:string,width=1,dash?:number[])=>new Stroke({color,width,lineDash:dash})
const fill=(color:string)=>new Fill({color})
const label=(value:string,offsetY:number)=>new Text({text:value,font:'bold 11px monospace',fill:fill('#253f4b'),stroke:line('#fffaf0',3),offsetY})
function feature(geometry:Point|LineString|Polygon|MultiPolygon,style:Style,kind:string,id='',detail=''){
 const f=new Feature({geometry,kind,id,detail}); f.setStyle(style);vectors.addFeature(f)
}
function draw(){
 if(!map)return
 const {sites,pumps}=dataset.value!
 vectors.clear(); raster.setOpacity(props.opacity/100)
 props.areas.forEach((a,i)=>{
  const pump=props.mode==='pumps',selected=a.id===props.selected
  const idx=Math.max(0,props.levels.filter(l=>a.value>=l).length-1)
  const color=pump?districtColors[i%8]:densityPalette(props.mode)[props.mode==='hot'?4:Math.min(4,idx)]
  const alpha=pump?(selected?'95':props.selected?'28':'62'):a.value===0?'00':props.mode==='kde'?'df':'ac'
  feature(new MultiPolygon(a.rings),new Style({fill:fill(color+alpha),stroke:pump?line(selected?'#1d5362':'#656e69',selected?3:1.3):props.mode==='grid'?line('#756e5d55',.6):undefined,zIndex:selected?2:1}),'area',a.id,a.label+' ｜ '+a.detail)
 })
 if(props.showWindow)feature(fromExtent(W),new Style({stroke:line('#4f625e',1,[5,5]),zIndex:3}),'window')
 if(props.showSites)for(const s of sites){
  const selected=s.id===props.selected||props.members.includes(s.id)
  feature(new Point([s.x,s.y]),new Style({image:new Dot({radius:2.8*Math.sqrt(s.count!),fill:fill(props.selected&&!selected?'#35414a42':'#393441d9'),stroke:line(selected?'#fff5cb':'#ffffff',selected?2:1)}),zIndex:selected?6:4}),'site',s.id,s.id+' ｜ '+s.count+' 例记录死亡')
 }
 if(props.link){
  const {from,to,d}=props.link
  feature(new LineString([[from.x,from.y],[to.x,to.y]]),new Style({stroke:line('#083f61',3),zIndex:8}),'link','',from.id+' → '+to.id+' ｜ '+fmt(d,2)+' m')
 }
 for(const p of props.peaks)feature(new Point([p.x,p.y]),new Style({image:new RegularShape({points:3,radius:8,fill:fill('#78291f'),stroke:line('#fff',2)}),text:label(fmt(p.value),-16),zIndex:9}),'peak','','峰值 '+fmt(p.value,1)+' 例/km²')
 if(props.showPumps)for(const p of pumps){
  const sel=p.id===props.selected
  feature(new Point([p.x,p.y]),new Style({image:new Icon({src:pumpUrl,anchor:[.5,1],scale:sel?1.25:1}),text:label(p.id,-38),zIndex:10}),'pump',p.id,p.id+(p.name?' · '+p.name:'')+' 水泵')
 }
}
function fit(){if(map&&map.getSize()?.[0])map.getView().fit(W,{padding:[32,28,32,28],duration:0})}
function zoom(delta:number){const v=map.getView();v.animate({zoom:v.getZoom()!+delta,duration:180})}
onMounted(()=>{
 proj4.defs('EPSG:27700','+proj=tmerc +lat_0=49 +lon_0=-2 +k=0.9996012717 +x_0=400000 +y_0=-100000 +ellps=airy +units=m +no_defs')
 register(proj4)
 const m=dataset.value!.meta.raster
 const source=new Static({url:asset(m.path),imageExtent:m.extent,projection:'EPSG:27700'})
 source.on('imageloaderror',()=>rasterError.value=true)
 raster=new ImageLayer({source})
 map=new Map({target:host.value,layers:[raster,new VectorLayer({source:vectors})],controls:[new ScaleLine({units:'metric',minWidth:60})],interactions:interactions({altShiftDragRotate:false,pinchRotate:false,mouseWheelZoom:true}),view:new View({projection:'EPSG:27700',extent:m.extent,showFullExtent:true,enableRotation:false,maxResolution:8,minResolution:.18})})
 observer=new ResizeObserver(()=>{map.updateSize();fit()});observer.observe(host.value!)
 map.on('singleclick',e=>{
  const f=map.forEachFeatureAtPixel(e.pixel,f=>f.get('kind')!=='window'?f:undefined,{hitTolerance:2})
  note.value=f?.get('detail')||''
  if(f)emit('pick',f.get('kind'),f.get('id'))
 })
 draw();fit()
})
watch(()=>[props.mode,props.areas,props.peaks,props.selected,props.members,props.showSites,props.showPumps,props.showWindow,props.opacity,props.link],draw)
watch(()=>[props.mode,props.areas,props.selected],()=>{note.value=''}, {flush:'sync'})
onBeforeUnmount(()=>{observer?.disconnect();map?.setTarget(undefined);map?.dispose()})
</script>
<template><div class="mapwrap"><div class="maphost" ref="host" tabindex="0" aria-label="苏荷区交互地图，方向键平移，加减键缩放"></div>
<div class="north"><b>↑</b>N</div><div class="maptools"><button @click="zoom(1)" aria-label="放大地图">＋</button><button @click="zoom(-1)" aria-label="缩小地图">−</button><button @click="fit" title="回到研究窗" aria-label="回到研究窗">⌖</button></div>
<div v-if="note||rasterError" class="mapnote" role="status">{{note||'灰度底图加载失败，仍可查看专题图层。'}} <button v-if="note" @click="note=''" aria-label="关闭详情">×</button></div></div></template>