// Fixed CPU microbenchmark, independent of GPU, window size or browser timing.
// Copy this file into scripts/release/ of a baseline checkout for comparison.
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import { nativeFixture } from '../harbor/campaign-ch2.check.mjs'
import { installCharacterTarget } from '../harbor/character-native-target.mjs'
import { loadInfectedAsset } from '../harbor/character-assets.mjs'
import { createCharacterAnimation } from '../harbor/character-animation.mjs'

const { T, g } = await nativeFixture()
g.game = { state: 'playing' }
g.events = { on() {}, off() {} }
g.player = { alive: true }
g.enemies = { raycast: () => null }
g.physics.build()
const asset = await loadInfectedAsset(T, {
  bytes: await fs.readFile(new URL('../../assets/harbor/infected/丧尸.glb', import.meta.url)),
  decodeImage: async () => ({ width: 2048, height: 2048, close() {} }),
})
const actors = []
try {
  for (let i = 0; i < 12; i++) {
    const instance = asset.createInstance()
    instance.root.position.set(3 * i, 0, 0)
    const animation = createCharacterAnimation(T, instance, asset)
    animation.playClip(0, { fade: 0 }); animation.update(.2)
    actors.push({ instance, animation, target: installCharacterTarget(g, instance, { animation }) })
  }
  const origin = new T.Vector3(0, 1, 4), direction = new T.Vector3(0, 0, -1)
  const target = actors[0].target
  const query = () => assert.equal(g.enemies.raycast(origin, direction, 60)?.enemy, target.actor)
  for (let i = 0; i < 3; i++) query()
  const before = target.snapshot().raycast.meshRays
  const cpu = process.cpuUsage(), samples = []
  for (let i = 0; i < 20; i++) {
    const start = performance.now()
    query()
    samples.push(performance.now() - start)
  }
  const { user, system } = process.cpuUsage(cpu)
  samples.sort((a,b) => a-b)
  const result = {
    node: process.version, actors: actors.length, queries: samples.length,
    exactMeshesPerQuery: (target.snapshot().raycast.meshRays-before)/samples.length,
    meanCpuMs: (user+system)/1e3/samples.length, p50WallMs: samples[9], p95WallMs: samples[18],
  }
  console.log(JSON.stringify(result))
} finally {
  for (const { target, animation, instance } of actors) {
    target.dispose(); animation.dispose(); instance.dispose()
  }
  asset.dispose()
}
