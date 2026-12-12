// The native typewriters progressively truncate a Chinese string. Translate
// from the complete line before slicing, with unchanged reveal/queue timing.
export function localizationAdapters(code, edits) {
  const writes = [
    ['se','objective','u','re','we'],
    ['ae','radio','N','ce','ve'],
  ]
  const found = new Set()
  function visit(node, scope) {
    // Berth 7 and the original equipment load before night.mjs. Retain
    // label references until the locale runtime claims the native cache.
    if (scope === 'd' && node.type === 'AssignmentExpression' &&
        code.slice(node.start,node.end) === 'A.material.name="label"') {
      if (found.has('labels')) throw Error('Duplicate native label boundary')
      found.add('labels')
      edits.push({name:'i18n.labels', start:node.start, end:node.end,
        value:'(d.harborPending!==null&&/[一-鿿]/.test(v)&&(d.harborPending??=[]).push([v,g,A]),A.material.name="label")'})
    }
    if (node.type !== 'AssignmentExpression' || node.left.property?.name !== 'textContent') return
    for (const [fn, name, element, source, index] of writes) {
      if (scope !== fn || node.left.object?.name !== element) continue
      const before = source+'.slice(0,'+index+')'
      if (code.slice(node.right.start,node.right.end) !== before) continue
      if (found.has(name)) throw Error('Duplicate HUD text boundary ' + name)
      found.add(name)
      edits.push({name:'i18n.'+name, start:node.right.start, end:node.right.end,
        value:'(window.__lastHarborI18n?.reveal('+[element, source, index].join(',')+')??'+before+')'})
    }
  }
  function validate() {
    if (found.size !== writes.length + 1) throw Error('Missing HUD text adapters, found ' + [...found].join(', '))
  }
  return {visit, validate}
}
