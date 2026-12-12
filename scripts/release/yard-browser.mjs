// Diagnostic entry via the same chapter fixture as chapters-browser.mjs.
// No hooks into the renderer or input functions. Draw every frame normally.
import { chromium } from '@playwright/test'
import { mkdir,writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { installCrossings } from './chapters-fixture.mjs'

const width=Number(process.env.WIDTH||854),height=Number(process.env.HEIGHT||480)
const frames=Number(process.env.FRAMES||12)
assert.ok(Number.isSafeInteger(frames)&&frames>=12)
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
  const preference=process.env.MOUSE_LOOK||'auto'
  assert.ok(['auto','capture','free'].includes(preference))
  if(preference!=='auto'){
    await page.locator('[data-s="title"] [data-act="settings"]').click()
    await page.locator('#harbor-mouseLook').selectOption(preference)
    await page.locator('[data-act="close-panel"]').click()
  }
  report.mouseLook=preference
  const capture=preference==='capture'||(preference==='auto'&&!software)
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
  if(capture&&!report.entry.pointer)await page.locator('canvas').first().click({position:{x:width/2,y:height/2},force:true})
  if(capture)await page.waitForFunction(()=>!!document.pointerLockElement)
  report.play=await page.evaluate(async frames=>{
    const g=window.__G,t=g.game.run.time,first=g.renderer.info.render.frame,start=performance.now()
    let last=first,callbacks=0,count=0
    // A software renderer can service input while a previous draw is pending.
    // Count only callbacks with an actual render, not subpasses or idle polls.
    while(count<frames) {
      await new Promise(requestAnimationFrame)
      callbacks++
      if(performance.now()-start>240000)throw Error('Timed out waiting for scene draws')
      const current=g.renderer.info.render.frame
      if(current!==last){count++;last=current}
    }
    const gl=g.renderer.getContext()
    gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4))
    const {render}=window.__lastHarborGraphics.snapshot()
    return {elapsed:g.game.run.time-t,state:g.game.state,frames:count,callbacks,draws:last-first,drainedMs:performance.now()-start,
      pointer:!!document.pointerLockElement,mode:g.input.mode,position:g.player.pos.toArray(),
      render,webglLost:gl.isContextLost()}
  },frames)
  assert.equal(report.play.frames,frames)
  console.log('Playing',JSON.stringify(report.play))
  assert.equal(report.play.pointer,capture)
  assert.equal(report.play.mode,capture?'lock':'drag')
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
