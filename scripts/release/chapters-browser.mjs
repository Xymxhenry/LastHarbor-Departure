// Playwright integration lab. Only this test response exposes the existing
// chapter fixtures. No hooks or chapter skips are added to the shipped build.
// This checks entry serialization and restoration, NOT a normal playthrough.
import {chromium} from '@playwright/test'
import assert from 'node:assert/strict'

const software=process.env.SOFTWARE_GL==='1'
const browser=await chromium.launch({
  ...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:{channel:'chrome'}),
  args:software?['--disable-gpu-watchdog','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']:[]
})
const page=await browser.newPage({locale:'en',viewport:{width:960,height:540}})
page.setDefaultTimeout(300000)
const errors=[]
page.on('pageerror',e=>{errors.push(String(e));console.error(e.message)})
page.on('console',m=>{if(m.type()==='error'||m.text().startsWith('[fixture]'))console.error(m.text())})
const lab=`
  window.prepareCrossing=async id=>{
    await repairResources.preload()
    g.game.start({skipIntro:true})
    if(id===1)return
    if(id===5)seedChapter5Trial()
    else if(id===4)seedChapter4Trial()
    else seedChapter3Trial()
    if(id===2) {
      // Use the native resolved guard, equipment and powered entrance. Roll
      // back the trial's CH2 facts. Nobody has visited a shelter at this seam.
      director.reset()
      for(const type of ['pistol-acquired','guard-requested','guard-scanning','guard-warning','guard-hostile'])
        director.event({type})
      director.event({type:'ambush-resolved',method:'isolation'})
      director.event({type:'power-stable'})
      for (const slot of ['rifle','knife']) director.event({type:'equipment-acquired',id:slot})
      director.event({type:'supplies-acquired',ammo:true,flashlight:true})
      director.event({type:'maintenance-open'})
      infectedDirector.reset();infectedDirector.setEnabled(false);safeRooms.reset();entryCrossed=false
      map.reset()
    }
    const [x,z,dx]=[null,null,[-60,-285,-.12],[-60,-190,.12],[-60,-110,-.12],[-40,5,.12]][id]
    previous=new T.Vector3(x-dx,0,z)
    g.player.reset({pos:previous.clone(),yaw:0})
    g.player.enabled=true
    map.update(0)
    g.physics.moveCapsule(g.player.pos,new T.Vector3(dx*20,0,0),.1,.32,1.8,true)
    update(1/60)
    const current=director.current()
    if(current.currentChapter!=='CH'+id)throw Error('Crossing failed '+JSON.stringify([id,current.currentChapter,g.player.pos.toArray(),current.objective]))
    const entry=director.snapshot().checkpoint
    try {validateCheckpoint(entry)}catch(e){console.error('[fixture] '+e.stack);throw e}
  }
`
try {
  await page.route('**/local/campaign-m2.mjs',async route=>{
    const response=await route.fetch(),source=await response.text()
    const at='  return { update, interact, reset, prepareReset:prepareStart'
    assert.equal(source.split(at).length,2)
    await route.fulfill({response,body:source.replace(at,lab+at)})
  })
  // Keep rendering out of this state test. Native WebGL boot still runs.
  await page.addInitScript(()=>{
    const tick=setInterval(()=>{
      if(window.__ready){clearInterval(tick);window.__G.render.frame=()=>{}}
    },10)
  })
  await page.goto(new URL('?q=low&dynres=0&seed=4207',process.env.LASTHARBOR_URL||'http://127.0.0.1:4181/').href)
  await page.waitForFunction(()=>window.__lastHarborMap && !document.documentElement.classList.contains('harbor-loading'))
  for (let id=1;id<=5;id++) {
    const row=await page.evaluate(async id=>{
      const c=window.__lastHarborCampaign,g=window.__G,story=window.__lastHarborNarrative
      // All preparations and transitions are synchronous after the asset load.
      await window.prepareCrossing(id)
      const a=c.readSave()
      if (a.status!=='ready'||a.entry.state.currentChapter!=='CH'+id)
        throw Error('Entry missing '+JSON.stringify([id,a.status,a.entry?.state.currentChapter]))
      const key='lastharbor.chapter',raw=localStorage.getItem(key)
      const collect=()=>{
        const s=c.snapshot(),item=s.chapter
        return {id:item.currentChapter,position:g.player.pos.toArray(),rooms:s.safeRooms.rooms.map(r=>r.entered),
          sections:s.infected.activeSections,kit:window.__lastHarborEquipment.capture().slots,
          flags:item.flags,ammo:s.supplies.consumed,sector:c.viewStats().sector}
      }
      const first=collect()
      if (id>1 && !story.skip())throw Error('Missing chapter card '+id)
      // Simulate the dead screen and title in the same document. The existing
      // smoke suite separately covers an actual page reload for CH1.
      g.game.state='dead'
      g.events.emit('game:state',{state:'dead',prev:'playing'})
      g.game.menus.root.querySelector('[data-act="retry"]').click()
      const retry=collect()
      if(g.game.state!=='playing')throw Error('Retry did not resume')
      g.game.state='title'
      g.events.emit('game:state',{state:'title',prev:'playing'})
      if(!await c.continueGame())throw Error('Continue rejected '+id)
      const continued=collect()
      if(g.game.state!=='playing')throw Error('Continue did not resume')
      if(localStorage.getItem(key)!==raw)throw Error('Unexpected overwrite')
      c.update(0)
      if(id>1&&!story.skip())throw Error('Continued card unavailable '+id)
      return {first,continued,retry,bytes:raw.length}
    },id)
    assert.equal(row.first.id,'CH'+id)
    assert.equal(row.first.sector,['','berth-5','blackbox-yard','berth-6','blockade-control','berth-7'][id])
    assert.deepEqual(row.continued,row.first)
    // Retry preserves briefings read in this run and all physical entry facts.
    if(id>1) {
      assert.ok(row.retry.flags['chapter'+id+'IntroRead'])
      assert.ok(row.retry.flags['chapter'+id+'IntroSkipped'])
      row.first.flags['chapter'+id+'IntroRead']=true
      row.first.flags['chapter'+id+'IntroSkipped']=true
    }
    assert.deepEqual(row.retry,row.first)
    if(id===2)assert.deepEqual(row.first.sections,['ch2.s1'])
    console.log(id,row.bytes,row.first.sector,row.first.position,'restore and retry OK')
  }
  assert.deepEqual(errors,[])
} finally {await browser.close()}
