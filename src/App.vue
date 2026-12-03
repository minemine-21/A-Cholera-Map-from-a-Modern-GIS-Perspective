<script setup lang="ts">
import {ref,onMounted} from 'vue'
import {load,dataset,failure} from './data'
const dialog=ref<HTMLDialogElement>()
onMounted(load)
</script>
<template><header><div class="mast"><RouterLink to="/" class="brand"><span class="logo" aria-hidden="true"><i></i></span> 现代GIS视角下的霍乱地图</RouterLink><nav aria-label="主导航"><RouterLink to="/">概览</RouterLink><RouterLink to="/patterns">点格局</RouterLink><RouterLink to="/pumps">水泵分区</RouterLink></nav><button class="methodbtn" @click="dialog?.showModal()">数据与方法 </button></div></header>
<main v-if="dataset"><RouterView :key="$route.path"/></main><main v-else role="status">{{failure||'正在读取地图资料…'}} <button v-if="failure" @click="load">重试</button></main>
<dialog ref="dialog" @click="($event.target===dialog)&&dialog?.close()"><div class="dialoginner"><button class="close" @click="dialog?.close()" autofocus aria-label="关闭数据与方法">×</button><h2>数据与方法</h2><h3>记录与底图</h3><p>地图展示了 1854 年调查记录中的死亡地点和水泵。一个地点可对应多例死亡。灰度街图采用现代街道数据，街道形态与 1854 年可能有差异。</p><h3>分析范围</h3><p>各项分析共用一个固定研究窗，面积 0.60 km²。缩放地图不会改变计算范围。</p><h3>统计口径</h3><p>样方与高斯核密度按死亡数加权，以例/km² 表达记录强度。人口分母缺失，无法据此推算患病率。核密度在研究窗边缘受边界效应影响。</p><p>最近邻与 K/L 使用 250 个不同地点。CSR 假设地点在研究窗内独立、均匀分布。K/L 使用平移边界校正与 199 次随机模拟；95% 逐点包络用于探索单个距离尺度。</p><p>泰森分区按直线距离分配地点。判断历史饮水行为和暴露需要其他史料。</p></div></dialog></template>