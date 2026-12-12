import { CHUNK_RANGE } from './campaign-m1.mjs'

// Most of the harbor's procedural materials are already GPU render targets.
// Only prepare small, CPU-resident 2D maps such as labels and surface marks.
const slots = ['map','normalMap','roughnessMap','metalnessMap','aoMap','emissiveMap','alphaMap']
const MiB = 1024 * 1024

function uploadBytes(texture, T, view) {
  if (!texture.isTexture || !texture.version || texture.isRenderTargetTexture ||
      texture.format !== T.RGBAFormat || texture.type !== T.UnsignedByteType ||
      texture.source?.dataReady === false || texture.mipmaps?.length || texture.onUpdate) return 0
  const image = texture.image
  if (!image || !(texture.isCanvasTexture || (texture.isDataTexture && image.data?.byteLength) ||
      (view.ImageBitmap && image instanceof view.ImageBitmap))) return 0
  const { width, height } = image
  if (!(width > 0 && height > 0 && width * height <= 512 * 512)) return 0
  // Twice the base size covers even long, narrow mip chains.
  return width * height * (texture.generateMipmaps ? 8 : 4)
}

// Walk across idle slices, including stretches with no eligible materials.
// Visit all directions in visible chunks without rendering another camera.
function* maps(node) {
  if (node.visible !== false && node.isMesh && node.material) {
    const materials = Array.isArray(node.material) ? node.material : [node.material]
    for (const material of materials) {
      if (!material || material.visible === false) continue
      for (const key of slots) if (material[key]) yield { node, texture:material[key] }
    }
  }
  yield null
  if (node.visible !== false) for (const child of node.children) yield* maps(child)
}

function inBreak(game) {
  if (game.state === 'title' || game.state === 'intro') return true
  // Later briefings use the native pause state, as do the map and settings.
  return game.state === 'paused' && /^chapter[2-5]$/.test(
    game.menus?.root?.getAttribute?.('data-harbor-narrative'))
}

export function textureWarmup(g) {
  const { renderer, scene, THREE:T } = g
  const view = renderer?.domElement?.ownerDocument?.defaultView ?? globalThis.window
  // Three r180 tracks initialized maps and shared sources in this WeakMap.
  // Without idle scheduling or residency checks, leave uploads to normal draws.
  if (!T || !scene?.children || !renderer?.initTexture || !renderer.properties?.has ||
      !view?.requestIdleCallback || !view.cancelIdleCallback) return { chapter(){}, dispose(){} }
  const sphere = T.Sphere && new T.Sphere()
  let pending = null, disposed = false, available = 32 * MiB
  function cancel() {
    if (pending != null) view.cancelIdleCallback(pending)
    pending = null
  }
  function chapter() {
    cancel()
    if (disposed || !available) return
    const candidates = maps(scene), started = view.performance.now()
    let bytes = Math.min(available,8 * MiB), count = 0
    function step(deadline) {
      pending = null
      const now = view.performance.now()
      if (disposed || now - started > 2000 || view.document.hidden ||
          view.document.documentElement.classList.contains('harbor-loading') ||
          !inBreak(g.game) || renderer.getContext().isContextLost()) return
      // The title camera tours the old terminal, far from the first spawn.
      const origin = g.game.state === 'title' ? g.level?.playerStart?.pos : g.player?.pos
      for (let i=0; i<256 && deadline.timeRemaining()>2 && view.performance.now()-now<1.5; i++) {
        const { value, done } = candidates.next()
        if (done) return
        if (!value) continue
        const { node, texture } = value
        if (renderer.properties.has(texture) || renderer.properties.has(texture.source)) continue
        const cost = uploadBytes(texture,T,view)
        if (!cost || cost > bytes) continue
        const bounds = node.boundingSphere ?? node.geometry?.boundingSphere
        if (origin && sphere && bounds &&
            sphere.copy(bounds).applyMatrix4(node.matrixWorld).distanceToPoint(origin) > CHUNK_RANGE) continue
        // An ancestor might have been hidden or removed between slices.
        let parent = node
        while (parent && parent.visible !== false && parent !== scene) parent = parent.parent
        if (parent !== scene) continue
        try { renderer.initTexture(texture) } catch { return }
        available -= cost
        bytes -= cost
        if (++count >= 16 || !bytes || view.performance.now()-now > 5) return
        break // at most one synchronous upload per idle callback
      }
      pending = view.requestIdleCallback(step)
    }
    pending = view.requestIdleCallback(step)
  }
  return { chapter, dispose(){ disposed = true; cancel() } }
}
