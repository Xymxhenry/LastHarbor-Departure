// Isolated UI regression, deliberately independent of WebGL. Run after
// npm run build. Uses real menu markup, card builders and locale modules,
// with a fixture for native gameplay, input and equipment.
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import { chromium } from '@playwright/test'

const dist = new URL('../../dist/',import.meta.url)
const src = await fs.readFile(new URL('last-harbor-night/index.html',dist),'utf8')
const keys = [...src.matchAll(/<dl class="keys">[\s\S]*?<\/dl>/g)].map(m=>m[0])
const template = src.match(/<div class="m-veil">[\s\S]*?<div class="loc-card"[^>]*>[\s\S]*?<\/div>/)?.[0]
assert.ok(template && keys.length === 2)
const menu = template.replace('${$C}',keys[0]).replace('${ZC}',keys[1])
  .replace(/\$\{dM\.map[^\n]+?\.join\(""\)\}/,'<button>低</button><button>中</button><button>高</button><button>极高</button>')
assert.ok(!menu.includes('${'))
const pageSource = src.slice(0,src.indexOf('<script>',src.indexOf('<body'))) + `
  <div class="menu" data-screen="title">${menu}</div>
  <div class="comms"><span class="comms-who"></span><span class="comms-t"></span></div>
  <div class="hud"><div class="h-obj-t"></div><div class="h-plabel"></div></div>
  </body></html>`
const browser = await chromium.launch({
  ...(process.env.CHROME_BIN ? { executablePath:process.env.CHROME_BIN } : {channel:'chrome'}),
  headless:true, args:['--disable-gpu'],
})
const errors = []
try {
  const page = await browser.newPage({viewport:{width:1280,height:800},locale:'en-US'})
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',request=>{
    const path = new URL(request.request().url()).pathname
    if (path === '/') return request.fulfill({body:pageSource,contentType:'text/html; charset=utf-8'})
    if (!/^\/[\w.-]+\.mjs$/.test(path)) return request.fulfill({status:204})
    return request.fulfill({path:new URL('local'+path,dist).pathname,contentType:'text/javascript'})
  })
  await page.goto('http://locale.test/')
  const result = await page.evaluate(async()=>{
    const { installBootI18n, installI18n, bindLocalizedTexture } = await import('./i18n.mjs')
    const { installNarrative } = await import('./opening-narrative.mjs')
    const { installCampaignDialogue } = await import('./campaign-dialogue.mjs')
    const { installChapter3Conversation } = await import('./campaign-ch3-conversation.mjs')
    const { installChapter4Dossier } = await import('./campaign-ch4-dossier.mjs')
    const { installPlayerInterface } = await import('./player-interface.mjs')
    const { playerPreferences } = await import('./player-settings.mjs')
    const require = (value,label)=>{ if (!value) throw Error(label) }
    const menu = document.querySelector('.menu'), original = menu.textContent
    const g = {
      game:{menus:{root:menu,locationCard(){}},state:'title',flow:{},run:{time:0},skipIntro(){return true},
        pause(){this.state='paused'},resume(){this.state='playing'},update(){}},
      input:{setGameplay(){},exitLock(){},requestLock(){}}, weapon:{},
      hud:{root:document.querySelector('.hud'),radio(){},clearRadio(){},show(){},setPrompt(){},update(){}},
      player:{alive:true,enabled:true},events:{on(){},emit(){}},
      mats:{label(t){return {material:{map:t}}}},
    }
    const berth = {material:{map:'七号登船点'}}
    g.mats.label.harborPending = [['七号登船点',{},berth]]
    installBootI18n('en')
    require(document.querySelector('.boot-mark').textContent==='Last Harbor','Boot label')
    const i = installI18n(g,'en')
    const { installLoading } = await import('./campaign-loading.mjs')
    const loading = installLoading({getSettings:()=>({language:i.language})})
    const texture = new EventTarget()
    let legend
    bindLocalizedTexture(g,texture,t=>{legend=t('sign.biohazard')})
    require(legend==='07 / Medical waste · Keep sealed','English canvas')
    require(menu.querySelector('[data-act="deploy"]').textContent==='New game','English title')
    const sign = g.mats.label('维修安全屋 ←')
    require(sign.material.map === 'Workshop ←','English sign')
    require(berth.material.map === 'Boarding 07','Prebuilt berth sign')
    i.setLanguage('zh-CN')
    loading.progress('ready',7)
    await Promise.resolve()
    require(document.querySelector('#boot-msg').textContent.trim()==='准备就绪   7 / 7','Chinese progress')
    require(legend==='07 / 医疗废物 · 禁止开箱','Chinese canvas')
    texture.dispatchEvent(new Event('dispose'))
    require(menu.textContent===original && document.title.includes('末港'),'Chinese title')
    require(sign.material.map==='维修安全屋 ←','Chinese sign')
    require(berth.material.map === '七号登船点','Prebuilt sign restored')
    i.setLanguage('en')
    await Promise.resolve()
    require(!i.snapshot().missing.length,'Boot diagnostics '+i.snapshot().missing)
    require(legend==='07 / 医疗废物 · 禁止开箱' && !i.snapshot().surfaces,'Released texture')
    loading.progress('ready',7)
    require(document.querySelector('#boot-msg').textContent.trim()==='Ready   7 / 7','English progress')
    document.querySelector('#boot').remove()
    menu.querySelector('.lg-touch').remove()
    const n = window.__lastHarborNarrative = installNarrative(g,null,{campaignM2:true,chapter3Available:true,chapter4Available:true,chapter5Available:true})
    const prefs = playerPreferences('en-US',false)
    installPlayerInterface(g,{readSave:()=>({status:'empty'})},prefs,i,{apply(){},exportReport(){}})
    const typing = document.querySelector('.h-obj-t')
    typing.textContent = i.reveal(typing,'搜索五号泊位安保亭 · 取得 P12 手枪',7)
    const partial = typing.textContent
    const interaction = document.querySelector('.h-plabel')
    interaction.textContent = '按住 E · 关闭岗亭门'
    const pick = language => {
      const control = menu.querySelector('#harbor-language')
      control.value = language
      control.dispatchEvent(new Event('change'))
      require(i.language === language && document.documentElement.lang === language, 'Locale failed '+language)
      require(playerPreferences('zh-CN',false).getSettings().language === language,'Locale persistence '+language)
    }
    pick('zh-CN')
    require(interaction.textContent==='关闭岗亭门','Single-press shelter prompt')
    require(typing.textContent==='搜索五号泊位安','Chinese typewriter')
    pick('en')
    await Promise.resolve()
    require(!/\p{Script=Han}/u.test(menu.textContent),'Untranslated controls or menu text')
    require(interaction.textContent==='Close booth door','Translated shelter prompt')
    interaction.textContent = '按住 E · 开启维护门'
    await Promise.resolve()
    require(interaction.textContent==='Hold E · Open service gate','Hold prompt')
    require(typing.textContent===partial && partial.startsWith('Find'),'English typewriter')
    const key = code=>document.dispatchEvent(new KeyboardEvent('keydown',{code,bubbles:true,cancelable:true}))
    let cards = 0
    async function read(model) {
      const count = model.snapshot().cardCount
      for (let index=0; index<count; index++) {
        await Promise.resolve()
        const dialog = menu.querySelector('.harbor-opening-dialog:not([hidden])')
        const line = dialog.querySelector('.comms-t')
        const displayed = line.textContent
        require(displayed.length && !/\p{Script=Han}/u.test(dialog.textContent+dialog.getAttribute('aria-label')),'Untranslated '+dialog.textContent)
        require(model.snapshot().cardIndex===index,'Wrong page')
        i.setLanguage('zh-CN')
        require(/\p{Script=Han}/u.test(line.textContent),'Missing Chinese page')
        i.setLanguage('en')
        require(line.textContent===displayed && model.snapshot().cardIndex===index,'Switch changed the page')
        cards++
        if (index+1<count) key('ArrowRight')
      }
      key('Enter')
      require(!model.snapshot().active,'Dialog stayed open')
    }
    n.setReplayProgress({blackboxEntered:true,berth6Reached:true,chapter3Completed:true,chapter4Completed:true})
    for (const name of ['replay','replayChapter2','replayChapter3','replayChapter4']) {
      require(n[name](),name)
      await read(n)
    }
    n.setReplayProgress({})
    g.game.state='playing'
    for (const model of [
      installCampaignDialogue(g,{guard:{scan(){},warn(){},release(){}}}),
      installChapter3Conversation(g),
      installChapter4Dossier(g),
    ]) {
      require(model.open(),'Conversation')
      await read(model)
    }
    for (const name of ['openChapter5','openChapter5Power','openChapter5Control','openChapter5Fault']) {
      require(n[name]({requireConfirm:true}),name)
      await read(n)
    }
    const nativeLabels = [...menu.querySelectorAll('[aria-label]:not([data-harbor-ui])')].map(el=>el.getAttribute('aria-label'))
    require(!/\p{Script=Han}/u.test(nativeLabels.join('')),'Untranslated accessibility label')
    return {...i.snapshot(),cards}
  })
  assert.equal(result.cards,75)
  assert.deepEqual(result.missing,[])
  for (const [width,height] of [[930,543],[1180,600],[1280,720],[1280,800],[1366,768],[1440,900],[1920,1080]]) {
    await page.setViewportSize({width,height})
    const overflow = await page.evaluate(()=>[...document.querySelectorAll('.m-title,.m-title-main,.m-word,.m-legend,.m-title .m-actions')]
      .filter(e=>e.clientWidth && e.scrollWidth>e.clientWidth+1).map(e=>e.className))
    assert.deepEqual(overflow,[],width+' x '+height)
  }
  assert.deepEqual(errors,[])
  console.log(JSON.stringify({scope:'Isolated UI fixture',browser:browser.version(),...result}))
} finally {
  await browser.close()
}
