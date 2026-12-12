// Diagnostic entry via the same chapter fixture as chapters-browser.mjs.
// No hooks into the renderer or input functions. Draw every frame normally.
import { chromium } from '@playwright/test'
import { mkdir,writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { installCrossings } from './chapters-fixture.mjs'

const width=Number(process.env.WIDTH||854),height=Number(process.env.HEIGHT||480)
const software=process.env.SOFTWARE_GL==='1'
const out='artifacts/yard-'+width+'x'+height
await mkdir(out,{recursive:true})
const browser=await chromium.launch({
  ...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:{channel:'chrome'}),
  args:software?['--disable-gpu-watchdog','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']:[]
})
const errors=[], page=await browser.newPage({locale:'en',viewport:{width,height}})
page.setDefaultTimeout(software?240000:90000)
page.on('pageerror',e=>errors.push(e.message))
page.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
const report={browser:browser.version(),software,width,height,fixture:'CH2 crossing + Safe A exterior. No normal playthrough.',errors}
try {
  await installCrossings(page)
  await page.goto(new URL('?q=low&dynres=0&seed=4207',process.env.LASTHARBOR_URL||'http://127.0.0.1:4181/').href)
  await page.waitForFunction(()=>window.__lastHarborMap && !document.documentElement.classList.contains('harbor-loading'))
  console.log('Ready')
  await page.evaluate(async()=>{
    await window.prepareCrossing(2)
    const g=window.__G
    g.player.reset({pos:new g.THREE.Vector3(-120.5,0,-275.5),yaw:Math.PI})
    g.player.enabled=true
    if(!window.__lastHarborNarrative.skip())throw Error('Chapter card missing')
  })
  await page.waitForFunction(()=>window.__G.game.state==='playing' && window.__lastHarborGraphics.snapshot().transitions.at(-1)?.chapter==='CH2')
  // Wait for a live render that sees the new camera rather than the entrance.
  await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))))
  report.entry=await page.evaluate(()=>{
    const g=window.__G,brief=window.__lastHarborGraphics.snapshot()
    return {world:brief.world,render:brief.render,position:g.player.pos.toArray(),
      pointer:!!document.pointerLockElement,input:g.input.mode,transition:brief.transitions.at(-1),
      active:brief.encounter.activeSections,webglLost:g.renderer.getContext().isContextLost()}
  })
  console.log('Entry',JSON.stringify(report.entry))
  assert.equal(report.entry.world.chapter,'CH2')
  assert.equal(report.entry.webglLost,false)
  assert.deepEqual(report.entry.active,['ch2.s1'])
  assert.ok(report.entry.render.tris>0)
  await page.screenshot({path:out+'/exterior.png'})
  if(!report.entry.pointer)await page.locator('canvas').first().click({position:{x:width/2,y:height/2},force:true})
  await page.waitForFunction(()=>!!document.pointerLockElement)
  report.play=await page.evaluate(async()=>{
    const g=window.__G,t=g.game.run.time,first=g.renderer.info.render.frame
    for(let i=0;i<12;i++)await new Promise(requestAnimationFrame)
    return {elapsed:g.game.run.time-t,state:g.game.state,frames:12,draws:g.renderer.info.render.frame-first,
      pointer:!!document.pointerLockElement,mode:g.input.mode,position:g.player.pos.toArray(),
      render:window.__lastHarborGraphics.snapshot().render,webglLost:g.renderer.getContext().isContextLost()}
  })
  console.log('Playing',JSON.stringify(report.play))
  assert.equal(report.play.pointer,true)
  assert.equal(report.play.mode,'lock')
  assert.equal(report.play.state,'playing')
  assert.equal(report.play.webglLost,false)
  assert.ok(report.play.draws>=12 && report.play.elapsed>0)
  await page.keyboard.press('KeyM')
  await page.waitForFunction(()=>window.__lastHarborMap.isOpen()&&!document.pointerLockElement)
  report.map=await page.evaluate(()=>window.__lastHarborMap.snapshot())
  assert.equal(report.map.objective.id,'ch2.berth6')
  assert.equal(await page.evaluate(()=>window.__G.game.state),'paused')
  await page.screenshot({path:out+'/map.png'})
  assert.deepEqual(errors,[])
  console.log('Map OK')
  report.pass=true
} catch(error) {
  report.pass=false
  report.failure=error.message.split('\n')[0]
  throw error
} finally {
  await writeFile(out+'/check.json',JSON.stringify(report,null,2)+'\n')
  await browser.close()
}
