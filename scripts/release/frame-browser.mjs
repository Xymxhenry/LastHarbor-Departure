// Separate from the performance benchmark. Read back actual CH1 scene pixels
// before presentation. Synchronous GPU readback makes these timings unusable.
import {chromium} from '@playwright/test'
import assert from 'node:assert/strict'

const browser=await chromium.launch({
  ...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:{channel:'chrome'}),
  args:process.env.SOFTWARE_GL==='1'?['--disable-gpu-watchdog','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']:[]
})
try {
  const errors=[]
  const page=await browser.newPage({viewport:{width:768,height:432},locale:'zh-CN'})
  page.on('pageerror',e=>errors.push(String(e)))
  page.setDefaultTimeout(240000)
  await page.goto(process.env.LASTHARBOR_URL||'http://127.0.0.1:4181/')
  await page.waitForFunction(()=>window.__lastHarborMap&&!document.documentElement.classList.contains('harbor-loading'))
  const samples=await page.evaluate(async()=>{
    document.querySelector('[data-act="deploy"]').click()
    const story=window.__lastHarborNarrative
    for(let i=1;i<story.snapshot().cardCount;i++)story.next()
    story.start()
    const g=window.__G,gl=g.renderer.getContext(),original=g.render.frame
    const select=document.getElementById('harbor-quality')
    const readings=[]
    try {
      for(const mode of ['auto','medium','low','auto']){
        select.value=mode;select.dispatchEvent(new Event('change'))
        await new Promise((resolve,reject)=>{
          let frames=0
          g.render.frame=function(...args){
            try{
              original.apply(this,args)
              if(g.game.state!=='playing')return
              if(gl.isContextLost())throw Error('Context lost')
              const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,pixels=new Uint8Array(w*h*4)
              gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
              let lit=0
              for(let i=0;i<pixels.length;i+=4)if(pixels[i]+pixels[i+1]+pixels[i+2]>24)lit++
              readings.push({mode,quality:g.quality.name,frame:frames,lit:lit/(w*h)})
              if(++frames===3){g.render.frame=original;resolve()}
            }catch(error){reject(error)}
          }
        })
      }
    }finally{g.render.frame=original}
    return readings
  })
  console.log(JSON.stringify(samples))
  assert.equal(samples.length,12)
  assert.ok(samples.every(s=>s.lit>.01),'Black CH1 scene')
  assert.ok(samples.filter(s=>s.mode!=='auto').every(s=>s.mode===s.quality))
  assert.deepEqual(errors,[])
}finally{await browser.close()}
