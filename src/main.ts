import {createApp} from 'vue'
import {createRouter,createWebHashHistory} from 'vue-router'
import App from './App.vue'
import Page from './Page.vue'
import './style.css'
import 'ol/ol.css'
const router=createRouter({history:createWebHashHistory(),routes:['/','/patterns','/pumps'].map(path=>({path,component:Page})),scrollBehavior:()=>({top:0})})
createApp(App).use(router).mount('#app')