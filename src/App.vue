<script setup lang="ts">
import {ref,onMounted} from 'vue'
import {load,dataset,failure} from './data'
const dialog=ref<HTMLDialogElement>()
onMounted(load)
</script>
<template><header><div class="mast"><RouterLink to="/" class="brand"><span class="logo">▥</span> 苏荷地图集</RouterLink><nav aria-label="主导航"><RouterLink to="/">概览</RouterLink><RouterLink to="/patterns">点格局</RouterLink><RouterLink to="/pumps">水泵分区</RouterLink></nav><button class="methodbtn" @click="dialog?.showModal()">数据与方法 <span>↗</span></button></div></header>
<main v-if="dataset"><RouterView :key="$route.path"/></main><main v-else role="status">{{failure||'正在读取地图资料…'}} <button v-if="failure" @click="load">重试</button></main>
<footer><span>苏荷地图集 · 1854</span><span>Contains Ordnance Survey data © Crown copyright and database right 2013</span></footer>
<dialog ref="dialog" @click="($event.target===dialog)&&dialog?.close()"><div class="dialoginner"><button class="close" @click="dialog?.close()" autofocus aria-label="关闭数据与方法">×</button><small>METHOD NOTES</small><h2>数据与方法</h2><h3>记录与底图</h3><p>Robin Wilson 整理了斯诺历史地图中的死亡记录与水泵。一个地点可对应多例死亡。灰度街图来自现代 Ordnance Survey 数据，街道形态与 1854 年可能有差异。</p><h3>研究窗与坐标</h3><p>英国国家格网 EPSG:27700，单位为米。固定矩形从 [529100, 180600] 至 [529850, 181400]，面积 0.60 km²。缩放地图不会改变计算范围。</p><h3>统计口径</h3><p>样方与高斯核密度按死亡数加权，以例/km² 表达记录强度。人口分母缺失，无法据此推算患病率。核密度在研究窗边缘受边界效应影响。</p><p>最近邻与 K/L 使用 250 个不同地点。CSR 假设地点在研究窗内独立、均匀分布。K/L 使用平移边界校正与 199 次随机模拟；95% 逐点包络用于探索单个距离尺度。</p><p>泰森分区按直线距离分配地点。判断历史饮水行为和暴露需要其他史料。</p><a href="https://johnsnow.rtwilson.com/download.html" target="_blank" rel="noopener">Robin Wilson · Snow GIS 数据来源 ↗</a><br><a href="https://www.ph.ucla.edu/epi/snow.html" target="_blank" rel="noopener">UCLA · John Snow 历史档案 ↗</a></div></dialog></template>