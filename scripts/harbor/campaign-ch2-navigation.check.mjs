import {test} from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import {nativeFixture,loadChapter2} from './campaign-ch2.check.mjs'
import {createChapter2Navigation,CH2_NATIVE_PATH_BUDGET} from './campaign-ch2-navigation.mjs'
await fs.mkdir(new URL('../../artifacts/harbor/ch2-completion-2026-11-13/b1b-full-ai/',import.meta.url),{recursive:true})
const {g,T}=await nativeFixture(),{build}=await loadChapter2()
const v=(x,z)=>new T.Vector3(x,0,z),distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)

test('corridor planner keeps native exact endpoints through A/B, reverse, moving targets and the five/six connections',async()=>{
  const world=build(g);g.physics.build();const nav=createChapter2Navigation(g),report=[]
  // Long searches resume over successive updates with the same grid.
  let frame=0
  function solve(...args){
    for(let i=0;i<24;i++){
      nav.beginFrame(++frame/60)
      const before=nav.snapshot().nativeQueries
      const result=nav.findPath(...args)
      assert.ok(nav.snapshot().nativeQueries-before<=CH2_NATIVE_PATH_BUDGET)
      if(!nav.deferred)return result
    }
    assert.fail('a deferred route must eventually resolve')
  }
  try{
    const pairs=[['A',v(-120.5,-275.5),v(-120.5,-255.5)],['B',v(-120.5,-208),v(-120.5,-190.5)],
      ['long-target',v(-72,-289.5),v(-92.5,-185.5)],['reverse-target',v(-92.5,-185.5),v(-72,-289.5)],
      ['moved-target',v(-120.5,-244.5),v(-78.5,-192.5)],['five',v(-72,-285.5),v(-56.5,-285.5)],['six',v(-70,-190.5),v(-56.5,-190.5)]]
    for(const [id,start,goal] of pairs){
      const route=solve(start,goal);assert.ok(route,id);assert.ok(distance(route.path.at(-1),goal)<.05)
      let from=start
      for(const point of route.path){assert.ok(g.physics.nav.isWalkable(point.x,point.z));assert.ok(g.physics.nav.clearLine(from,point));from=point}
      // Long target checks stop at planning: only short A/B and connection
      // paths execute capsules. This is not an automated chapter playthrough.
      let actual=null
      if(['A','B','five','six'].includes(id)){
        const pos=start.clone(),velocity=v(0,0);let steps=0
        for(const point of route.path)while(distance(pos,point)>.035 && steps++<400){
          const before=pos.clone(),delta=point.clone().sub(pos).setY(0),speed=Math.min(3.6,delta.length()/.05)
          velocity.copy(delta).normalize().multiplyScalar(speed);velocity.y=-9.81*.05
          g.physics.moveCapsule(pos,velocity,.05,.32,1.8,true)
          assert.ok(distance(before,pos)<=speed*.05+.000001)
        }
        assert.ok(distance(pos,goal)<.05,id);actual={position:pos.toArray(),steps}
      }
      report.push({id,start:start.toArray(),finalGoal:goal.toArray(),kind:route.kind,intermediate:route.intermediate,path:route.path.map(p=>p.toArray()),actual})
    }
    assert.equal(report.find(r=>r.id==='long-target').kind,'native-corridor-graph')
    // Six simultaneous approaches to the same exact endpoint should use
    // the real west maintenance loop as the main zig-zag gets crowded.
    const south=v(-120.5,-259.5),north=v(-120.5,-210.5)
    const routes=Array.from({length:6},(_,i)=>solve(south,north,'peer'+i))
    assert.equal(nav.snapshot().reservations,6)
    assert.ok(routes.some(route=>route.path.some(point=>point.x<-145)))
    assert.ok(routes.some(route=>route.path.every(point=>point.x>-135)))
    for(const route of routes){
      assert.ok(distance(route.path.at(-1),north)<.05)
      let cursor=south
      for(const point of route.path){
        assert.ok(g.physics.nav.isWalkable(point.x,point.z))
        assert.ok(g.physics.nav.clearLine(cursor,point))
        cursor=point
      }
    }
    assert.ok(nav.snapshot().cacheHits>0)
    nav.release('peer1');assert.equal(nav.snapshot().reservations,5)
    nav.beginFrame(frame/60+2.1);assert.equal(nav.snapshot().reservations,0)
    const from=v(-120.5,-275.5),to=v(-120.5,-255.5),wall=g.physics.addBox(new T.Vector3(-122,0,-267.1),new T.Vector3(-119,3,-266.9),{surface:'metal'})
    g.physics.build()
    const gateProbe=v(-120.5,-267.8),gateStart=gateProbe.clone()
    for(let i=0;i<4;i++)g.physics.moveCapsule(gateProbe,new T.Vector3(0,-9.81*.05,6.4),.05,.32,1.8,true)
    assert.ok(gateProbe.z<=-267.4,'native capsule cannot cross the closed physical door')
    const blocked=solve(from,to)
    if(blocked){let p=from;for(const next of blocked.path){assert.ok(g.physics.nav.clearLine(p,next));p=next}}
    assert.ok(!blocked || !g.physics.nav.clearLine(from,to),'closed real door cannot retain the former direct leg')
    g.physics.removeBox(wall);g.physics.build();assert.ok(solve(to,from),'reopened reverse leg')
    // Do not accept native endpoint snapping at a solid container centre.
    assert.equal(solve(v(-72,-289.5),v(-78,-281.5)),null)
    await fs.writeFile(new URL('../../artifacts/harbor/ch2-completion-2026-11-13/b1b-full-ai/navigation-local.json',import.meta.url),JSON.stringify({three:T.REVISION,stats:nav.snapshot(),report,gateCapsule:{start:gateStart.toArray(),blocked:gateProbe.toArray()},blockedDoorRoute:blocked?.path.map(p=>p.toArray())??null},null,2)+'\n')
  }finally{nav.dispose();world.dispose()}
})

test('native path budget is shared, retries finish without poisoned edges, and chords avoid duplicate raster checks',()=>{
  let calls=0,lines=0,clear=false,blocked={}
  const native={isWalkable:()=>true,clearLine(){lines++;return clear},findPath(){calls++;return null},
    _grid:()=>({blocked,cell:.5,minX:-200,minZ:-300,w:500})}
  const fixture={THREE:T,physics:{nav:native}}
  const nav=createChapter2Navigation(fixture),peer=createChapter2Navigation(fixture)
  const from=v(-120.5,-255.5),to=v(-120.5,-231.5)
  try{
    const budget={native:CH2_NATIVE_PATH_BUDGET}
    nav.beginFrame(0,budget);peer.beginFrame(0,budget)
    assert.equal(nav.findPath(from,to),null);assert.equal(nav.deferred,true)
    assert.equal(peer.findPath(to,from),null);assert.equal(peer.deferred,true)
    assert.equal(calls,CH2_NATIVE_PATH_BUDGET)
    for(let i=1;i<=10 && nav.deferred;i++){
      const before=calls
      nav.beginFrame(i/60)
      assert.equal(nav.findPath(from,to),null)
      assert.ok(calls-before<=CH2_NATIVE_PATH_BUDGET)
    }
    assert.equal(nav.deferred,false);assert.equal(nav.snapshot().failures,1)
    assert.ok(calls>CH2_NATIVE_PATH_BUDGET)
    clear=true;blocked={};lines=0;calls=0
    nav.beginFrame(1)
    const direct=nav.findPath(from,to)
    assert.deepEqual(direct.path,[to]);assert.equal(calls,0)
    assert.ok(lines<=49,'one clearLine per distinct start cell')
    // Rebuild the same endpoints with a blocked chord and a real elbow.
    // A zero budget must not cache this as a failed query.
    const bend=v(-118,-243)
    native.clearLine=(a,b)=>!a.equals(from)||!b.equals(to)
    native.findPath=()=>{calls++;return [bend,to]}
    blocked={}
    nav.beginFrame(2,{native:0})
    assert.equal(nav.findPath(from,to),null);assert.equal(nav.deferred,true)
    nav.beginFrame(3)
    assert.deepEqual(nav.findPath(from,to).path,[bend,to])
    assert.equal(calls,1)
  }finally{nav.dispose();peer.dispose()}
})
