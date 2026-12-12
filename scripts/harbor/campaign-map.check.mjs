import test from 'node:test'
import assert from 'node:assert/strict'
import { mapPermitted } from './campaign-map.mjs'
import { mapView, createMapRouter, distance } from './campaign-map-routing.mjs'
import { mapRegion, objectiveLog, optionalLandmarks } from './campaign-objectives.mjs'
import { createCampaignState, applyCampaignEvent } from './campaign-state.mjs'
import { CH2_SAFE_ZONES } from './campaign-ch2-layout.mjs'
import { installChapter2SafeRooms } from './campaign-ch2-safe-rooms.mjs'
import { installChapter3Rescue, CH3_RESCUE_DOOR } from './campaign-ch3-rescue.mjs'
import { loadChapter2, nativeFixture, capsulePath } from './campaign-ch2.check.mjs'
import { nativeChapter3Fixture } from './campaign-ch3.check.mjs'
import { nativeChapter4Fixture } from './campaign-ch4.check.mjs'
import { nativeChapter5Fixture } from './campaign-ch5-warehouse.check.mjs'

const at=(x,z)=>({x,y:0,z})
const facts=(n,flags={},more={})=>({chapter:{currentChapter:'CH'+n,flags:{['chapter'+n+'IntroRead']:true,...flags}},...more})
const current=(f,p=at(0,0))=>objectiveLog(f,p,'en').current
function requireRoute(g,router,p,target,maxArea){
  let r=router.path(p,target,maxArea)
  for(let step=0;r.status==='searching'&&step<40;step++)r=router.path(p,target,maxArea)
  assert.equal(r.status,'route',target.id)
  const points=r.points.map(({x,z})=>at(x,z))
  assert.ok(distance(points.at(-1),target.approach)<=target.range)
  capsulePath(g,points,target.id)
  return points
}

test('map coordinates round-trip at zoom, corners and negative world origins; bearing is north-up',()=>{
  for(const scale of [1,3.5,19.25]){
    const center=at(-125,-266),view=mapView(center,scale,957,542)
    assert.deepEqual(view.screen(center),{x:478.5,y:271})
    for(const p of [center,at(-160,-340),at(29.6,26)])assert.ok(distance(view.world(view.screen(p)),p)<1e-8)
    assert.ok(view.screen(at(-125,-270)).y<271)
  }
  for(const z of CH2_SAFE_ZONES)assert.equal(mapRegion(z.position,'CH2','en').id,z.id)
  assert.equal(mapRegion(at(-147,-251),'CH2','en').id,'ch2.s2')
})

test('M requires live gameplay and never takes over a narrative, pause, panel or death',()=>{
  const g={game:{state:'playing',flow:{},menus:{root:{hasAttribute:()=>false}}},player:{alive:true,enabled:true}}
  assert.equal(mapPermitted(g),true)
  for(const [target,key,value] of [[g.game,'state','paused'],[g.game,'state','intro'],[g.game,'state','complete'],
    [g.player,'enabled',false],[g.player,'alive',false],[g.game.flow,'manualDialogue',true],
    [g.game.menus,'panelOpen',true],[g.game.menus.root,'hasAttribute',()=>true]]){
    const old=target[key];target[key]=value;assert.equal(mapPermitted(g),false);target[key]=old
  }
})

test('CH1 objectives follow director flags through out-of-order gear acquisition without reading localized HUD strings',()=>{
  let chapter=createCampaignState()
  const next=(type,fields={})=>{
    if(type)chapter=applyCampaignEvent(chapter,{type,...fields})
    const state={chapter:{...chapter,objective:'unrelated text'}}
    const en=current(state),cn=objectiveLog(state,at(0,0),'zh-CN').current
    assert.equal(en.id,cn.id)
    assert.doesNotMatch(en.title+en.detail,/\p{Script=Han}/u)
    return en
  }
  assert.equal(next().id,'ch1.booth')
  assert.equal(next('pistol-acquired').id,'ch1.request')
  assert.equal(next('guard-requested').type,'wait')
  next('guard-scanning');next('guard-warning')
  assert.equal(next('guard-hostile').type,'combat')
  assert.equal(next('ambush-resolved',{method:'isolation'}).id,'ch1.power')
  assert.equal(next('power-stable').subtasks.length,3)
  assert.equal(next('equipment-acquired',{id:'knife'}).id,'ch1.rifle')
  assert.equal(next('supplies-acquired',{ammo:true,flashlight:true}).id,'ch1.rifle')
  assert.equal(next('equipment-acquired',{id:'rifle'}).id,'ch1.maintenance')
  assert.equal(next('maintenance-open').id,'ch1.leave')
})

test('CH2 route passes the real three closed booths with zero visits; no shelter is a mission prerequisite',async()=>{
  const {g}=await nativeFixture(),{build}=await loadChapter2()
  const world=build(g);g.input={down:()=>false};g.time={frame:0};g.player={pos:new g.THREE.Vector3(-61.5,0,-285.5)}
  const shelters=installChapter2SafeRooms(g,{equipment:{}})
  try{
    g.physics.build()
    const router=createMapRouter(g),p=at(-61.5,-285.5)
    const f=facts(2),target=current(f)
    assert.equal(target.id,'ch2.berth6')
    assert.equal(optionalLandmarks(f,'en').filter(m=>m.kind==='shelter').length,3)
    const points=requireRoute(g,router,p,target,3)
    assert.ok(points.at(-1).x> -60)
    for(const q of points)assert.ok(!shelters.contains(q))
    const before=router.stats()
    assert.equal(router.path(points[2],target,3).status,'route')
    assert.equal(router.stats().fields,before.fields)
    assert.equal(router.stats().expanded,before.expanded)
    assert.equal(router.path(p,target,2,Infinity).status,'unavailable','locked sector must not produce a route')
  }finally{shelters.dispose();world.dispose()}
})

test('CH3 repair door determines which side to approach before and after testimony',async()=>{
  const f=await nativeChapter3Fixture(),{g}=f
  const V=g.THREE.Vector3
  g.time={frame:1};g.input={down:()=>false,pressed:()=>true}
  g.game={state:'playing'};g.hud={setPrompt(){}}
  const door=installChapter3Rescue(g,{worker:{root:new g.THREE.Group()},getBlockers:()=>[]})
  try{
    const p=at(-58,-190),router=createMapRouter(g),state=facts(3,{},{rescue:{unlocked:false,door:'closed'}})
    const perimeter=current(state,p)
    assert.equal(perimeter.id,'ch3.perimeter')
    requireRoute(g,router,p,perimeter,3)
    state.rescue.unlocked=true
    assert.equal(current(state,p).id,'ch3.shutter')
    state.rescue.door='open'
    assert.equal(current(state,p).id,'ch3.rescue')
    // Close the shutter from inside before checking on Xu. Following the
    // updated route must give an actual interaction with the indoor switch.
    const indoor=at(-43.5,-142)
    door.restore({version:1,unlocked:true,door:'closed',rescued:false})
    state.rescue=door.capture()
    const reopen=current(state,indoor)
    assert.equal(reopen.id,'ch3.inside-shutter')
    assert.ok(reopen.target.x<CH3_RESCUE_DOOR.x)
    const use=(from,target)=>{
      const end=requireRoute(g,router,from,target,3).at(-1)
      const pos=new V(end.x,CH3_RESCUE_DOOR.floor,end.z)
      g.player={alive:true,enabled:true,pos,eye:pos.clone().setY(pos.y+1.6),
        forward:new V(target.target.x-pos.x,0,target.target.z-pos.z).normalize()}
      g.time.frame++
      assert.equal(door.interact(),true)
      state.rescue=door.capture()
      return end
    }
    const bySwitch=use(indoor,reopen)
    assert.equal(state.rescue.door,'open')
    use(bySwitch,current(state,bySwitch))
    assert.equal(state.rescue.rescued,true)
    state.chapter.flags.survivorRescued=true
    assert.equal(current(state,p).id,'ch3.testimony')
    state.rescue.door='closed'
    assert.equal(current(state,indoor).id,'ch3.testimony')
    assert.equal(current(state,p).id,'ch3.shutter')
    Object.assign(state.chapter.flags,{testimonyHeard:true,accessCredentialObtained:true})
    assert.equal(current(state,at(-43,-142)).id,'ch3.leave-room')
    assert.equal(current(state,p).id,'ch3.corridor')
  }finally{door.dispose();f.dispose()}
})

test('CH4 live gate invalidates the route and the console path stays inside the L corridor',async()=>{
  const f=await nativeChapter4Fixture(),{g}=f
  try{
    const router=createMapRouter(g),p=at(-64,-110),flags={blockadeInfectedCleared:true}
    assert.equal(current(facts(4)).target,null)
    const console=current(facts(4,flags))
    const points=requireRoute(g,router,p,console,4)
    assert.ok(points.every(q=>q.x<=-60||q.z>=-4))
    const defense=current(facts(4,{...flags,gateOverrideStarted:true},{elapsed:38.1}))
    assert.equal(defense.type,'defend');assert.match(defense.title,/22 s/)
    const gate=current(facts(4,{...flags,gateOverrideStarted:true,gateOverrideAccepted:true,gatePhysicallyOpen:true}))
    const start=at(-70,-10)
    assert.equal(router.path(start,gate,4,Infinity).status,'unavailable')
    f.layer.gate.start();f.layer.gate.update(4)
    requireRoute(g,router,start,gate,4)
    const seam=current(facts(4,{...flags,gateOverrideStarted:true,gateOverrideAccepted:true,
      gatePhysicallyOpen:true,chapter4Completed:true}))
    assert.equal(seam.id,'ch4.berth7')
    const beyond=requireRoute(g,router,at(-70,-5),seam,5).at(-1)
    assert.ok(beyond.x> -40&&beyond.z>2&&beyond.z<8)
  }finally{f.dispose()}
})

test('CH5 authorization, fuel fault and boarding use controller facts; closed warehouse cannot be routed through',()=>{
  const {g,shutters}=nativeChapter5Fixture()
  const state=facts(5,{power7Stable:true,warehouseInitializationStarted:true,warehouseUnlocked:true,warehousePhysicallyOpen:true},
    {fuel:{},facilities:{control:{x:-1.26,y:1,z:-19.38},fuel:at(22.85,.74),repair:at(-35,11.5)},
      approaches:{control:at(-.37,-19.24),fuel:at(22.67,1.62),repair:at(-35,10.6)},extraction:at(29,20)})
  const router=createMapRouter(g),p=at(-3.5,-9.5),target=current(state)
  assert.equal(target.id,'ch5.authorize')
  assert.equal(router.path(p,target,5,Infinity).status,'unavailable')
  shutters.start();shutters.update(4)
  requireRoute(g,router,p,target,5)
  state.fuel.controlAuthorized=true;assert.equal(current(state).id,'ch5.valve')
  state.fuel.fuelStarted=true;state.fuel.elapsed=30
  assert.equal(current(state).id,'ch5.pump')
  assert.ok(!optionalLandmarks(state,'en').some(m=>m.id==='ch5.repair'))
  state.fuel.faultTriggered=true;assert.equal(current(state).id,'ch5.repair')
  state.fuel.repaired=true;assert.equal(current(state).id,'ch5.pump')
  state.fuel.elapsed=120;state.gate='OPERATING'
  assert.equal(current(state).id,'ch5.access')
  state.gate='OPEN'
  assert.equal(current(state).id,'ch5.board')
  state.chapter.flags.chapter5Boarded=true
  assert.equal(current(state).id,'ch5.departure')
  state.chapter.flags.campaignCompleted=true
  assert.equal(current(state),null)
})
