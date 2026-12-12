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
