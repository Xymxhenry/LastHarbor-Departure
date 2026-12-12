import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createSaveStore, SAVE_KEY, normalizeEntry } from './campaign-save.mjs'
import { applyCampaignEvent, createCampaignState } from './campaign-state.mjs'

function entries() {
  let state=createCampaignState()
  const record=(x,z)=>({state,runtime:{player:{position:[x,0,z]}}})
  const emit=(type,data)=>{state=applyCampaignEvent(state,{type,...data})}
  const result=[record(0,-328)]
  for(const event of ['pistol-acquired','guard-requested','guard-scanning','guard-warning','guard-hostile'])emit(event)
  emit('ambush-resolved',{method:'combat'});emit('power-stable')
  emit('supplies-acquired',{ammo:true,flashlight:true})
  for(const id of ['knife','rifle'])emit('equipment-acquired',{id})
  emit('chapter2-crossed')
  result.push(record(-60.1,-285))
  emit('chapter2-intro-read',{skipped:true});emit('maintenance-open');emit('blackbox-entered')
  emit('exit-ammo-hint-handled');emit('echo-lane-entered');emit('safe-room-hint-shown')
  emit('safe-b-entered');emit('berth6-entered');emit('chapter3-crossed')
  result.push(record(-59.8,-190))
  emit('chapter3-intro-read',{skipped:false})
  emit('worker-rescued');emit('sniper-threat-resolved',{method:'bypassed'})
  emit('worker-testimony-completed');emit('chapter3-exited');emit('chapter4-crossed')
  result.push(record(-60.1,-110))
  emit('chapter4-intro-read',{skipped:true})
  for(const event of ['ch4-infected-cleared','p07-read','gate-override-started','gate-override-accepted','gate-physically-open','chapter4-exited','chapter5-crossed'])emit(event)
  result.push(record(-39.95,4))
  return result
}
test('all five legal seam saves survive JSON, including an early door crossing and only shelter B',()=>{
  const memory=new Map()
  const store=createSaveStore(()=>{},()=>({getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)}))
  assert.equal(store.read().status,'empty')
  for (const [i,entry] of entries().entries()) {
    assert.equal(entry.state.currentChapter,'CH'+(i+1))
    assert.equal(store.write(entry).status,'ready')
    const restored=store.read()
    assert.deepEqual(restored.entry,entry)
    restored.entry.runtime.player.position[0]=99
    assert.deepEqual(store.read().entry,entry)
  }
  for (const raw of ['{',JSON.stringify({version:2}),memory.get(SAVE_KEY).replace('CH5','CH3')]) {
    memory.set(SAVE_KEY,raw);assert.ok(['corrupt','incompatible'].includes(store.read().status))
  }
})
test('invalid mission, position, physical restore and unavailable storage are contained',()=>{
  const entriesList=entries()
  for(const entry of entriesList){
    for(const change of [e=>e.state.flags.campaignCompleted=true,e=>e.state.status='failed',e=>e.runtime.player.position[2]=100,
      e=>e.state.flags.unknown=false,e=>e.runtime.player.position[0]=60]) {
      const invalid=structuredClone(entry);change(invalid);assert.throws(()=>normalizeEntry(invalid))
    }
  }
  const offline=createSaveStore(()=>{},()=>{throw Error('blocked')})
  assert.equal(offline.read().status,'unavailable')
  assert.equal(offline.write(entriesList[0]).status,'failed')
  let raw,valid=true,quota=false
  const store=createSaveStore(()=>{if(!valid)throw Error('invalid world')},()=>({
    getItem:()=>raw,setItem:(_,v)=>{if(quota)throw Error('full');raw=v}
  }))
  assert.equal(store.write(entriesList[0]).status,'ready')
  quota=true;assert.equal(store.write(entriesList[1]).status,'failed')
  assert.deepEqual(store.read().entry,entriesList[0])
  valid=false;assert.equal(store.read().status,'corrupt')
})

test('native jump-height entry saves preserve their position at all four chapter passages',()=>{
  for(const [index,entry] of entries().entries()) {
    const p=entry.runtime.player.position
    p[1]=1
    if(index>0) assert.deepEqual(normalizeEntry(entry).runtime.player.position,[p[0],1,p[2]])
    else assert.throws(()=>normalizeEntry(entry))
    for(const y of [-.6,1.5]) {p[1]=y;assert.throws(()=>normalizeEntry(entry))}
  }
})
