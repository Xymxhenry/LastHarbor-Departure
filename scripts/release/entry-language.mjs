// This small control must work before the game modules and WebGL are ready.
// The same buttons stay in place when night.mjs binds the settings store.
import { SETTINGS_KEY } from '../harbor/player-settings.mjs'

function earlyLanguage(key) {
  const root=document.documentElement, picker=document.getElementById('harbor-locale')
  let saved
  try { saved=JSON.parse(localStorage.getItem(key))?.language } catch {}
  function select(language) {
    root.lang=language
    picker.dataset.selected=language
    for(const button of picker.children)button.setAttribute('aria-pressed',String(button.lang===language))
    document.title=language==='en'?'Last Harbor: Departure':'末港·今夜离港 | Last Harbor:Departure'
  }
  root.classList.add('harbor-early')
  select(['zh-CN','en'].includes(saved)?saved:/^zh\b/i.test(navigator.language)?'zh-CN':'en')
  picker.onclick=event=>{
    if(event.target.tagName!=='BUTTON')return
    select(event.target.lang)
    // Preserve unrelated fields. The in-memory selection also works when
    // storage is blocked, including the handoff to the regular settings UI.
    try {
      const prefs=JSON.parse(localStorage.getItem(key))
      localStorage.setItem(key,JSON.stringify({...prefs,language:picker.dataset.selected}))
    } catch {}
  }
}

export function entryLanguage() {
  return `<style>
#harbor-locale{display:none;position:fixed;right:max(4.5vw,16px);top:calc(clamp(14px,5.5vh,52px) + var(--sat,0px) + 12px);z-index:10001;
  align-items:stretch;padding:3px;background:#080f13e8;border:1px solid #c9d3d344;pointer-events:auto}
.harbor-early #harbor-locale,.harbor-loading #harbor-locale,body:has(.menu.open[data-screen="title"]:not([data-harbor-narrative]) .panel[hidden]) #harbor-locale{display:flex}
#harbor-locale button{appearance:none;background:transparent;color:#dae2df;border:0;font:600 14px/1.25 var(--f-label);
  min-height:34px;padding:6px 13px;letter-spacing:.025em;cursor:pointer}
#harbor-locale button:hover{background:#ffffff18}
#harbor-locale button[aria-pressed=true]{color:#11171b;background:var(--signal)}
#harbor-locale button:focus-visible{outline:2px solid white;outline-offset:2px}
.harbor-early[lang=en] #boot .boot-mark,.harbor-early[lang=en] #boot .boot-sub{display:none}
.harbor-early[lang=en] #boot::before{content:"Last Harbor";color:var(--bone);font:900 clamp(34px,8vw,92px)/1 var(--f-display)}
.harbor-early[lang=en] #boot::after{content:"Loading…";color:var(--steel);text-transform:uppercase;letter-spacing:.18em;font:12px var(--f-mono)}
</style>
<div id="harbor-locale" role="group" aria-label="Language / 语言" data-harbor-ui>
  <button type="button" lang="zh-CN">简体中文</button><button type="button" lang="en">English</button>
</div><script>(${earlyLanguage.toString()})(${JSON.stringify(SETTINGS_KEY)})</script>`
}
