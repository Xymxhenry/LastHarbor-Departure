// Test responses only. The publisher does not include this module.
import assert from 'node:assert/strict'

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

export async function installCrossings(page) {
  await page.route('**/local/campaign-m2.mjs',async route=>{
    const response=await route.fetch(),source=await response.text()
    const at='  return { update, interact, reset, prepareReset:prepareStart'
    assert.equal(source.split(at).length,2)
    await route.fulfill({response,body:source.replace(at,lab+at)})
  })
}
