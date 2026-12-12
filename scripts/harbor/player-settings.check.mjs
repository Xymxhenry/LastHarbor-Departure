import {test} from 'node:test'
import assert from 'node:assert/strict'
import {playerPreferences,normalizeSettings,SETTINGS_KEY} from './player-settings.mjs'
import {SAVE_KEY} from './campaign-save.mjs'
test('preferences use language and motion defaults, constrain malformed settings, never modify progress',()=>{
  const s=normalizeSettings({quality:'ultra',fps:0,hudScale:3,zoom:-2,minimap:'no',tips:0,another:true},'en-US',true)
  assert.deepEqual([s.language,s.quality,s.fps,s.hudScale,s.zoom,s.minimap,s.tips,s.shake,s.bob],['en','auto',60,1.3,.5,true,true,false,false])
  assert.ok(!('another' in s))
  const result={[SAVE_KEY]:'keep'}
  const storage=()=>({getItem:k=>result[k],setItem:(k,v)=>{result[k]=v}})
  const prefs=playerPreferences('zh-Hans',false,storage)
  assert.equal(prefs.getSettings().language,'zh-CN')
  prefs.setSettings({language:'en',navigation:'immersive',quality:'low',fps:30})
  assert.equal(result[SAVE_KEY],'keep')
  assert.equal(JSON.parse(result[SETTINGS_KEY]).language,'en')
  assert.deepEqual(playerPreferences('zh-CN',false,storage).getSettings(),prefs.getSettings())
})
test('blocked storage supports live changes and warns without a reload',()=>{
  const prefs=playerPreferences('en',false,()=>{throw Error()})
  const calls=[]
  const off=prefs.subscribe((keys,persistent)=>calls.push([keys,persistent]))
  prefs.setSettings({language:'zh-CN',renderScale:0});off()
  assert.equal(prefs.getSettings().language,'zh-CN')
  assert.deepEqual(calls,[[['language','renderScale'],false]])
})

test('mouse look preferences survive reload, rejecting invalid legacy choices',()=>{
  assert.equal(normalizeSettings({mouseLook:'always'}).mouseLook,'auto')
  let data=null
  const storage=()=>({getItem:()=>data,setItem:(_,value)=>{data=value}})
  const prefs=playerPreferences('en',false,storage)
  for(const mouseLook of ['capture','free','auto']){
    prefs.setSettings({mouseLook})
    assert.equal(playerPreferences('en',false,storage).getSettings().mouseLook,mouseLook)
  }
})
