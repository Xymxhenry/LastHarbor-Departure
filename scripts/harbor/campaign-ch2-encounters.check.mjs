import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createM1State, observeM1Movement } from './campaign-layout.mjs'
import { createChapterDirector } from './chapter-director.mjs'
import { chapter2Depth, crossedChapter2Entrance, crossedChapter2Exit, validChapter2Progress } from './campaign-ch2-encounters.mjs'
import { CH2_SAFE_ZONES, CH2_SECTIONS } from './campaign-ch2-layout.mjs'
import { CH2_INFECTED_DEPLOYMENT } from './campaign-ch2-deployment.mjs'

const point=(x,z,y=0)=>({x,y,z})
const ids=CH2_SECTIONS.map(s=>s.id)
const progress=(depth,finished=false)=>({activeSections:ids.slice(0,depth),enabled:depth>0&&!finished,finished})
const flags={chapter2Entered:true,chapter2IntroRead:true,berth6Reached:false}

test('every legal approach enters a continuous encounter band far from its fixed deployment',()=>{
  for (const p of [null,{},point(-120,-199,NaN),point(-60.01,-302),point(-59,-285),point(-120,-199,-10)]) {
    assert.equal(chapter2Depth(p),0)
  }
  for (const x of [-159.5,-148.5,-125,-120.5,-117.5,-113.5]) {
    assert.equal(chapter2Depth(point(x,-264.01)),1)
    assert.equal(chapter2Depth(point(x,-264)),2)
    assert.equal(chapter2Depth(point(x,-198.01)),2)
    assert.equal(chapter2Depth(point(x,-198)),3)
  }
  for(const [i,{id,bounds}] of CH2_SECTIONS.entries()){
    const cohort=CH2_INFECTED_DEPLOYMENT.filter(a=>a.sectionId===id)
    assert.equal(cohort.length,12)
    for(const {position:p} of cohort){
      // Only the western S2 corridor joins S3. The closed southern
      // container row blocks the eastern portion of that boundary.
      const lateral=i===2?Math.max(0,p.x-CH2_SECTIONS[1].bounds.maxX):0
      const distance=i===0?-67.5-p.x:Math.hypot(lateral,p.z-bounds.minZ)
      assert.ok(distance>=8,`${id} actor too close to activation line: ${distance}`)
    }
  }
})

test('both flat passages advance the map and campaign at native jump height, without counting false crossings',()=>{
  let map=createM1State()
  for (const [crosses,z,side,sector] of [
    [crossedChapter2Entrance,-285,1,'blackbox-yard'],[crossedChapter2Exit,-190,-1,'berth-6']
  ]) {
    const from=point(-60+.1*side,z,.98),to=point(-60-.1*side,z,1)
    assert.ok(crosses(from,to))
    map=observeM1Movement(map,from,to)
    assert.equal(map.sectorId,sector)
    assert.equal(crosses(to,from),false)
    assert.equal(crosses(from,{...to,y:1.5}),false)
    assert.equal(crosses(from,{...to,y:-.6}),false)
    assert.equal(crosses({...from,z:z+7},{...to,z:z+5.5}),false,'diagonal misses the actual mouth')
  }
})

test('checkpoint depth survives backtracking and rejects skipped, premature or stale encounter state',()=>{
  const entry=point(-61,-285),exit=point(-59.5,-190)
  const quiet={...progress(0),enabled:true}
  assert.equal(validChapter2Progress(quiet,flags,entry),true)
  assert.equal(validChapter2Progress(quiet,flags,point(-67.5,-285)),false)
  assert.equal(validChapter2Progress(quiet,{...flags,chapter2IntroRead:false},entry),true)
  const unopened={...flags,chapter2Entered:false,chapter2IntroRead:false}
  assert.equal(validChapter2Progress(progress(0),unopened,entry),true)
  assert.equal(validChapter2Progress(progress(1),unopened,entry),false)
  assert.equal(validChapter2Progress(progress(1),{...flags,chapter2IntroRead:false},entry),true)
  assert.equal(validChapter2Progress(progress(2),{...flags,chapter2IntroRead:false},entry),false)
  assert.equal(validChapter2Progress(progress(1),flags,point(-120,-245)),false)
  assert.equal(validChapter2Progress(progress(2),flags,point(-120,-190)),false)
  assert.equal(validChapter2Progress(progress(3),flags,entry),true)
  assert.equal(validChapter2Progress({...progress(3),activeSections:[ids[0],ids[2]]},flags,entry),false)
  const completed={...flags,berth6Reached:true}
  assert.equal(validChapter2Progress(progress(2,true),completed,exit),false)
  assert.equal(validChapter2Progress(progress(3),completed,exit),false)
  assert.equal(validChapter2Progress(progress(3,true),completed,exit),true)
  assert.equal(crossedChapter2Exit(null,exit),false)
  assert.equal(crossedChapter2Exit(point(-70,-190),exit),false)
  assert.equal(crossedChapter2Exit(exit,point(-61,-190)),false)
  assert.equal(crossedChapter2Exit(point(-61,-197),point(-59.5,-197)),false)
})

for(const visits of ['abc','','a','b','c','ab','ac','bc']){
  test(`mission and retry route to CH3 with visits ${visits||'none'}, no HUD events and no shelter exit prerequisite`,()=>{
    const director=createChapterDirector()
    function event(type,extra={}) { assert.equal(director.event({type,...extra}),true,type) }
    for(const type of ['pistol-acquired','guard-requested','guard-scanning','guard-warning','guard-hostile'])event(type)
    event('ambush-resolved',{method:'isolation'});event('power-stable')
    for(const id of ['rifle','knife'])event('equipment-acquired',{id})
    event('supplies-acquired',{ammo:true,flashlight:true})
    event('maintenance-open');event('chapter2-crossed');event('chapter2-intro-read',{skipped:false});event('blackbox-entered')
    const first=progress(1)
    director.checkpoint({infected:first})
    director.fail()
    assert.deepEqual(director.retry().infected,first)
    for(const [index,room] of CH2_SAFE_ZONES.entries()) {
      const letter=room.id.at(-1)
      if(visits.includes(letter))event(`safe-${letter}-entered`)
      const f=director.current().flags
      assert.equal(f.safeRoomHintShown,false)
      assert.equal(f[`safe${letter.toUpperCase()}Visited`],visits.includes(letter))
      assert.equal(validChapter2Progress(progress(index+1),f,room.position),true)
    }
    const exit=point(-59.5,-190.5)
    assert.equal(crossedChapter2Exit(point(-60.5,-190.5),exit),true)
    event('berth6-entered');event('chapter3-crossed')
    assert.equal(director.current().currentChapter,'CH3')
    assert.equal(validChapter2Progress(progress(3,true),director.current().flags,exit),true)
    if(!visits.includes('c')){
      event('chapter3-intro-read',{skipped:false})
      event('safe-c-entered')
      assert.equal(director.current().flags.safeCVisited,true,'return-trip supply entry stays coherent')
      assert.equal(director.current().currentChapter,'CH3')
      assert.equal(director.event({type:'safe-c-entered'}),false)
    }
  })
}
