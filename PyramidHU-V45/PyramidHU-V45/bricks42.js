(()=>{
'use strict'
const d=document,lib=!!d.querySelector('#tabs [data-v]'),solver=!!d.getElementById('model28')
const names={solver:'Solver',study:'Reference charts',...lib?{compare:'Compare references',notes:'Reference notes',report:'Reference report',saved:'Saved references'}:{}}
const checkPractice=()=>{if(location.hash==='#bricks42-practice')location.replace('Live28.html')}
checkPractice();addEventListener('hashchange',checkPractice)
const pre=location.protocol==='file:'?'Open.html':'HeadsUp.html'
const create=(tag,t)=>{let n=d.createElement(tag);if(t)n.textContent=t;return n}
const sheet=create('style',`
body{padding-left:190px!important;box-sizing:border-box!important}
#rail42,#rail42 *{box-sizing:border-box;font-family:system-ui,sans-serif;line-height:1.35;letter-spacing:normal;text-transform:none}
#rail42{display:flex;flex-direction:column;position:fixed;inset:0 auto 0 0;z-index:50;width:190px;background:#0d1928;border:0;border-right:1px solid #213144;border-radius:0;margin:0;padding:22px 12px 15px;overflow:auto;color:#eef5ff;font-size:14px}
#rail42 strong{display:flex;gap:8px;align-items:center;font-size:19px;padding:0 7px}
#rail42 svg{width:24px;height:24px}
#rail42 details{background:none;border:none;padding:0;margin:22px 0 16px}
#rail42 summary{display:block;font-weight:500;color:#a3b8cc;cursor:default;list-style:none;padding:0 10px 8px;font-size:13px}
#rail42 a{display:block;text-align:left;text-decoration:none;background:none;color:#d9e4f0;border:1px solid transparent;padding:10px 11px;border-radius:7px;margin:2px 0;font-size:14px;font-weight:500}
#rail42 a:hover,#rail42 a:focus-visible{border-color:#88bc63;background:#1b2a3e;outline:none}
#rail42 a[aria-current]{background:#b6f477;color:#0d1b23;font-weight:700}
#rail42 small{background:none;color:#a1b3c6;margin:auto 0 0;padding:10px 8px 0;font-size:12px;border:none}
[data-brand42],#pre28,#offline28,#tabs{display:none!important}
@media(max-width:1080px){body{padding-left:0!important}#rail42{position:relative;inset:auto;width:100%;display:grid;grid-template-columns:1fr auto auto;align-items:center;gap:8px;padding:10px 3%;overflow:visible;border-bottom:1px solid #213144}
#rail42 strong{font-size:17px;padding:0}#rail42 small{grid-column:2;grid-row:1;padding:0;margin:0}#rail42 details{grid-column:3;grid-row:1;margin:0}
#rail42 summary{border:1px solid #476079;border-radius:7px;padding:7px 10px;cursor:pointer;color:#bef498}
#rail42 summary:after{content:' ▾'}#rail42 details>div{position:absolute;top:100%;right:0;background:#0d1928;box-shadow:0 14px 30px #0008;border:1px solid #324661;border-radius:0 0 12px 12px;padding:8px;min-width:210px;max-height:75vh;overflow:auto}}
`)
d.head.append(sheet)
const rail=create('aside'),mark=create('strong'),menu=create('details'),title=create('summary','Bricks'),links=create('div')
rail.id='rail42';rail.setAttribute('aria-label','Bricks')
mark.innerHTML='<svg viewBox="0 0 32 30" fill="none" stroke="#b7f576" stroke-width="2.4" stroke-linejoin="round" aria-hidden="true"><path d="M16 2 30 26 2 26Z M16 2 11 19 2 26 M11 19 30 26"/></svg>Pyramids'
title.textContent='Menu'
menu.append(title,links);rail.append(mark,menu,create('small','V45'));d.body.prepend(rail)
const narrow=matchMedia('(max-width:1080px)'),resize=()=>menu.open=!narrow.matches
resize();narrow.addEventListener('change',resize)
title.addEventListener('click',e=>{if(!narrow.matches)e.preventDefault()})
d.addEventListener('keydown',e=>{if(narrow.matches&&e.key==='Escape'&&menu.open){menu.open=false;title.focus()}})
d.addEventListener('click',e=>{if(narrow.matches&&!rail.contains(e.target))menu.open=false})
const tab=k=>d.querySelector('#tabs button[data-v="'+k+'"]')
function markCurrent(k){for(const a of links.children)if(a.dataset.key===k)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')}
function activate(k){
 if(!tab(k))return
 if(k==='compare'||k==='notes')window.activateStudy42?.()
 tab(k).click();markCurrent(k)
 if(narrow.matches)menu.open=false
}
for(const [k,label] of Object.entries(names)){
 const a=create('a',label);a.dataset.key=k
 a.href=k==='pre'?pre:k==='solver'?'Live28.html':'Library.html#bricks42-'+k
 if(lib&&tab(k))a.onclick=e=>{if(e.ctrlKey||e.metaKey||e.shiftKey)return;e.preventDefault();activate(k)}
 if(solver&&k==='solver')a.onclick=e=>{e.preventDefault();scrollTo(0,0);if(narrow.matches)menu.open=false}
 links.append(a)
}
if(lib){
 const read=()=>markCurrent(d.querySelector('#tabs [aria-pressed=true]')?.dataset.v||'study')
 new MutationObserver(read).observe(d.getElementById('tabs'),{subtree:true,attributes:true,attributeFilter:['aria-pressed']})
 const go=()=>{const k=location.hash.slice(10);if(location.hash.startsWith('#bricks42-')&&Object.hasOwn(names,k)&&tab(k))activate(k);else read()}
 go();addEventListener('hashchange',go)
}else markCurrent(solver?'solver':'pre')
const mount=d.getElementById('wizard26')
if(mount?.shadowRoot){
 mount.shadowRoot.append(create('style','[data-brand42]{display:none!important}'))
 if(mount.previousElementSibling?.querySelector('a[href="Live28.html"]'))mount.previousElementSibling.hidden=true
}
})()
