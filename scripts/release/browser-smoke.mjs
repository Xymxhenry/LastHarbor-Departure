import { chromium } from '@playwright/test'
import fs from 'node:fs/promises'
import assert from 'node:assert/strict'

const address = new URL(process.env.LASTHARBOR_URL || 'http://127.0.0.1:4181/')
const manifest=JSON.parse(await fs.readFile(new URL('../../dist/release-manifest.json',import.meta.url)))
assert.equal(address.pathname,manifest.base,'Preview URL must match the static package base')
const out = new URL(`../../artifacts/browser-smoke/${manifest.mode}/`,import.meta.url)
await fs.mkdir(out,{recursive:true})
const software=process.env.SOFTWARE_GL==='1'
const browser=await chromium.launch({
  ...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:{channel:'chrome'}),
  headless:true,args:['--autoplay-policy=user-gesture-required',
    ...(software?['--disable-gpu-watchdog','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']:[])]
})
const page=await browser.newPage({locale:'zh-CN',viewport:{width:1280,height:800}})
const uiProbe=process.env.HARBOR_UI_PROBE==='1'
page.setDefaultTimeout(software?300000:90000)
// Separate, explicitly reported fallback for CPU-only CI workers. Exercise
// native WebGL boot, then freeze only 3D drawing. Never use this for FPS.
if(uiProbe)await page.addInitScript(()=>{
  const timer=setInterval(()=>{
    if(!window.__ready)return
    clearInterval(timer)
    window.__G.render.frame=()=>{}
  },10)
})
const report={uiProbe,software,address:address.href,mode:manifest.mode,browser:browser.version(),scope:'Title, Chapter 1 opening, input/audio, menu, refresh and static assets; no full playthrough',errors:[]}
page.on('pageerror',error=>report.errors.push(error.stack))
page.on('console',message=>{if(message.type()==='error') report.errors.push(message.text())})
page.on('response',response=>{if(response.status()>=400) report.errors.push(`${response.status()} ${response.url()}`)})
page.on('requestfailed',request=>{if(request.failure()?.errorText!=='net::ERR_ABORTED') report.errors.push(`${request.failure()?.errorText} ${request.url()}`)})
async function title(url,reload=false,language='zh-CN') {
  if(reload) await page.reload()
  else await page.goto(url)
  await page.waitForFunction(()=>typeof window.__lastHarborCampaign?.snapshot==='function',null,{timeout:software?300000:90000})
  await page.getByRole('button',{name:language==='en'?/^new game$/i:/^开始行动$/}).waitFor({state:'visible'})
  const snapshot=await page.evaluate(()=>window.__lastHarborCampaign.snapshot())
  assert.equal(snapshot.entry,'campaign-m5-c');assert.equal(snapshot.chapter.currentChapter,'CH1');assert.equal(snapshot.chapter5Trial,false)
  const visibleURL=new URL(page.url())
  assert.equal(visibleURL.pathname,manifest.base)
  assert.equal(visibleURL.searchParams.has('play')||visibleURL.searchParams.has('entry'),false)
  assert.equal(await page.locator('#harbor-locale button:visible').count(),2)
  assert.deepEqual(await page.locator('[data-s=title] .m-actions button:visible').evaluateAll(items=>
    items.map(button=>button.dataset.act||button.id).filter(key=>key!=='harbor-continue')),['deploy','settings'])
  return snapshot
}
try {
  const url=new URL(address);url.search='?q=low&dynres=0&seed=4207'
  // Hold the module graph so the real loading cover must handle the choice.
  const locale=page.locator('#harbor-locale')
  const startModule='**/local/night.mjs'
  let release
  const gate=new Promise(resolve=>{release=resolve})
  await page.route(startModule,async route=>{await gate;await route.continue()},{times:1})
  const entry=title(url.href,false,'en')
  try {
    await locale.getByText('English',{exact:true}).click()
    assert.equal(await page.evaluate(()=>document.documentElement.lang),'en')
    assert.ok(await page.evaluate(()=>document.documentElement.classList.contains('harbor-early')))
  } finally {release()}
  report.entry=await entry
  console.log('English selected before modules loaded and retained at title')
  assert.equal(await page.locator('[data-act="deploy"]').first().textContent(),'New game')
  assert.equal(await page.locator('#harbor-language').inputValue(),'en')
  assert.equal(await locale.locator('[lang=en]').getAttribute('aria-pressed'),'true')
  await locale.getByText('简体中文',{exact:true}).press('Enter')
  assert.match(await page.title(),/末港/)
  assert.equal(await page.locator('#harbor-language').inputValue(),'zh-CN')
  assert.equal(await page.locator('[data-act="deploy"]').first().textContent(),'开始行动')
  assert.equal(await page.evaluate(()=>window.__G.game.state),'title')
  await page.screenshot({path:new URL('title.png',out).pathname})
  // CH5 visual moved out of the critical path. Check the loader, hash, original
  // GLB and JPEG decode at the same URL before checking the complete manifest.
  report.deferred=await page.evaluate(async base=>{
    const module=await import(base+'local/campaign-ch5-repair-asset.mjs')
    const path=base+module.CH5_REPAIR_SOURCE.path
    const seen=performance.getEntriesByType('resource').some(r=>decodeURI(new URL(r.name).pathname)===path)
    const resource=module.deferredRepairAsset(window.__G.THREE)
    await resource.preload()
    const loaded=resource.loaded
    resource.dispose()
    return {seen,loaded}
  },manifest.base)
  assert.deepEqual(report.deferred,{seen:false,loaded:true})
  report.resources=await page.evaluate(()=>performance.getEntriesByType('resource').map(r=>({url:r.name,status:r.responseStatus})))
  const loaded=report.resources.map(r=>decodeURI(new URL(r.url).pathname))
  for(const file of manifest.files.filter(file=>/\.(ogg|glb|jpg)$/.test(file.path))) assert.ok(loaded.includes(manifest.base+file.path),`Resource not loaded: ${file.path}`)
  for(const name of ['campaign-ch5-ending.mjs','campaign-ch5-fuel.mjs','campaign-ch5-battle.mjs']) {
    assert.ok(manifest.files.some(file=>file.path==='local/'+name),`Missing chapter 5 module: ${name}`)
    assert.ok(loaded.includes(manifest.base+'local/'+name),`Chapter 5 module not imported: ${name}`)
  }
  assert.ok(report.resources.every(r=>new URL(r.url).origin===address.origin && new URL(r.url).pathname.startsWith(manifest.base)))
  // Verify the automatic choice, then deliberately exercise real pointer
  // capture even on compatibility renderers where it is now opt-in.
  report.autoInput=await page.evaluate(()=>({
    mode:window.__G.input.mode,software:window.__lastHarborGraphics.snapshot().software
  }))
  assert.equal(report.autoInput.mode,report.autoInput.software?'drag':'lock')
  await page.locator('[data-s="title"] [data-act="settings"]').click()
  await page.locator('#harbor-mouseLook').selectOption('capture')
  await page.locator('[data-act="close-panel"]').click()
  await page.getByRole('button',{name:'开始行动',exact:true}).click()
  await page.waitForFunction(()=>window.__lastHarborNarrative.snapshot().active)
  report.opening=await page.evaluate(()=>window.__lastHarborNarrative.snapshot())
  assert.equal(report.opening.mode,'intro')
  await page.keyboard.press('KeyM')
  assert.equal(await page.evaluate(()=>window.__lastHarborMap.isOpen()),false)
  assert.equal(await page.evaluate(()=>window.__lastHarborCampaign.readSave().status),'ready')
  report.audioAfterClick=await page.evaluate(()=>window.__G.audio.ctx.state)
  assert.equal(report.audioAfterClick,'running')
  await page.screenshot({path:new URL('chapter1-opening.png',out).pathname})
  for(let i=0;i<report.opening.cardCount-1;i++) await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Enter')
  await page.waitForFunction(()=>window.__G.game.state==='playing')
  // Input checks stay at the unarmed chapter entrance; no movement or combat.
  await page.locator('canvas').first().click({position:{x:640,y:400},force:true})
  await page.waitForFunction(()=>!!document.pointerLockElement)
  report.input=await page.evaluate(()=>({pointerLock:!!document.pointerLockElement,mode:window.__G.input.mode,chapter:window.__lastHarborCampaign.snapshot().chapter.currentChapter}))
  assert.equal(report.input.chapter,'CH1')
  await page.keyboard.press('KeyM')
  await page.waitForFunction(()=>window.__lastHarborMap.isOpen())
  assert.equal(await page.evaluate(()=>window.__G.game.state),'paused')
  report.map=await page.evaluate(()=>window.__lastHarborMap.snapshot())
  assert.ok(report.map.objective.id && report.map.chapter==='CH1')
  assert.equal('points' in report.map || 'route' in report.map || 'navigation' in report.map,false)
  assert.doesNotMatch(await page.locator('.lh-map aside').innerText(),/路线|route/i)
  assert.equal(await page.locator('.lh-route-note').count(),0)
  await page.screenshot({path:new URL('map.png',out).pathname})
  await page.keyboard.press('Equal')
  assert.ok(await page.evaluate(()=>window.__lastHarborMap.snapshot().scale)>report.map.scale)
  await page.keyboard.press('Space')
  await page.keyboard.press('Escape')
  await page.waitForFunction(()=>window.__G.game.state==='playing'&&!window.__lastHarborMap.isOpen())
  await page.keyboard.press('KeyN')
  assert.equal(await page.evaluate(()=>window.__lastHarbor.settings.minimap),false)
  await page.keyboard.press('KeyN')
  await page.keyboard.press('KeyP')
  await page.waitForFunction(()=>window.__G.game.state==='paused')
  report.pause=await page.evaluate(()=>({state:window.__G.game.state,menu:window.__G.game.menus.root.textContent}))
  await page.screenshot({path:new URL('pause.png',out).pathname})
  await page.locator('[data-s="paused"] [data-act="settings"]').click()
  assert.equal(await locale.isVisible(),false)
  await page.locator('#harbor-language').selectOption('en')
  assert.equal(await locale.locator('[lang=en]').getAttribute('aria-pressed'),'true')
  await page.locator('#harbor-fps').selectOption('30')
  await page.locator('#harbor-mouseLook').selectOption('free')
  await page.waitForFunction(()=>document.documentElement.lang==='en')
  assert.equal(await page.evaluate(()=>window.__G.game.state),'paused')
  await page.screenshot({path:new URL('settings-en.png',out).pathname})
  report.locale=await page.evaluate(()=>window.__lastHarborI18n.snapshot())
  assert.deepEqual(report.locale.missing,[])
  assert.equal(await page.evaluate(()=>window.__lastHarborGraphics.snapshot().targetFps),30)
  await page.locator('#harbor-language').selectOption('zh-CN')
  await page.locator('[data-act="close-panel"]').click()
  await page.getByRole('button',{name:'继续游戏',exact:true}).click()
  await page.waitForFunction(()=>window.__G.game.state==='playing')
  assert.equal(await page.evaluate(()=>window.__G.input.mode),'drag')
  assert.equal(await page.evaluate(()=>!!document.pointerLockElement),false)
  console.log('Checked controls, map, live language and persistent settings')
  report.reloaded=await title(page.url(),true)
  assert.equal(await page.evaluate(()=>window.__lastHarbor.settings.fps),30)
  assert.equal(await page.evaluate(()=>window.__lastHarbor.settings.mouseLook),'free')
  await page.locator('#harbor-continue').waitFor({state:'visible'})
  page.once('dialog',dialog=>dialog.dismiss())
  await page.locator('[data-act="deploy"]').click()
  assert.equal(await page.evaluate(()=>window.__G.game.state),'title')
  await page.locator('#harbor-continue').click()
  await page.waitForFunction(()=>window.__G.game.state==='playing')
  report.continued=await page.evaluate(()=>window.__lastHarborCampaign.readSave().entry.state.currentChapter)
  assert.equal(report.continued,'CH1')
  report.campaignRoute=await title(new URL('campaign/?q=low&dynres=0&seed=4207',address).href)
  await page.goto(new URL('CREDITS.md',address).href)
  await page.goBack()
  await page.waitForFunction(()=>typeof window.__lastHarborCampaign?.snapshot==='function',null,{timeout:software?300000:90000})
  await page.getByRole('button',{name:'开始行动',exact:true}).waitFor({state:'visible'})
  report.backNavigation=await page.evaluate(()=>window.__lastHarborCampaign.snapshot().chapter.currentChapter)
  assert.equal(report.backNavigation,'CH1')
  assert.deepEqual(report.errors,[])
  report.pass=true
} catch(error) {
  report.pass=false;report.failure=error.stack;process.exitCode=1
  report.diagnostic=await page.evaluate(()=>({body:document.body.innerText.slice(-2000),fatal:window.__fatal,state:window.__G?.game?.state,narrative:window.__lastHarborNarrative?.snapshot()})).catch(()=>null)
} finally {
  await fs.writeFile(new URL('browser-smoke.json',out),JSON.stringify(report,null,2)+'\n')
  await browser.close()
}
console.log(JSON.stringify({pass:report.pass,mode:report.mode,browser:report.browser,errors:report.errors,failure:report.failure,diagnostic:report.pass ? undefined : report.diagnostic},null,2))
