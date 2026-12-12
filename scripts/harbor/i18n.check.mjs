import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import { parse } from '@babel/parser'
import { english, translate, dictionary } from './i18n.mjs'
import { localizationAdapters } from './i18n-adapters.mjs'
import { campaignCh3Radio } from './campaign-ch3-dialogue.mjs'
import { CH5_ENDING_STAGES } from './campaign-ch5-ending-state.mjs'
import { CH2_SAFE_ZONES } from './campaign-ch2-layout.mjs'

const han = /\p{Script=Han}/u
function covered(text) {
  assert.doesNotMatch(english(text), han, text)
  assert.ok(english(text).trim(), text)
}

test('every catalog key resolves both ways, even when speakers recur or the source is punctuation', () => {
  for (const [key, [zh, en]] of Object.entries(dictionary)) {
    assert.equal(translate(key,'zh-CN'), zh)
    assert.equal(translate(key,'en'), en)
    assert.equal(english(zh), en, key)
    assert.ok(zh.trim() && en.trim(), key)
    assert.doesNotMatch(en, han, key)
  }
  assert.throws(()=>translate('ch42.missing','en'), /Unknown translation key/)
  assert.equal(english(null),null)
  assert.equal(english('unrecognized text'),'unrecognized text')
  assert.equal(english('未翻译的内容'),'未翻译的内容') // expose missing copy, never silently drop it
})

test('complete chapter headings, paragraph structure, character dialogue, radio and ending', () => {
  const counts = { 'ch1.opening':12, 'ch1.arrival':5, 'ch1.guard':9, 'ch2.opening':8,
    'ch3.opening':8, 'ch3.testimony':7, 'ch4.opening':8, 'ch4.dossier':4, 'ch5.opening':8,
    'ch5.power':2, 'ch5.control':2, 'ch5.fault':2 }
  for (const [group, cues] of Object.entries(campaignCh3Radio)) {
    counts['ch3.radio.'+group] = cues.length
    for (const cue of cues) covered(cue.who+'：'+cue.text)
  }
  for (const [group, count] of Object.entries(counts)) {
    for (let n=1; n<=count; n++) {
      const prefix = group+'.'+n
      const [source, translation] = dictionary[prefix+'.body']
      assert.ok(dictionary[prefix+'.speaker'])
      assert.equal(source.split('\n\n').length,translation.split('\n\n').length,prefix)
    }
  }
  for (const {text} of CH5_ENDING_STAGES) if (text) covered(text)
})

test('mixed language runtime interpolation covers timers, counts, inventory and controls', () => {
  const examples = [
    '按住 E · 请求机械守卫护送', '按住 E · 关闭岗亭门', '按住 E · 恢复应急供电',
    '已取得港务安保匕首 · 1 主武器 / 2 手枪 / 3 刀 · 左键轻击', 'E — 拾取港务 P12 安保手枪',
    '前往五号仓库深处 · 领取步枪、匕首、手电与弹药补给', '前往五号仓库深处 · 领取匕首',
    '补给恢复中：15s', '弹药补给 · 仓库外侧', '补给恢复中 · 9秒', '弹药补给冷却 · 8秒',
    '控制台锁定 · 清除封锁区感染者：2/5', '清除封锁区感染者：5/5 · 前往安全门控制台',
    '控制台锁定 · 尚有 1 只感染者', '权限覆盖：19 秒 · 69%', '仓库安全联锁初始化：剩余10s',
    '燃油输送中 · 73%', '燃油输送 100%', '离港联锁未就绪：应急电力、泊位安全门、燃油',
    '应急配电柜：应急母线无稳定电力', '发现敌情 · 西北方', '抵达 · 03 / 05',
    '末港启动失败：WebGL2', '章节加载失败：HTTP 404', 'P12 +12 · 已持步枪补满 · 一次领取',
    '已根据设备自动选择画质（高），运行不流畅时可降低画质。',
    ...CH2_SAFE_ZONES.map(zone=>zone.name+' / 独立电池'),
  ]
  for(const name of ['第二章','第三章','第四章','第五章','中央应急电力恢复','仓库控制机关','燃油输送中断']) {
    examples.push('跳过'+name+'报幕 · Esc', name+'报幕 · 手动翻页')
    if (name.startsWith('第')) examples.push('继续'+name+' · Enter','← / → 或 Space 翻页 · 最后一页按 Enter 继续'+name+' · Esc 跳过报幕')
  }
  for (const action of ['继续行动','前往维修柜','前往燃油阀']) {
    examples.push(action+' · Enter', '← / → 或 Space 翻页 · Esc 跳至末页 · 最后一页按 Enter '+action)
  }
  examples.forEach(covered)
  assert.equal(english('按住 E · 恢复应急供电'),'Hold E · Restore emergency power')
  assert.equal(english('按住 E · 请求机械守卫护送'),'Request a guard escort')
  assert.equal(english('权限覆盖：19 秒 · 69%'),'Override · 19s · 69%')
})

test('shipped legacy campaign literals resolve, excluding assets and disabled developer trials', async () => {
  const pending = ['night.mjs'], seen = new Set(), missing = new Set()
  while (pending.length) {
    const file = pending.pop()
    if (seen.has(file)) continue
    seen.add(file)
    const source = await fs.readFile(new URL(file,import.meta.url),'utf8')
    for (const match of source.matchAll(/(?:from\s*|import\s*\()['"]\.\/([\w.-]+\.mjs)['"]/g)) pending.push(match[1])
    // These newer modules render explicit language pairs, without the legacy
    // string adapter. The browser test checks the resulting UI.
    if (!han.test(source) || /^(i18n|campaign-map|campaign-objectives|campaign-loading|player-interface|graphics)/.test(file)) continue
    function visit(node,parent) {
      if (!node || typeof node !== 'object') return
      if (node.type === 'StringLiteral' && han.test(node.value)) {
        const text = node.value
        if (/^\/?assets\//.test(text) || /\bM1\b/.test(text)) return
        if (file === 'campaign-m2.mjs' && parent.type === 'ConditionalExpression' &&
            parent.consequent === node && source.slice(parent.test.start,parent.test.end).includes('Trial')) return
        // Fragments inside a dynamic phrase are covered by the interpolation cases above.
        if (file === 'opening-narrative.mjs' && ['二','三','四','五','开始','继续'].includes(text)) return
        for (const part of text.split(/<[^>]+>/g)) if (han.test(english(part))) missing.add(file+' / '+part)
      }
      for (const [key,child] of Object.entries(node)) if (key !== 'loc' && typeof child === 'object') visit(child,node)
    }
    visit(parse(source,{sourceType:'module'}))
  }
  assert.ok(seen.has('campaign-ch5-ending-state.mjs') && seen.has('campaign-ch2-safe-rooms.mjs'))
  assert.deepEqual([...missing],[])
})

test('source-verified typewriter adapters preserve native fallback and reject drift', () => {
  const code = 'u.textContent=re.slice(0,we);N.textContent=ce.slice(0,ve);A.material.name="label"'
  const nodes = parse(code).program.body.map(n=>n.expression)
  const edits = [], patches = localizationAdapters(code,edits)
  patches.visit(nodes[0],'se')
  assert.throws(()=>patches.validate(),/Missing/)
  patches.visit(nodes[1],'ae')
  patches.visit(nodes[2],'d')
  patches.validate()
  assert.match(edits[2].value,/harborPending/);
  for (const {value,start,end} of edits.slice(0,2)) assert.ok(value.endsWith('??'+code.slice(start,end)+')'))
  assert.throws(()=>patches.visit(nodes[1],'ae'),/Duplicate/)
})
