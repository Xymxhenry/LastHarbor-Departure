import assert from 'node:assert/strict'
import { test } from 'node:test'
import { nativeFixture } from './campaign-ch2.check.mjs'
import { flashlightShadow, placeStaticBatch, reflectionVisible } from './graphics-visibility.mjs'

const { T } = await nativeFixture()
function camera(x, pitch=0) {
  const c = new T.PerspectiveCamera(60,16/9,.05,250)
  c.position.set(x,1.68,0)
  c.rotation.x = pitch
  c.updateMatrixWorld(true)
  return c
}
function frustum(c) {
  return new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse))
}

test('two separated instances can both miss the main camera yet cast a shadow or appear in a second view',()=>{
  const geometry = new T.BoxGeometry(), mesh = new T.InstancedMesh(geometry,new T.MeshBasicMaterial(),2)
  const matrices = [-20,20].map(x=>new T.Matrix4().makeTranslation(x,2,-6))
  geometry.computeBoundingBox()
  placeStaticBatch(T,mesh,geometry.boundingBox,matrices)
  const main = frustum(camera(0))
  assert.equal(main.intersectsSphere(mesh.boundingSphere),true)
  assert.equal(mesh.harborIntersects(main),false)
  assert.equal(mesh.harborIntersects(frustum(camera(-20))),true)
  assert.equal(mesh.harborIntersects(frustum(camera(20))),true)
  assert.deepEqual(Array.from(mesh.boundingBox.min.toArray()),[-20.5,1.5,-6.5])
  mesh.position.x = 20
  mesh.updateMatrixWorld(true)
  assert.equal(mesh.harborIntersects(main),true)
  mesh.position.x = 0
  mesh.updateMatrixWorld(true)
  mesh.instanceMatrix.needsUpdate = true
  assert.equal(mesh.harborIntersects(main),true)
})

test('planar reflection remains enabled up to the horizon and resumes immediately after an upward turn',()=>{
  const apron = new T.Mesh(new T.PlaneGeometry(194,520).rotateX(-Math.PI/2).translate(-67,0,-100))
  apron.updateMatrixWorld(true)
  const needed = reflectionVisible(T,apron)
  for (const pitch of [0,-.4,-1.4,.35]) assert.equal(needed(camera(-120,pitch)),true)
  assert.equal(needed(camera(-120,.9)),false)
  assert.equal(needed(camera(-120,0)),true)
  apron.visible=false
  assert.equal(needed(camera(-120,0)),false)
  apron.visible=true
  apron.position.z=500
  apron.updateMatrixWorld(true)
  assert.equal(needed(camera(-120,0)),false)
})

test('zero intensity keeps the initial shadow texture and skips subsequent updates until first light',()=>{
  const light=new T.SpotLight(0xffffff,0), renderer={needsUpdate:false}
  const beam=flashlightShadow(light,renderer)
  beam.prepare()
  assert.equal(light.shadow.autoUpdate,true)
  const map=light.shadow.map={}
  beam.prepare()
  assert.equal(light.shadow.autoUpdate,false)
  assert.equal(renderer.needsUpdate,false)
  light.intensity=140
  beam.prepare()
  assert.equal(renderer.needsUpdate,true)
  assert.equal(light.shadow.autoUpdate,true)
  renderer.needsUpdate=false
  beam.prepare()
  assert.equal(renderer.needsUpdate,false)
  light.intensity=0
  beam.prepare()
  assert.equal(light.shadow.map,map)
  beam.dispose()
  assert.equal(light.shadow.autoUpdate,true)
})
