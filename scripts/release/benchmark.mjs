// Run against either release. No chapter jumps or gameplay-state injection.
import { chromium } from '@playwright/test'
import { writeFile } from 'node:fs/promises'
import { strict as assert } from 'node:assert'
const url = new URL(process.env.LASTHARBOR_URL || 'http://127.0.0.1:4181/')
url.search = '?q=low&dynres=0&seed=4207'
const n = Number(process.env.FRAMES || 60)
const width = Number(process.env.WIDTH || 960), height = Number(process.env.HEIGHT || 540)
const browser = await chromium.launch({
  ...(process.env.CHROME_BIN ? {executablePath:process.env.CHROME_BIN} : {channel:'chrome'}),
  args: process.env.SOFTWARE_GL === '1' ? ['--disable-gpu-watchdog','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] : []
})
// A second pairing can exercise the native drag path when headless
// pointer capture runs out of memory. Always label this condition.
const dragOnly=process.env.HARBOR_DRAG_ONLY==='1'
const errors=[]
const page = await browser.newPage({viewport:{width,height},locale:'zh-CN',deviceScaleFactor:1})
page.on('pageerror',e=>{errors.push(String(e));console.error(e)})
page.on('response',r=>{if (r.status()>=400)errors.push(r.url())})
page.setDefaultTimeout(360000)
try {
  if (dragOnly) await page.addInitScript(()=>{
    Object.defineProperty(Element.prototype,'requestPointerLock',{value:undefined,configurable:true})
  })
  await page.addInitScript(()=>{
    const t = performance.now()
    const ready = () => {
      if (!document.documentElement.classList.contains('harbor-loading') && window.__lastHarborCampaign)
        window.readyTime = performance.now()-t
      else setTimeout(ready,25)
    }
    addEventListener('DOMContentLoaded',ready)
  })
  await page.goto(url.href)
  await page.waitForFunction(()=>window.readyTime)
  console.error('Title ready',await page.evaluate(()=>window.readyTime))
  await page.evaluate(()=>{
    document.querySelector('[data-act="deploy"]').click()
    const story=window.__lastHarborNarrative
    if(!story.snapshot().active)throw Error('Intro did not open')
    for(let i=1;i<story.snapshot().cardCount;i++)story.next()
    story.start()
  })
  await page.waitForFunction(()=>window.__G.game.state==='playing')
  const result=await page.evaluate(async n=>{
    const g=window.__G,renderer=g.renderer,gl=renderer.getContext()
    const debug=gl.getExtension('WEBGL_debug_renderer_info')
    async function collect(count,warmup) {
      const pixel=new Uint8Array(4)
      // Drain pending submissions at the edges only. Keep the readback
      // time separate from the distribution of animation callback intervals.
      let start
      const frames=[]
      let last,callbacks=0,previous=renderer.info.render.frame
      const entered=performance.now()
      for(let i=0;i<=count+warmup;i++){
        do {
          await new Promise(requestAnimationFrame)
          callbacks++
          if(performance.now()-entered>360000)throw Error('Timed out waiting for scene draws')
        } while(previous===renderer.info.render.frame)
        previous=renderer.info.render.frame
        if(i===warmup){
          gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
          start=performance.now()
        }
        const t=performance.now()
        if(i>warmup)frames.push(t-last)
        last=t
      }
      gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
      const drainedMs=performance.now()-start
      if(gl.isContextLost())throw Error('WebGL context lost during measurement')
      const sorted=[...frames].sort((a,b)=>a-b),avg=a=>a.reduce((s,t)=>s+t,0)/a.length
      const p=q=>sorted[Math.ceil(q*sorted.length)-1]
      return {frames,callbacks,drainedMs,drainedFPS:1000*count/drainedMs,input:g.input.mode,locked:!!document.pointerLockElement,avgFPS:1000/avg(frames),p50:p(.5),p95:p(.95),p99:p(.99),low1:1000/avg(sorted.slice(-Math.ceil(frames.length*.01))),
        render:{...renderer.info.render},memory:{...renderer.info.memory},buffer:[gl.drawingBufferWidth,gl.drawingBufferHeight],
        position:g.player.pos.toArray(),state:g.game.state}
    }
    return {titleMs:window.readyTime,renderer:debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),
      dpr:devicePixelRatio,entry:await collect(n,4),campaign:window.__lastHarborCampaign.snapshot().chapter.currentChapter}
  },n)
  const data={url:url.href,dragOnly,browser:browser.version(),width,height,n,...result,errors}
  console.log(JSON.stringify(data))
  if(process.argv[2])await writeFile(process.argv[2],JSON.stringify(data,null,2)+'\n')
  assert.equal(result.entry.state,'playing')
  assert.equal(result.campaign,'CH1')
  if(dragOnly)assert.equal(result.entry.input,'drag')
  assert.deepEqual(errors,[])
} finally {await browser.close()}
