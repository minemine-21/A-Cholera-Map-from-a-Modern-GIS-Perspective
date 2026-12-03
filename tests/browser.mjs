import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
const executablePath=process.env.CHROME_PATH || [
 'C:/Program Files/Google/Chrome/Application/chrome.exe',
 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
 '/usr/bin/google-chrome','/usr/bin/chromium'].find(existsSync)
const browser=await chromium.launch({executablePath,headless:true})
const page=await browser.newPage({viewport:{width:1366,height:850}})
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
page.on('response',r=>{if(r.status()>=400)errors.push(r.url()+' '+r.status())})
const base=process.argv[2]||'http://127.0.0.1:4185/'
try{
 await page.goto(base)
 await page.locator('.maphost canvas').first().waitFor()
 await page.getByRole('button',{name:'数据与方法'}).click()
 await page.getByRole('dialog').waitFor()
 await page.keyboard.press('Escape')
 await page.getByText('探索点格局').click()
 await page.getByText('最高记录密度').waitFor()
 await page.getByLabel('核带宽').selectOption('25')
 await page.getByLabel('核带宽').selectOption('120')
 await page.getByText('最高记录密度').waitFor()
 await page.getByRole('button',{name:'密度热点',exact:true}).click()
 await page.getByLabel('热点分位数').selectOption('95')
 await page.getByText('热点密度阈值').waitFor()
 await page.getByRole('button',{name:'样方',exact:true}).click()
 await page.getByText('54 / 240').waitFor()
 await page.getByRole('button',{name:'最近邻',exact:true}).click()
 await page.getByLabel('查看地点').selectOption('D001')
 await page.getByText('D001 →').waitFor()
 await page.getByRole('button',{name:'K/L 函数'}).click()
 await page.getByText('120.393 m',{exact:true}).waitFor()
 await page.getByLabel('统计量').selectOption('K')
 await page.getByText('152,596.316 m²',{exact:true}).waitFor()
 await page.reload()
 await page.getByText('最高记录密度').waitFor()
 await page.setViewportSize({width:390,height:844})
 await page.getByRole('link',{name:'水泵分区',exact:true}).click()
 await page.reload()
 await page.locator('.tablerow').first().click()
 await page.getByText(/171 个地点，340 例死亡/).waitFor()
 await page.getByRole('button',{name:'清除选择'}).click()
 assert.equal(await page.locator('.tablerow[aria-pressed=true]').count(),0)
 await page.getByText('图层设置',{exact:true}).click()
 await page.getByLabel('死亡地点',{exact:true}).uncheck()
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 assert.deepEqual(errors,[])
 console.log('首页、五种分析、分区选择、路由刷新与 390 px 布局通过：'+base)
}finally{await browser.close()}