import {test} from 'node:test'
import assert from 'node:assert/strict'
import {loadPacks,scheduleLaterChapters} from './campaign-loading.mjs'
test('parallel load failure releases even packs finishing after the failure',async()=>{
  const retired=[],events=[]
  const pack=name=>({dispose(){retired.push(name)}})
  await assert.rejects(loadPacks({
    a:async()=>pack('a'),b:async()=>{throw Error('404')},
    c:async()=>{await new Promise(resolve=>setTimeout(resolve,5));return pack('c')}
  },(...args)=>events.push(args)),/b \/ 404/)
  assert.deepEqual(retired,['a','c'])
  assert.deepEqual(events,[['a',1,3],['c',2,3]])
})
test('restoring a later chapter loads its dependencies before allowing continue',async()=>{
  for(const [chapter,expected] of [['CH1',[]],['CH2',['load']],['CH5',['load','warm']]]) {
    const events=[]
    await scheduleLaterChapters({events:{on(){}}},{readSave:()=>({entry:{state:{currentChapter:chapter}}}),
      chapter5:{battle:{warmup:()=>events.push('warm')}}},{preload:async()=>events.push('load')},{report(){}})
    assert.deepEqual(events,expected)
  }
})
