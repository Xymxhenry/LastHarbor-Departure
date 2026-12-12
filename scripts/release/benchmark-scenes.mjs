// Node 24 CPU diagnostics only. Run once in each checkout. Read the existing
// local check fixtures without copying models, adding production hooks or
// registering the test suites. npm test always runs the original checks.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
const root = pathToFileURL(resolve(process.argv[2] || '.', 'scripts/harbor')+'/')
const load = name=>import(new URL(name+'.mjs',root))
const summary={node:process.version,ticks:60,dt:.02,seed:4207}
if(!process.threadCpuUsage)throw Error('Main thread measurements require Node 24 or newer')
let seed
const reset=()=>{seed=summary.seed}
const original=Math.random
Math.random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296)
async function fixtureFor(name, extra='') {
  const url=new URL(name+'.check.mjs',root)
  const source=await readFile(url,'utf8'),start=source.search(/^\s*(?:describe|test)\('/m)
  assert.ok(start>0 && source.slice(0,start).includes('function fixture('),name)
  const body=source.slice(0,start)
    .replaceAll('import.meta.url',JSON.stringify(url.href))
    .replace(/from '(\.\/[^']+)'/g,(_,file)=>"from '"+new URL(file,url).href+"'")
    .replace(/^after\(\(\)=>\{(.+)\}\)$/m,'export function release(){$1}')
  return import('data:text/javascript;base64,'+Buffer.from(body+'\nexport {fixture}\n'+extra).toString('base64'))
}
function sample(action,n=summary.ticks) {
  const elapsed=[]
  const before=process.threadCpuUsage()
  for(let i=0;i<n;i++){
    const start=performance.now()
    action()
    elapsed.push(performance.now()-start)
  }
  const {user,system}=process.threadCpuUsage(before)
  elapsed.sort((a,b)=>a-b)
  const p=q=>elapsed[Math.ceil(n*q)-1]
  return {calls:n,meanThreadMs:(user+system)/1000/n,wallP50:p(.5),wallP95:p(.95),wallP99:p(.99)}
}
async function controllers() {
  reset()
  const c3=await fixtureFor('campaign-ch3-clearance','export {nativeChapter3Fixture,CH3_CLEARANCE_DEPLOYMENTS}')
  const world=await c3.nativeChapter3Fixture()
  const a=c3.fixture(c3.CH3_CLEARANCE_DEPLOYMENTS,{worldPhysics:world.g.physics})
  try {
    // The release builds this index once, after all colliders are installed.
    a.g.physics.spatial?.rebuild()
    a.g.player.pos.set(-56,0,-190)
    assert.equal(a.ai.members.length,13)
    reset()
    for(let i=0;i<10;i++)a.tick(summary.dt)
    summary.clearance=sample(()=>a.tick(summary.dt))
    summary.clearance.hits=a.hits.length
    // Existing west-1 test position, this time with all 13 original actors.
    a.g.player.pos.set(-56,0,-163)
    a.g.events.emit('weapon:fire',{origin:new world.T.Vector3(-56,1.7,-163),dir:new world.T.Vector3(0,0,-1)})
    summary.clearanceAlert=sample(()=>a.tick(summary.dt))
    const {heard,shots,paths}=a.ai.snapshot().stats
    assert.ok(heard>0)
    Object.assign(summary.clearanceAlert,{heard,shots,paths})
  } finally {a.dispose();world.dispose()}
  reset()
  const c4=await fixtureFor('campaign-ch4-infected')
  const b=await c4.fixture({world:true})
  try {
    assert.equal(b.director.members.length,5)
    b.g.physics.spatial?.rebuild()
    b.player(-65,-89)
    reset()
    b.tick(10,summary.dt)
    summary.blockade=sample(()=>b.tick(1,summary.dt))
    assert.equal(b.g.player.alive,true)
  } finally {b.cleanup()}
  reset()
  const c5=await fixtureFor('campaign-ch5-departure-battle','export {full}')
  const c=await c5.fixture()
  try {
    reset()
    c.g.physics.spatial?.rebuild()
    assert.equal(c.battle.start(),true)
    c.tick(summary.dt)
    c5.full(c.battle)
    for(let i=1;i<10;i++)c.tick(summary.dt)
    summary.battle=sample(()=>c.tick(summary.dt))
    summary.battle.population=c.battle.population.snapshot().counts
  } finally {c.dispose();c5.release()}
}
async function map() {
  const {nativeFixture,loadChapter2}=await load('campaign-ch2.check')
  const {installChapter2SafeRooms}=await load('campaign-ch2-safe-rooms')
  const {objectiveLog}=await load('campaign-objectives')
  const {createMapRouter}=await load('campaign-map-routing')
  const {g}=await nativeFixture(),{build}=await loadChapter2(),world=build(g)
  const pos=new g.THREE.Vector3(-61.5,0,-285.5)
  g.input={down:()=>false};g.time={frame:0};g.player={pos}
  const rooms=installChapter2SafeRooms(g,{equipment:{}})
  try {
    g.physics.build();g.physics.spatial?.rebuild()
    const current=objectiveLog({chapter:{currentChapter:'CH2',flags:{chapter2IntroRead:true}}},pos,'en').current
    const router=createMapRouter(g)
    let result,seq=0
    // A changing target ID forces a fresh field, as on objective changes.
    function fresh() {
      const objective={...current,id:String(++seq)}
      result=router.path(pos,objective,3)
      for(let i=0;result.status==='searching'&&i<40;i++)result=router.path(pos,objective,3)
      assert.equal(result.status,'route')
    }
    fresh()
    summary.mapRebuild=sample(fresh,10)
    const same={...current,id:String(seq)},previous=router.stats()
    summary.mapCached=sample(()=>{assert.equal(router.path(pos,same,3).status,'route')},1000)
    assert.equal(router.stats().expanded,previous.expanded)
    summary.mapCached.points=result.points.length
  } finally {rooms.dispose();world.dispose()}
}
try {
  await controllers()
  if(process.env.PROFILE_MAP==='1')await map()
  console.log(JSON.stringify(summary))
} finally {Math.random=original}
