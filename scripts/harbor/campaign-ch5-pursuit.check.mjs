import assert from 'node:assert/strict'
import {test,after} from 'node:test'
import {readFile} from 'node:fs/promises'
import {nativeChapter5Fixture} from './campaign-ch5-warehouse.check.mjs'
import {loadInfectedAsset} from './character-assets.mjs'
import {createChapter5Infected} from './campaign-ch5-infected.mjs'
import {createChapter5Navigation,inChapter5} from './campaign-ch5-spawns.mjs'
import {createChapter5Combat} from './campaign-ch5-combat.mjs'

const {g,T}=nativeChapter5Fixture()
const bytes=await readFile(new URL('../../assets/harbor/infected/丧尸.glb',import.meta.url))
const asset=await loadInfectedAsset(T,{bytes,decodeImage:async()=>({width:2048,height:2048,close(){}})})
after(()=>{assert.equal(asset.snapshot().liveInstances,0);asset.dispose()})
const v=(...args)=>new T.Vector3(...args)
function fixture(start,end,yaw) {
  const listeners=new Map(),bank={createVoice:()=>({play(){},update(){},stop(){},dispose(){}})}
  const world={...g,scene:new T.Scene(),physics:{...g.physics},enemies:{raycast:()=>null},game:{state:'playing',run:{time:0}},
    events:{on(k,f){if(!listeners.has(k))listeners.set(k,new Set());listeners.get(k).add(f)},
      off(k,f){listeners.get(k)?.delete(f)},emit(k,e){for(const f of listeners.get(k)??[])f(e)}},
    player:{pos:end,alive:true,enabled:true,onGround:true,health:100,speed:0,vel:v(),
      get eye(){return this.pos.clone().add(v(0,1.65,0))},damage(amount){this.health-=amount}}}
  const navigation=createChapter5Navigation(world)
  const combat=createChapter5Combat(world,{active:()=>true,contains:inChapter5})
  const slot=createChapter5Infected(world,{id:'ch5-test',combat,navigation,infected:{asset,bank},position:start,yaw})
  slot.respawn(start,yaw)
  const player=world.player,enemy=slot.actor,steps=[]
  function tick(n=1){
    for(let i=0;i<n;i++){
      world.game.run.time+=.04;combat.update(.04);slot.update(.04)
      steps.push(enemy.pos.toArray().map(x=>+x.toFixed(3)))
    }
  }
  function walk(dx){
    player.vel.set(dx,-.3,0);player.speed=Math.abs(dx)
    const result=world.physics.moveCapsule(player.pos,player.vel,.04,.32,1.8,true)
    player.onGround=result.onGround
    if(steps.length%8===0)world.events.emit('player:step',{pos:player.pos,sprint:Math.abs(dx)>4})
    tick()
  }
  const summary=()=>JSON.stringify([enemy.pos.toArray(),player.pos.toArray(),slot.snapshot().targetId,
    slot.snapshot().ai.state,slot.snapshot().ai.navigation,slot.snapshot().ai.events.slice(-4)])
  return {world,player,slot,enemy,navigation,combat,tick,walk,steps,summary,
    close(){slot.dispose();combat.dispose();navigation.dispose()}}
}

for(const [name,base,sign,z,distance] of [['yard',-2.8,1,12.44,12.2],['warehouse',-5.5,-1,-23.15,8.2]]){
  test('CH5 '+name+' pursuit climbs each tread, reaches the upper walk and descends by the same stairs',()=>{
    const f=fixture(v(base-sign*4,0,z),v(base,0,z),-sign*Math.PI/2)
    try{
      f.tick(5)
      assert.equal(f.slot.snapshot().targetId,'player',f.summary())
      for(let i=0;i<Math.round(distance/.16);i++)f.walk(sign*4)
      assert.ok(f.player.pos.y>2.5,f.summary())
      f.tick(130)
      assert.ok(f.enemy.pos.y>2.5,f.summary())
      assert.ok(f.player.pos.distanceTo(f.enemy.pos)<2.9,f.summary())
      assert.ok(f.player.health<100,f.summary())
      assert.ok(new Set(f.steps.map(p=>p[1])).size>=13)
      // A new landing sound on the ground below the walk must not result
      // in a shortcut through the deck. Both walks have ground traffic.
      const ground=name==='yard'?v(9,0,10):v(-12,.03,-21)
      f.player.pos.copy(ground)
      f.world.events.emit('player:land',{pos:ground,speed:6})
      f.tick(40)
      f.world.events.emit('player:land',{pos:ground,speed:6})
      f.tick(200)
      assert.ok(f.enemy.pos.y<.1,f.summary())
      for(let i=1;i<f.steps.length;i++)assert.ok(Math.abs(f.steps[i][1]-f.steps[i-1][1])<.41,'no jumping between decks')
    }finally{f.close()}
  })
}
test('CH5 keeps a previously spotted player through a jump, without making airborne attacks hit',()=>{
  const f=fixture(v(-26.2,0,16),v(-26.2,0,12),0)
  try{
    f.tick(12)
    for(let i=0;i<=18;i++){
      f.player.pos.y=1.28*Math.sin(i*Math.PI/18);f.player.onGround=false
      f.tick()
      assert.equal(f.slot.snapshot().targetId,'player',f.summary())
      assert.equal(f.player.health,100)
    }
    f.player.onGround=true;f.tick(90)
    assert.ok(f.player.health<100,f.summary())
  }finally{f.close()}
})
test('CH5 approaches a crate edge, keeps the raised observation, then follows the player off it',()=>{
  const f=fixture(v(-26.2,0,16),v(-26.2,1.2,10),0)
  const box=f.world.physics.addBox([-27.2,0,9],[-25.2,1.2,11],{surface:'wood'})
  f.world.physics.build()
  try{
    f.tick(120)
    assert.equal(f.slot.snapshot().targetId,'player',f.summary())
    const gap=Math.hypot(f.enemy.pos.z-10,f.enemy.pos.x+26.2)
    assert.ok(gap<3.5 && gap>=1.3,f.summary())
    assert.equal(f.player.health,100)
    assert.equal(f.slot.snapshot().ai.lastSeen.position[1],1.2)
    f.player.pos.set(-28.9,0,13.3);f.world.events.emit('player:land',{pos:f.player.pos,speed:6})
    f.tick(110)
    assert.ok(f.enemy.pos.x< -27,f.summary())
  }finally{f.world.physics.removeBox(box);f.world.physics.build();f.close()}
})

test('CH5 the ground below the bridge is a different destination from its roof',()=>{
  const f=fixture(v(9,0,12.44),v(9,2.59,12.44),Math.PI/2)
  try{
    const route=f.navigation.stairs(f.enemy.pos,f.player.pos)
    assert.ok(route.path.some(p=>p.x< -2.5),'a trip to the stair foot is required')
    f.world.events.emit('player:land',{pos:f.player.pos,speed:6})
    f.tick(30)
    assert.equal(f.player.health,100,'no contact through the bridge')
    assert.ok(f.steps.some(p=>p[2]<11.8||p[2]>13.1),'must walk out from under the bridge')
    f.tick(168)
    assert.ok(f.steps.some(p=>p[0]< -2.5),f.summary())
    assert.ok(f.steps.some(p=>p[1]>2.5),f.summary())
  }finally{f.close()}
})

test('CH5 a single clue in the south-west corner lasts through the long detour behind a container',()=>{
  const f=fixture(v(-30,0,22),v(-37.36,0,27.36),0)
  try{
    f.combat.noise(f.player,f.player.eye)
    f.tick(10)
    assert.equal(f.slot.snapshot().targetId,'player',f.summary())
    f.tick(380)
    assert.ok(f.steps.some(([x])=>x>-25),'must round the stack')
    assert.ok(f.enemy.pos.z>26.2&&f.enemy.pos.x< -35,f.summary())
    assert.ok(f.player.health<100,f.summary())
  }finally{f.close()}
})

test('CH5 a hidden player leaving the corner does not move the saved destination',()=>{
  const f=fixture(v(-30,0,22),v(-37.36,0,27.36),0)
  try{
    f.combat.noise(f.player,f.player.eye)
    f.tick(25)
    assert.equal(f.combat.observationFor(f.enemy).visible,false)
    f.player.pos.set(18,0,16)
    f.tick(100)
    const last=f.combat.observationFor(f.enemy)
    assert.equal(last?.visible,false,f.summary())
    assert.equal(last.position.x,-37.36)
    assert.equal(last.position.z,27.36)
    f.tick(320)
    assert.ok(f.steps.some(([x,,z])=>x< -36.5&&z>26),f.summary())
    assert.equal(f.slot.snapshot().targetId,null,f.summary())
    assert.equal(f.player.health,100)
  }finally{f.close()}
})

test('CH5 a player tight against the north and west fences remains a valid target',()=>{
  const f=fixture(v(-36,0,-20),v(-37.36,0,-29.36),0)
  try{
    f.combat.noise(f.player,f.player.eye)
    f.tick(250)
    assert.ok(f.enemy.pos.z< -27.6&&f.player.health<100,f.summary())
  }finally{f.close()}
})

test('CH5 native hound rounds the real south cargo row to investigate a corner instead of pushing through',async()=>{
  const {robotFixture}=await import('./campaign-ch5-native-adapters.check.mjs')
  const f=await robotFixture({terrain:g.physics})
  try{
    const player=f.g.player,dog=f.g.enemies.spawn('hound',f.v(-30,0,22),{yaw:0})
    f.bridge.register(dog)
    player.pos.set(-37.36,0,27.36);player.eye.set(-37.36,1.62,27.36)
    f.tick()
    assert.equal(dog.los,false)
    f.combat.noise(player,player.eye)
    let around=false
    for(let i=0;i<180&&!dog.los;i++){
      const from=dog.pos.clone()
      f.tick()
      if(dog.pos.x>-24.6)around=true
      assert.ok(f.g.enemies.debug.ctx.chapter5.ground(dog).clearLine(from,dog.pos))
    }
    assert.ok(around&&dog.pos.z>25&&dog.los,JSON.stringify([dog.pos.toArray(),dog.mode]))
  }finally{f.dispose()}
})

test('CH5 both body widths use the entire walkable perimeter, including the tight west gaps',()=>{
  const n=createChapter5Navigation(g)
  for(const [from,count,edge] of [
    [v(-36,0,-20),67,i=>v(i-37,0,-29.36)],
    [v(-25,0,22),67,i=>v(i-37,0,27.36)],
    [v(-30,0,-2),57,i=>v(-37.36,0,i-29)],
    [v(18,0,16),57,i=>v(29.68,0,i-29)],
  ]){
    let tested=0
    for(let i=0;i<count;i++){
      const target=edge(i),q=target.clone()
      const result=g.physics.moveCapsule(q,v(0,-.1,0),.05,.32,1.8,true)
      if(!result.onGround||Math.hypot(q.x-target.x,q.z-target.z)>.001||q.y>.4)continue
      tested++
      assert.ok(inChapter5(q))
      for(const agent of [n.ground,n.hound]){
        const path=agent.findPath(from,q)
        assert.ok(path?.length,target.toArray().join(','))
        let prev=from
        for(const step of path){assert.ok(agent.clearLine(prev,step));prev=step}
        if(agent.isWalkable(q.x,q.z))assert.ok(prev.distanceTo(q)<.01)
      }
    }
    assert.ok(tested>=50)
  }
  assert.equal(n.findPath(v(-30,0,-2),v(30.2,0,5)),null)
  assert.equal(n.findPath(v(-30,0,-2),v(-38.6,0,-12)),null)
  assert.equal(n.findPath(v(-30,0,-2),v(-30,0,-30.1)),null)
})
