<script setup lang="ts">
import {onMounted,onBeforeUnmount,ref,watch} from 'vue'
import * as echarts from 'echarts/core'
import {BarChart,LineChart} from 'echarts/charts'
import {GridComponent,TooltipComponent} from 'echarts/components'
import {CanvasRenderer} from 'echarts/renderers'
echarts.use([BarChart,LineChart,GridComponent,TooltipComponent,CanvasRenderer])
const props=defineProps<{option:Record<string,unknown>}>()
const emit=defineEmits<{pick:[id:string]}>()
const el=ref<HTMLElement>()
let chart:echarts.ECharts,ro:ResizeObserver
onMounted(()=>{chart=echarts.init(el.value!);chart.setOption(props.option);chart.on('click',e=>emit('pick',String(e.name)));ro=new ResizeObserver(()=>chart.resize());ro.observe(el.value!)})
watch(()=>props.option,v=>chart?.setOption(v,true))
onBeforeUnmount(()=>{ro?.disconnect();chart?.dispose()})
</script><template><div class="plot" ref="el"></div></template>