<script setup lang="ts">
import {computed,ref,shallowRef,watch,onBeforeUnmount,defineAsyncComponent} from 'vue'
import {useRoute} from 'vue-router'
import {dataset,csr,csrWarning} from './data'
import {districts,nearest,quadrats,radii,fmt,type Area,type Peak} from './analysis/spatial'
import {densityPalette} from './symbols'
import AtlasMap from './components/AtlasMap.vue'
const Plot=defineAsyncComponent(()=>import('./components/Plot.vue'))
const route=useRoute(), home=route.path==='/', pumpsPage=route.path==='/pumps'
const {sites,pumps}=dataset.value!
const methods=[['grid','样方'],['kde','核密度'],['hot','密度热点'],['nn','最近邻'],['kl','K/L 函数']]
const mode=ref(home?'home':pumpsPage?'pumps':'kde'),h=ref(60),cell=ref(50),percent=ref(90),metric=ref<'K'|'L'>('L'),ri=ref(19)
const selected=ref(''),showSites=ref(true),showPumps=ref(true),showWindow=ref(!home),opacity=ref(72)
const zones=computed(()=>districts(sites,pumps)),ranked=computed(()=>zones.value.slice().sort((a,b)=>b.value-a.value)),zone=computed(()=>zones.value.find(z=>z.id===selected.value))
const nn=computed(()=>nearest(sites)),link=computed(()=>mode.value==='nn'?nn.value.links.find(l=>l.from.id===selected.value):undefined)
const cells=computed(()=>quadrats(sites,cell.value))
type Field={areas:Area[],levels:number[],peaks:Peak[],max:number}
const output=shallowRef<Field>(),curve=shallowRef<{K:number[],L:number[]}>(),busy=ref(false),error=ref('')
let seq=0,worker:Worker|undefined
watch([mode,h,percent],()=>{
 const id=++seq;output.value=undefined;busy.value=false;error.value=''
 if(!['kde','hot','kl'].includes(mode.value))return
 busy.value=true
 worker??=new Worker(new URL('./analysis/worker.ts',import.meta.url),{type:'module'})
 worker.onmessage=({data})=>{if(data.id!==seq)return;busy.value=false;if(data.error)error.value=data.error;else if(data.curve)curve.value=data.curve;else output.value=data}
 worker.onerror=()=>{busy.value=false;error.value='计算失败，请重新选择方法。';worker?.terminate();worker=undefined}
 worker.postMessage({id,mode:mode.value,sites,h:h.value,p:percent.value})
},{immediate:true})
watch(mode,()=>selected.value='')
onBeforeUnmount(()=>worker?.terminate())
const areas=computed(()=>pumpsPage?zones.value:mode.value==='grid'?cells.value:output.value?.areas||[])
const levels=computed(()=>{if(mode.value!=='grid')return output.value?.levels||[];const max=Math.max(...cells.value.map(c=>c.value));return [1,.2*max,.4*max,.6*max,.8*max]})
const palette=computed(()=>densityPalette(mode.value))
function pick(kind:string,id:string){
 if(pumpsPage){selected.value=kind==='site'?zones.value.find(z=>z.sites.includes(id))?.id||'':id}
 else if(mode.value==='nn'&&kind==='site')selected.value=id
}
const explanations:Record<string,string>={
 grid:'从研究窗西南角铺设网格，按裁切后的实际面积计算密度。改变边长可观察聚集形态与密度极值的变化。',
 kde:'将每处记录按死亡数加权，用高斯核平滑至 5 m 格网。带宽越大，局部高值越平滑。不同带宽请对照各自的图例。',
 hot:'提取达到所选分位数的连续高值区，以三角形标注局部峰。热点描述相对高值，显著性可在 K/L 面板中探索。',
 nn:'以地点为样本，比较实测最近邻距离与均匀随机基线。有限研究窗会影响理论期望。',
 kl:'按距离累计地点对，并用平移法校正边界。包络来自 199 次 CSR 模拟，反映各半径的逐点波动范围。'}
const tt=computed(()=>pumpsPage?'水泵最近邻分区':methods.find(m=>m[0]===mode.value)?.[1]||'死亡地点与水泵')
const mapTitle=computed(()=>home?'死亡地点分布':tt.value)
const unit=computed(()=>metric.value==='K'?'m²':'m')
const theory=computed(()=>radii.map(r=>metric.value==='K'?Math.PI*r*r:0))
const plot=computed(()=>{
 const key=metric.value, e=csr.value?.[key]
 const series=(name:string,data:number[],color:string,dashed=false)=>({name,data,type:'line',symbol:'none',lineStyle:{color,width:dashed?1.3:2.5,type:dashed?'dashed':'solid'},itemStyle:{color}})
 return {grid:{left:65,right:14,top:32,bottom:30},tooltip:{trigger:'axis',valueFormatter:(v:number)=>fmt(v,2)+' '+unit.value},xAxis:{type:'category',data:radii,name:'m',nameGap:3},yAxis:{type:'value',name:unit.value,axisLabel:{formatter:(v:number)=>Math.abs(v)>=1000?v/1000+'k':v}},series:[...(e?[series('包络下界',e[0],'#748a82',true),series('包络上界',e[1],'#748a82',true)]:[]),series('理论值',theory.value,'#244e60',true),series('观测值',curve.value?.[key]||[],'#a74832')]}
})
const bar=computed(()=>({grid:{left:38,right:36,top:4,bottom:12},tooltip:{trigger:'item'},xAxis:{type:'value',show:false},yAxis:{type:'category',inverse:true,data:ranked.value.map(z=>z.id),axisLine:{show:false},axisTick:{show:false}},series:[{type:'bar',barWidth:10,data:ranked.value.map(z=>({value:z.value,itemStyle:{color:z.id===(selected.value||'P01')?'#a34832':'#829998'}})),label:{show:true,position:'right'}}]}))
const interpretation=computed(()=>{
 const e=csr.value?.[metric.value],v=curve.value?.[metric.value][ri.value]
 if(!e||v===undefined)return ''
 return v>e[1][ri.value]?'观测值高于包络上界，该尺度上地点相对 CSR 更集中。':v<e[0][ri.value]?'观测值低于包络下界，该尺度上地点相对 CSR 更离散。':'观测值位于该尺度的 CSR 逐点包络内。'
})
</script>
<template><div class="workspace">
<section class="mapcard" :aria-label="mapTitle"><AtlasMap :mode="mode" :areas="areas" :levels="levels" :peaks="output?.peaks||[]" :selected="selected" :members="zone?.sites||[]" :link="link" v-bind="{showSites,showPumps,showWindow,opacity}" @pick="pick"/>

<div class="map-chip"><i></i><template v-if="!home">伦敦 · 苏荷区 <span>/</span></template>{{mapTitle}}</div>
<details class="layers"><summary>图层设置</summary><div><label><input type="checkbox" v-model="showSites">死亡地点</label><label><input type="checkbox" v-model="showPumps">水泵</label><label><input type="checkbox" v-model="showWindow">研究窗</label><label>底图 {{opacity}}% <input type="range" v-model.number="opacity" min="0" max="100"></label></div></details></section>
<aside class="sidebar"><div v-if="!home" class="sidebar-top"><span class="location">伦敦 · 苏荷区</span><span class="year">1854</span></div>
<h1>{{home?'霍乱地图的由来':pumpsPage?'水泵分区':'点格局分析'}}</h1>
<template v-if="home"><p>霍乱暴发时，人们对这种疾病如何传播仍有争论。医生约翰·斯诺把死者的住址和公共水泵的位置标在同一张街道图上，发现许多死亡地点集中在宽街水泵附近。结合对居民取水习惯的调查，他提出，受污染的饮用水是这次疫情的传播途径。</p>
<div class="stats"><div v-for="s in [['250','记录地点'],['489','死亡例数'],['8','公共水泵']]" :key="s[1]"><strong>{{s[0]}}</strong><span>{{s[1]}}</span></div></div>
<h2>探索地图</h2><div class="routes"><RouterLink to="/patterns"><i class="routeicon pattern-icon">⠿</i><span><b>探索点格局</b><small>比较密度与聚集尺度</small></span><em>›</em></RouterLink><RouterLink to="/pumps"><i class="routeicon district-icon">⬡</i><span><b>查看水泵分区</b><small>按最近水泵比较死亡数</small></span><em>›</em></RouterLink></div></template>
<div v-if="!home&&!pumpsPage" class="tabs" aria-label="分析方法"><button v-for="[k,title] in methods" :key="k" :aria-pressed="mode===k" @click="mode=k">{{title}}</button></div>
<div class="panel" v-if="!home"><template v-if="pumpsPage"><h2>分区统计</h2><p>选择地图或列表中的水泵，查看对应的地点与死亡数。</p><Plot :option="bar" @pick="selected=$event"/><div class="tablehead"><span>水泵</span><span>地点</span><span>死亡 / 例</span><span>面积 / ha</span></div><button class="tablerow" v-for="z in ranked" :key="z.id" :aria-pressed="selected===z.id" @click="selected=z.id"><b>{{z.id}}</b><span>{{z.sites.length}}</span><span>{{z.value}}</span><span>{{fmt(z.area/10000,2)}}</span></button>
<div v-if="zone" class="readout"><b>{{zone.id}} {{zone.id==='P01'?' · Broad Street':''}}</b><p>{{zone.sites.length}} 个地点，{{zone.value}} 例死亡，占全区 {{fmt(zone.value/489*100,1)}}%；面积 {{fmt(zone.area)}} m²。</p><button @click="selected=''">清除选择</button></div><p class="hint">分区反映几何上的接近关系，历史取水行为需要其他史料支持。</p></template>
<template v-else><h2>{{mode==='hot'?'密度场热点（描述性）':tt}}</h2><p>{{explanations[mode]}}</p><template v-if="['kde','hot','grid'].includes(mode)"><label v-if="mode==='grid'">样方边长 <select v-model.number="cell"><option v-for="n in [25,50,100,150,200]" :value="n">{{n}} m</option></select></label><label v-else>核带宽 <select v-model.number="h"><option v-for="n in [25,40,60,80,120]" :value="n">{{n}} m</option></select></label><label v-if="mode==='hot'">热点分位数 <select v-model.number="percent"><option v-for="n in [85,90,95]" :value="n">P{{n}}</option></select></label>
<div class="readout" v-if="mode==='grid'"><small>含记录样方 / 全部样方</small><strong>{{cells.filter(c=>c.deaths).length}} / {{cells.length}}</strong><p>点击样方查看地点数、死亡数、面积和密度。</p></div><div class="readout" v-else-if="output"><small>{{mode==='hot'?'热点密度阈值':'最高记录密度'}}</small><strong>{{fmt(mode==='hot'?levels[0]:output.max)}} <sub>例/km²</sub></strong><p>{{mode==='hot'?'当前带宽下识别到 '+output.peaks.length+' 个密度峰。':'密度按各地点的死亡数加权。'}}</p></div></template>
<template v-if="mode==='nn'"><div class="readout"><small>最近邻指数 R</small><strong>{{fmt(nn.R,5)}}</strong><p>地点间的平均最近邻距离短于均匀随机基线。</p></div><dl><dt>实测平均距离</dt><dd>{{fmt(nn.observed,4)}} m</dd><dt>CSR 理论期望</dt><dd>{{fmt(nn.expected,4)}} m</dd><dt>样本 / 面积</dt><dd>250 / 0.60 km²</dd></dl><label>查看地点 <select v-model="selected"><option value="">选择地点</option><option v-for="s in sites">{{s.id}}</option></select></label><p v-if="link">{{link.from.id}} → {{link.to.id}} · {{fmt(link.d,2)}} m</p></template>
<template v-if="mode==='kl'"><label>统计量 <select v-model="metric"><option value="K">Ripley K</option><option value="L">中心化 L</option></select></label><Plot v-if="curve" :option="plot"/><p class="chartkey">红实线 · 观测　蓝虚线 · 理论<br>灰绿虚线 · CSR 95% 逐点模拟包络</p><label>距离尺度 <select v-model.number="ri"><option v-for="(r,i) in radii" :value="i">{{r}} m</option></select></label><dl v-if="curve"><dt>观测值</dt><dd>{{fmt(curve[metric][ri],3)}} {{unit}}</dd><dt>理论值</dt><dd>{{fmt(theory[ri],3)}} {{unit}}</dd><template v-if="csr"><dt>逐点包络</dt><dd>{{fmt(csr[metric][0][ri],1)}} ~ {{fmt(csr[metric][1][ri],1)}} {{unit}}</dd></template></dl><p>{{interpretation}}</p><p v-if="csrWarning">{{csrWarning}}</p></template><p role="status" v-if="busy||error">{{error||'正在计算…'}}</p></template></div>
<section class="key"><h2>地图图例</h2><div class="keyrow"><div class="sizekey"><i></i><i></i><i></i></div><span>死亡地点 <small>1 / 5 / 15 例</small></span></div>
<div class="keyrow"><div class="symbolbox"><img src="./pump.svg" alt=""></div><span>公共水泵</span></div>
<div class="keyrow" v-if="mode==='hot'"><div class="symbolbox triangle">▲</div>密度峰</div><div v-if="levels.length" class="colors"><strong>{{mode==='hot'?'热点门槛':'各色级起点'}} · 例/km²</strong><span v-for="(v,i) in levels" :key="v"><i :style="{background:palette[mode==='hot'?4:i]}"></i>{{fmt(v,0)}}</span></div>
</section></aside></div></template>