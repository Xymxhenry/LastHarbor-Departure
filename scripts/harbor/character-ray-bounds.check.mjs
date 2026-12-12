import { characterView, drawWorld } from './graphics.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import { nativeFixture } from './campaign-ch2.check.mjs'
import { loadCharacterAsset } from './character-assets.mjs'
import { createCharacterAnimation } from './character-animation.mjs'
import { installCharacterTarget } from './character-native-target.mjs'
import { influenceRadii, poseBounds } from './character-ray-bounds.mjs'

const { T } = await nativeFixture()
const load = async kind => loadCharacterAsset(T, {
  kind,
  bytes: await fs.readFile(new URL(`../../assets/harbor/${kind}/${kind === 'infected' ? '丧尸' : 'soldier'}.glb`, import.meta.url)),
  decodeImage: async () => ({ width: 2048, height: 2048, close() {} }),
})

test('all supplied clips, blends and an extreme skeletal offset stay inside the live pose envelope', async () => {
  for (const kind of ['infected', 'soldier']) {
    const asset = await load(kind), instance = asset.createInstance()
    const animation = createCharacterAnimation(T, instance, asset)
    const { root, mesh, skeleton } = instance
    const radii = influenceRadii(T, instance), point = new T.Vector3(), box = new T.Box3()
    assert.ok(radii)
    function check() {
      root.updateMatrixWorld(true)
      poseBounds(box, skeleton.bones, radii)
      for (let i = 0; i < mesh.geometry.attributes.position.count; i++) {
        mesh.getVertexPosition(i, point).applyMatrix4(mesh.matrixWorld)
        if (!box.containsPoint(point)) assert.fail(`${kind} vertex ${i} falls outside the envelope`)
      }
    }
    try {
      root.position.set(-145, .7, -310); root.rotation.y = 1.2
      root.scale.set(.85, 1.5, .92)
      for (const [index, clip] of asset.clips.entries()) {
        animation.playClip(index, { fade: .12 })
        animation.update(.06); check()
        animation.update(clip.duration * .6); check()
      }
      skeleton.bones[0].position.x += 4
      check()
    } finally { animation.dispose(); instance.dispose(); asset.dispose() }
  }
})

test('a missed GLB skips the vertex scan and moving the skeleton into the ray restores exact contact', async () => {
  const asset = await load('infected'), instance = asset.createInstance()
  const g = { THREE: T, events: { on() {}, off() {} }, game: { state: 'playing' }, player: { alive: true },
    physics: { raycast: () => null }, enemies: { raycast: () => null } }
  const target = installCharacterTarget(g, instance)
  try {
    const origin = new T.Vector3(0, 1, 4), direction = new T.Vector3(0, 0, -1)
    instance.root.position.x = 20
    assert.equal(g.enemies.raycast(origin, direction, 10), null)
    assert.equal(target.snapshot().raycast.meshRays, 0)
    instance.root.position.x = 0
    assert.equal(g.enemies.raycast(origin, direction, 10)?.enemy, target.actor)
    assert.equal(target.snapshot().raycast.meshRays, 1)
  } finally { target.dispose(); instance.dispose(); asset.dispose() }
})

test('each camera can cull animated models without leaking the render sphere into hit tests', async () => {
  const asset=await load('infected'), instance=asset.createInstance(), {root,mesh,skeleton}=instance
  const g={ THREE:T, enemies:{raycast:()=>null}, events:{on(){},off(){}}, scene:new T.Scene() }
  const target=installCharacterTarget(g,instance)
  const view=characterView(g), camera=new T.PerspectiveCamera(60,1,.1,100)
  const frustum=new T.Frustum().setFromProjectionMatrix(camera.projectionMatrix)
  const point=new T.Vector3(), previous=mesh.boundingSphere
  g.scene.add(root)
  target.setEnabled(false)
  try {
    for (const z of [-10,10]) {
      root.position.set(0,0,z)
      root.rotation.y=1.4
      root.scale.set(1,1.5,.7)
      skeleton.bones[0].position.x+=.3
      drawWorld(g.scene,()=>{
        assert.equal(mesh.frustumCulled,true)
        assert.equal(frustum.intersectsObject(mesh),z<0)
        for(let i=0;i<mesh.geometry.attributes.position.count;i++) {
          mesh.getVertexPosition(i,point)
          if(!mesh.boundingSphere.containsPoint(point)) assert.fail('escaped rendered pose at vertex '+i)
        }
      },0,view)
      assert.equal(mesh.frustumCulled,false)
      assert.equal(mesh.boundingSphere,previous)
    }
    assert.throws(()=>drawWorld(g.scene,()=>{throw Error('lost')},0,view),/lost/)
    assert.equal(mesh.frustumCulled,false)
    assert.equal(mesh.boundingSphere,previous)
    target.dispose()
    drawWorld(g.scene,()=>assert.equal(mesh.frustumCulled,false),0,view)
  } finally {target.dispose();instance.dispose();asset.dispose()}
})

test('only omit the crew during a draw when the entire berth lies beyond the chunk range',()=>{
  const g={ THREE:T, scene:new T.Scene(), camera:new T.PerspectiveCamera() }
  const roots=Array.from({length:4},()=>new T.Group())
  g.scene.add(...roots)
  roots[2].visible=false
  const view=characterView(g,{worker:{root:roots[0]},sniper:{visual:{root:roots[1]}},
    clearance:{members:roots.slice(2).map(root=>({visual:{root}}))}})
  const visibility=()=>roots.map(r=>r.visible)
  const saved=visibility()
  g.camera.position.set(-120.5,1.6,-275.5)
  assert.throws(()=>drawWorld(g.scene,()=>{
    assert.deepEqual(visibility(),[false,false,false,false])
    throw Error('context lost')
  },0,view),/context lost/)
  assert.deepEqual(visibility(),saved)
  for (const [x,z] of [[-61,-190],[-45,-170],[-60,-110]]) {
    g.camera.position.set(x,1.6,z)
    drawWorld(g.scene,()=>assert.deepEqual(visibility(),saved),0,view)
  }
})
