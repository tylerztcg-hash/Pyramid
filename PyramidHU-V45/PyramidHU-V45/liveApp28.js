(()=>{
'use strict'
const $=id=>document.getElementById(id)
const btn42=text=>String(text).replace(/\bSB(?:\s*\/\s*BTN)?\b/g,'BTN')
 .replace(/\b(BTN|BB) (\d+(?:\.\d+)?)(?![\d.]|\s*bb\b)/gi,'$1 $2 bb')
// Clean only the human-readable prefix. Leave chart file paths and solver inputs intact.
const source42=text=>String(text).replace(/^Pyramid heads-up cash, 100bb\b/i,'Heads-up cash, 100 bb')
 .replace(/^Pyramid 6-max cash, 100bb\b/i,'6-max cash, 100 bb')
 .replace(/^HU27 100bb\b/,'HU27 100 bb')
const project42=m=>({...m,
 label:m.ipSeat?m.label:btn42(m.label),source:source42(m.ipSeat?m.source:btn42(m.source))})
const models=window.input28=window.input28.map(project42)
const legacy42=(window.legacyInput41||[]).map(project42)
const HU=window.Ranges43
const sent44=new Map()
const empty44={key:'r43_srp',pot:500,stack:9750,label:'Heads-up',source:'No ranges loaded'}
let hu44=null
function model42(x){
 if(x?.key?.startsWith('r43_')){
  try{return x.config?.range43&&x.config.key===x.key?HU.modelFromConfig(x.config):null}catch{return null}
 }
 return (x?.legacy===true?legacy42:models).find(m=>m.key===x?.key)
}
const archived43=x=>{const m=model42(x);return !m?.ipSeat&&!m?.range43}
let nonce='',active=false,reviewed=null,epoch=0,records=[]
let plan42=null,job42=null
const results42=['ready','below'], restart42=['stopped','discarded']
const labels42={new:'New',running:'Running',ready:'Ready',below:'Below target',awaiting:'Decision needed · RAM still in use',stopped:'Stopped',discarded:'Discarded',failed:'Failed',unreadable:'Unreadable · Not available'}
const token42=s=>typeof s==='string'&&/^[0-9A-F]{64}$/.test(s)
const status=(s,t='')=>{
 $('status28').textContent=s;$('status28').dataset.state=t
 const banner=$('reviewNotice')
 if(banner){banner.hidden=t!=='error'||!$('work28').childElementCount;banner.textContent=banner.hidden?'':s}
}
const online=location.protocol==='http:'&&location.hostname==='127.0.0.1'
const message=e=>status(e.message,'error')
function cardText(v){
 return v.replace(/[\s,]/g,'').replace(/♠/g,'s').replace(/♥/g,'h').replace(/♦/g,'d').replace(/♣/g,'c').replace(/10/g,'T').replace(/[tjqka]/gi,s=>s.toUpperCase()).replace(/[CDHS]/g,s=>s.toLowerCase())
}
function board(raw=$('flop28').value){
 const b=cardText(raw)
 if(!/^(?:[2-9TJQKA][cdhs]){3}$/.test(b))throw Error('Enter three flop cards with suits, like Ks 8d 3c.')
 const repeat=b.match(/../g).find((c,i,a)=>a.indexOf(c)!==i)
 if(repeat)throw Error(repeat+' appears twice on the flop. Replace one copy.')
 return b
}
function hole(b,raw=$('hole28').value){
 const h=cardText(raw)
 if(!h)return ''
 if(/^(?:[2-9TJQKA][cdhs]){2}$/.test(h)){
  const [a,c]=h.match(/../g)
  if(a===c)throw Error('Your hand contains '+a+' twice. Change one card.')
  if(b.includes(a)||b.includes(c))throw Error((b.includes(a)?a:c)+' is already on the flop. Change that card in your hand.')
  return h
 }
 if(/^([2-9TJQKA])\1$/.test(h)){
  if(b&&b.match(/../g).filter(c=>c[0]===h[0]).length>2)throw Error('That pair is blocked by the flop.')
  return h
 }
 if(/^[2-9TJQKA]{2}[so]$/i.test(h)&&h[0]!==h[1])return h.slice(0,2).split('').sort((a,b)=>'AKQJT98765432'.indexOf(a)-'AKQJT98765432'.indexOf(b)).join('')+h[2].toLowerCase()
 throw Error('Enter two cards (Ac 8c), a pair (88), suited hands (QJs) or offsuit hands (QJo). You can also leave Hand blank.')
}
const selected=()=>sent44.get($('model28').value)||models.find(m=>m.key===$('model28').value)||empty44
const numeric=id=>{const f=$(id);if(!f.value||!f.checkValidity()||!Number.isFinite(+f.value))throw Error('Check '+f.parentNode.textContent.trim()+'.');return +f.value}
const fields=['rakePct','capBB','accuracyPct','threads','maxMemoryMB','reserveMB','maxSeconds','algorithm']
function sync42(){
 let b=''
 try{b=board()}catch{}
 window.sizing42.sync(selected(),b)
}
let memoryEdited42=false,memoryNotice42=''
function memoryHint42(){
 const hint=$('memoryHint42')
 if(hint)hint.textContent=memoryEdited42&&$('maxMemoryMB').value?
  'Using your memory limit. '+memoryNotice42:memoryNotice42
}
async function resources42(){
 const input=$('maxMemoryMB')
 try{
  const {freeMB,maxMemoryMB}=await api('resources42')
  if(!Number.isSafeInteger(freeMB)||freeMB<0)throw Error('Free memory unavailable.')
  if(freeMB<4352)throw Error('Only '+freeMB+' MB free. Free more memory before solving.')
  if(!Number.isSafeInteger(maxMemoryMB)||maxMemoryMB!==Math.min(1048576,freeMB-4096))
   throw Error('Memory estimate unavailable.')
  if(!memoryEdited42)input.value=maxMemoryMB
  memoryNotice42=freeMB+' MB free at connection. Suggested limit: '+maxMemoryMB+' MB (leaves at least 4096 MB free).'
 }catch(e){
  memoryNotice42='Could not set a memory limit. '+e.message+' Enter a safe limit in MB before solving.'
  if(!memoryEdited42)status(memoryNotice42,'error')
 }
 memoryHint42()
}
let role38=''
function clear38(){
 role38=''
 $('from38').hidden=true
}
function receive38(){
 if(!online||location.hash!=='#study38')return
 let x
 try{
  const raw=sessionStorage.getItem('pyramid.study38')
  sessionStorage.removeItem('pyramid.study38')
  history.replaceState(null,'',location.pathname)
  if(!raw||raw.length>512)throw Error()
  x=JSON.parse(raw)
  const mapping={"open":"srp","ten":"3bp","twentyTwo":"4bp","limp":"limp_check","iso350":"limp_iso350"}
  if(x.source!=='HU27'||!Object.hasOwn(mapping,x.node)||mapping[x.node]!==x.key||!models.some(m=>m.key===x.key)||
     !['IP','OOP'].includes(x.role)||typeof x.hand!=='string'||typeof x.board!=='string'||
     x.hand.length>4||x.board.length>6)throw Error()
  $('hole28').value=x.hand;$('flop28').value=x.board
  if(x.board&&board()!==x.board)throw Error()
  if(hole(x.board)!==x.hand)throw Error()
 }catch{
  $('hole28').value='';$('flop28').value=''
  $('guide32').textContent='Preflop selection unavailable. No hand was transferred. Check the matchup before entering a flop.'
  return
 }
 role38=x.role
 $('model28').value=x.key
 drawFills();modelText();sync42();invalidate()
 $('seat38').textContent='From Preflop · Inspecting '+(role38==='IP'?'BTN':'BB')
 $('from38').hidden=false
 $('follow38').onclick=()=>{clear38();invalidate()}
}

function brief(){
 const r=$('rakePct').value,c=$('capBB').value
 $('brief30').textContent='New solve only: '+[window.sizing42.summary(),r===''||c===''?'Choose rake at review':Number(r)===0&&Number(c)===0?'No rake':r+'% rake, '+c+' bb cap'].join(' · ')
}
function modelText(){
 const m=selected()
 $('sixNotice44').hidden=!m.ipSeat
 $('labTitle44').textContent=m.ipSeat?'Six-max calculations and saved solves':'Postflop solver and saved solves'
 $('format42').textContent=m.ipSeat?'Estimated inputs only':'Heads-up · '+m.label+' · '+m.source
 $('format42').hidden=false
 $('spot32').textContent=(m.oopSeat||'BB')+' acts first · '+m.pot/100+' bb in the pot · '+m.stack/100+' bb left per player'
 $('provenance').textContent=m.label+' · Flop start: '+m.pot/100+' bb pot · '+m.stack/100+' bb behind · '+m.source
}
function preview32(b,h){
 const row=$('summary32')
 row.replaceChildren()
 function add(text,suit){
  const el=document.createElement(suit?'b':'span')
  el.textContent=text
  if(suit)el.dataset.suit=suit
  row.append(el)
 }
 function cards(v){
  for(const [rank,suit] of v.match(/../g))add(rank+({s:'♠',h:'♥',d:'♦',c:'♣'})[suit],suit)
 }
 add('Flop');cards(b)
 if(h.length===4){add('Hand');cards(h)}
 else add(h?'Hand: '+h:'Full range')
}
function drawFills(previous={}){
 const m=selected(),el=$('fills28')
 el.replaceChildren()
 if(['ip','oop'].some(side=>m.missing?.[side]?.length)){
  const note=document.createElement('p')
  note.textContent='The source is missing some hand frequencies. Enter how often each hand reaches this flop, or choose another matchup. No values are assumed.'
  el.append(note)
 }
 for(const side of ['ip','oop'])for(const hand of m.missing?.[side]||[]){
  const key=side+'_'+hand,l=document.createElement('label'),i=document.createElement('input')
  l.textContent=(m[side+'Seat']||side.toUpperCase())+' '+hand+' · missing reach (%)'
  Object.assign(i,{type:'number',min:'0',max:'100',step:'any',placeholder:'0–100',id:key})
  if(Object.hasOwn(previous,key))i.value=100*previous[key]
  i.oninput=invalidate;l.append(i);el.append(l)
 }
}
function adjusted(m,fills){
 const rank='AKQJT98765432'
 const values=side=>m[side].map((v,i)=>{
  if(v!==null)return v
  const h=m.handOrder[i],p=[h[0],h[2]].sort((a,b)=>rank.indexOf(a)-rank.indexOf(b)).join('')
  return fills[side+'_'+p+(p[0]===p[1]?'':h[1]===h[3]?'s':'o')]
 })
 return {...m,ip:values('ip'),oop:values('oop')}
}
function config(preview=false){
 if(!selected()?.ipSeat&&!selected()?.range43)throw Error('Load both starting ranges for this line first.')
 if(!$('rakePct').value||!$('capBB').value){$('rakeChoice').hidden=false;throw Error('Choose a rake option above.')}
 const fills={}
 for(const i of $('fills28').querySelectorAll('input'))fills[i.id]=numeric(i.id)/100
 const m=adjusted(selected(),fills),b=board()
 if(m.range43&&!HU.compatible(m.ip,m.oop,b))throw Error('No compatible hands remain after flop card removal.')
 hole(b)
 if(!m.pot||!m.stack||[m.ip,m.oop].some(v=>v.length!==1326||v.some(x=>!Number.isFinite(x)||x<0||x>1)))throw Error('This source has missing ranges or funding. No solve started.')
 const lines=window.sizing42.lines(m,b)
 if(!Array.isArray(lines)||!lines.length)throw Error('Check the betting sizes. No betting lines were generated.')
 if(!preview&&!$('maxMemoryMB').value)throw Error('Enter a memory limit in Advanced settings before solving. '+memoryNotice42)
 const maxMemoryMB=preview&&!$('maxMemoryMB').value?undefined:numeric('maxMemoryMB')
 const c={key:m.key,board:b,rakeFraction:numeric('rakePct')/100,rakeCap:Math.round(numeric('capBB')*100),accuracyPct:numeric('accuracyPct'),threads:numeric('threads'),maxMemoryMB,reserveMB:numeric('reserveMB'),maxSeconds:numeric('maxSeconds'),algorithm:$('algorithm').value,lines}
 if(!c.accuracyPct||c.accuracyPct>100)throw Error('Enter a positive accuracy target in percent of pot.')
 if(c.accuracyPct*m.pot/100<0.000001)throw Error('Target is smaller than one millionth of a chip. Choose a higher percentage.')
 if(c.threads>256||c.maxMemoryMB>1048576||c.reserveMB>65536)throw Error('Check machine limits: at most 256 threads, 1048576 MB memory and 65536 MB reserve.')
 launchLimits42(c)
 if(!Number.isSafeInteger(c.rakeCap)||c.rakeCap>2147483647)throw Error('Check the rake cap in big blinds.')
 if((c.rakeFraction===0)!==(c.rakeCap===0))throw Error('Enter both rate and cap, or zero in both fields for no rake.')
 if(Object.keys(fills).length)c.fills=fills
 if(m.range43)c.range43=HU.configField(m)
 return c
}
async function api(action,payload={}){
 if(!nonce)throw Error('Connect to the local Windows solver first. No saved chart substituted.')
 const r=await fetch('/live28',{method:'POST',headers:{'X-Pyramid':nonce,'Content-Type':'text/plain'},body:JSON.stringify({action,...payload})})
 const t=await r.text()
 if(!r.ok)throw Error(t.slice(0,400))
 const result=JSON.parse(t)
 if(action==='readQueue'){
  $('queueWarning43').textContent=result.warning43||''
  delete result.warning43
 }
 return result
}
function buttons(){
 $('range44').disabled=active
 for(const name of ['hand43','board43','seat43','check43'])$(name).disabled=active
 const needsEstimate=plan42?.state==='new'
 $('estimate42').hidden=!needsEstimate
 $('estimate42').disabled=active||!nonce||!reviewed||!needsEstimate
 $('run28').disabled=active||!nonce||!reviewed||(needsEstimate&&!plan42.memory?.estimateToken)
 savedControls36()
 $('refresh28').disabled=active||!nonce
 for(const id of ['model28','flop28','hole28','review28','edit30','testRate','zeroRate','customRate','saved28','follow38',...fields])$(id).disabled=active
 for(const i of $('fills28').querySelectorAll('input'))i.disabled=active
 if($('sizingControls42'))$('sizingControls42').disabled=active
 controls42()
 window.refreshTransfer42?.(active,!!nonce)
}
function invalidate(){
 plan42=null;job42=null
 $('estimateInfo42').textContent=''
 $('summary32').replaceChildren()
 for(const f of document.querySelectorAll('.entry30 [aria-invalid]'))f.removeAttribute('aria-invalid')
 reviewed=null;$('confirm28').hidden=true;$('rakeChoice').hidden=true;$('cfgsummary').textContent='';$('inputs28').textContent='';brief()
 if($('work28').childElementCount)$('liveMark').textContent='Open result below shows its original settings, not the new entry.'
 else {$('stamp28').textContent='';$('liveMark').textContent=''}
 status(online?'':'Offline preview. Start Pyramids.cmd connects to your local solver.')
 buttons()
}
function review(){
 if(active)return
 invalidate()
 let field=$('flop28')
 try{
  const b=board()
  field=$('hole28')
  const h=hole(b)
  field=null
  if(!$('rakePct').value||!$('capBB').value){$('rakeChoice').hidden=false;$('rakeChoice').scrollIntoView({block:'nearest'});return}
  const c=config(!nonce),m=adjusted(selected(),c.fills||{})
  preview32(b,h)
  $('cfgsummary').textContent=m.label+' · '+$('brief30').textContent+' · Accuracy target: '+c.accuracyPct+'% of the pot · Time limit: '+(c.maxSeconds%60===0?c.maxSeconds/60+' min':c.maxSeconds+' s')
  const dump=(name,v)=>name+' · '+v.reduce((a,b)=>a+b,0).toFixed(4)+' weighted combos before board removal\n'+v.map((x,i)=>m.handOrder[i]+':'+x).join(' ')
  $('inputs28').textContent=[m.source,dump(m.ipSeat||'BTN',m.ip),dump(m.oopSeat||'BB',m.oop),c.lines.join('\n')].join('\n\n')
  $('confirm28').hidden=false
  status(nonce?'Checking saved solves and disk space…':'Inputs checked offline. No solve started. Open Start Pyramids.cmd on Windows to solve.')
  buttons()
  $('confirm28').focus({preventScroll:true})
  $('confirm28').scrollIntoView({block:'nearest'})
  if(nonce)return busy(async()=>{
   const check=await reviewPlan42(c)
   if(JSON.stringify(config())!==JSON.stringify(c))throw Error('Inputs changed. Review the solve again.')
   plan42=check;reviewed=JSON.stringify(c)
   const {state}=check
   $('run28').textContent=({new:'Confirm and solve',ready:'Open saved solve',below:'Open saved solve · Below target',
    running:'Follow solve',awaiting:'Review below-target result',stopped:'Review stopped solve',discarded:'Review discarded solve',failed:'Review failed solve'})[state]
   const text=state==='new'?'Estimate memory first. The estimate does not start a solve.':
    check.config.maxMemoryMB!==c.maxMemoryMB?'Matching saved solve · '+labels42[state]+' · Saved limit '+check.config.maxMemoryMB+' MB. Only the memory limit differs. No new solve will start.':
    'Exact match found · '+labels42[state]+'. No duplicate solve will start.'
   status(text+(state==='new'&&check.lowDisk?' '+diskWarning42(check):''),state==='new'&&check.lowDisk?'error':'')
  })
 }catch(e){
  message(e)
  field=field||[...$('fills28').querySelectorAll('input')].find(f=>!f.value||!f.checkValidity())
  if(!field){
   $('settings28').open=true
   field=fields.map($).find(f=>(nonce||f!==$('maxMemoryMB')||f.value)&&(!f.value||!f.checkValidity()))
  }
  if(field){field.setAttribute('aria-invalid','true');field.focus()}
 }
}
function counts37(items){
 const archived=items.filter(x=>archived43(x)&&x.state!=='unreadable').length
 items=items.filter(x=>!archived43(x)||x.state==='unreadable')
 const states=['ready','below','running','awaiting','stopped','discarded','failed']
 const counts=states.map(state=>{
  const n=items.filter(x=>x.state===state).length
  return n?n+' '+labels42[state]:''
 }).filter(Boolean)
 const incomplete=items.filter(x=>!states.includes(x.state)).length
 if(incomplete)counts.push(incomplete+' incomplete')
 if(archived)counts.push(archived+' archived · Not for study')
 return counts.join(' · ')
}
function stamp37(x,m,how,node){
 const {stats:s,config:c}=x
 const result=document.createDocumentFragment()
 const el=(tag,text)=>{const a=document.createElement(tag);a.textContent=text;return a}
 const num=n=>Number(n.toPrecision(8))
 const rake=c.rakeFraction===0?'No rake':'Rake '+num(c.rakeFraction*100)+'% capped at '+c.rakeCap/100+' bb'
 if(m.ipSeat)result.append(el('strong','Estimated inputs · Not a verified Pyramids solution · '))
 if(x.state==='below')result.append(el('strong','Below target · '))
 if(x.legacy)result.append(el('strong','Legacy · Read only · '+m.pot/100+' bb pot · '+m.stack/100+' bb behind · '))
 result.append(el('strong',[how,m.label,x.board].join(' · ')),
  el('div',[window.sizing42.saved(m,c.lines),rake].filter(Boolean).join(' · ')),
  el('div','Exploitability '+s.exploitPct+'% of pot · Target '+c.accuracyPct+'% · '+s.iterations+' iterations'),
  el('div',m.source))
 const box=document.createElement('details'),lines=el('pre',c.lines.join('\n'))
 lines.id='lines37'
 box.append(el('summary','Saved settings and '+c.lines.length+' betting lines'),
  el('div','Solve ID: '+x.id+' · Decision: '+node),
  el('div','Time limit '+c.maxSeconds+' s · '+c.threads+' threads · '+c.maxMemoryMB+' MB limit · '+c.reserveMB+' MB reserve · '+c.algorithm),
  el('div','Each line shows cumulative chip amounts from the flop. Advanced settings apply to a new solve only.'),lines)
 result.append(box)
 return result
}

async function list(select){
 const rows=await api('list')
 if(!Array.isArray(rows))throw Error('Saved solve list unavailable.')
 const items=rows.map(x=>x.state==='awaiting'&&!validAwaiting42(x,x.config)?
  {...x,state:'invalid',message:'The measured accuracy could not be verified. Refresh saved solves.'}:x)
 records=items
 $('saveCount').textContent=counts37(items)
 $('saved28').replaceChildren(new Option('Choose a saved solve',''),...items.map(item=>{
  const model=model42(item)
  const state=item.state==='archived'?'Excluded':Object.hasOwn(labels42,item.state)&&item.state!=='new'?labels42[item.state]:'Incomplete'
  return new Option((item.state==='unreadable'?'':archived43(item)?'Archived · Not for study · ':model.range43?'HU · '+model.source+' · ':'Estimate · ')+(item.legacy?'Legacy · ':'')+(model?.label||item.key)+' · '+item.board+' · '+state+(model?window.sizing42.tag(model,item.config?.lines):'')+' · '+item.id.slice(7,15),item.id)
 }))
 if(select)$('saved28').value=select
 buttons()
}
const seat33=s=>s==='IP'||s==='OOP'?s:''
let writes43=Promise.resolve()
function remember(id,node,h,role){
 const entry={id,node,h:h||'',role:seat33(role)},raw=JSON.stringify(entry)
 const rec=records.find(r=>r.id===id)
 if(rec){rec.position43=entry;if($('saved28').value===id)savedControls36()}
 try{localStorage.setItem('pyramid.live28.'+id,raw)}catch{}
 const writeError43='Could not save the review position on this PC.'
 if(nonce)writes43=writes43.then(async()=>{
  await api('position43',entry)
  if($('status28').textContent===writeError43&&rec?.position43===entry)status('Review position saved.','ok')
 }).catch(()=>status(writeError43,'error'))
}
// The bridge may reorder object keys and round-trip decimal inputs. Ordered
// arrays (especially bet lines) must agree; don't compare labels or counts alone.
function samePlan(a,b){
 if(a===b)return true
 if(typeof a==='number'&&typeof b==='number')return Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=1e-12*Math.max(Math.abs(a),Math.abs(b))
 if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false
 const keys=Object.keys(a)
 return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&samePlan(a[k],b[k]))
}
function verifyPlan(x,c){
 if(!c||x.key!==c.key||x.board!==c.board||!samePlan(x.config,c))throw Error('Saved settings differ from the requested solve. Nothing opened.')
}
function validMeasurement42(s,c,m,miss){
 const target=c?.accuracyPct,pot=m?.pot
 return Number.isFinite(pot)&&pot>0&&Number.isSafeInteger(s?.iterations)&&s.iterations>0&&
  Number.isFinite(target)&&target>0&&target<=100&&Number.isFinite(s.exploitPct)&&s.exploitPct>=0&&
  Number.isFinite(s.exploitChips)&&s.exploitChips>=0&&(s.exploitPct>target)===miss&&
  (!miss||100*s.exploitChips/pot>target)&&Math.abs(100*s.exploitChips/pot-s.exploitPct)<=1e-7
}
function validAwaiting42(x,c){
 // The worker sets belowTarget only after the user chooses Open anyway.
 return x.belowTarget!==true&&x.stats?.belowTarget===false&&x.stats.accuracyReached===false&&
  validMeasurement42(x.stats,c,model42(x),true)
}
function check42(x,c,id){
 if(!x||!/^LIVE28_[A-F0-9]{24}_(?:[2-9TJQKA][cdhs]){3}$/.test(x.id)||!c||
    !x.id.endsWith('_'+c.board)||(id&&x.id!==id)||!Object.hasOwn(labels42,x.state))
  throw Error('Solve identity or status changed. Refresh saved solves.')
 verifyPlan(x,c)
 if(x.state==='awaiting'&&!validAwaiting42(x,c))
  throw Error('The worker’s measured accuracy does not support this decision. Refresh saved solves.')
 return x
}
async function preflight42(c){
 const x=check42(await api('preflight',{config:c}),c)
 if(x.legacy)throw Error('Legacy models are read only.')
 if(x.existing!==(x.state!=='new')||typeof x.lowDisk!=='boolean'||!Number.isFinite(x.freeMB)||x.freeMB< -1||
    !Number.isFinite(x.requiredMB)||x.requiredMB<0)throw Error('Unable to verify saved solves and disk space. Nothing started.')
 return x
}
async function reviewPlan42(c){
 const exact=await preflight42(c)
 if(exact.existing&&exact.state!=='below')return exact
 // Memory varies at startup. Only reuse completed saves, never a pending
 // job, with every other setting and ordered betting line identical.
 await list()
 const match=records.filter(x=>!x.legacy&&results42.includes(x.state)&&x.key===c.key&&x.board===c.board&&
  Number.isSafeInteger(x.config?.maxMemoryMB)&&x.config.maxMemoryMB>=256&&x.config.maxMemoryMB<=1048576&&
  samePlan(x.config,{...c,maxMemoryMB:x.config.maxMemoryMB}))
  .sort((a,b)=>Number(b.state==='ready')-Number(a.state==='ready')||
   Number(b.config.maxMemoryMB===c.maxMemoryMB)-Number(a.config.maxMemoryMB===c.maxMemoryMB)||
   b.config.maxMemoryMB-a.config.maxMemoryMB||a.id.localeCompare(b.id))[0]
 if(!match)return exact
 const checked=await preflight42(match.config)
 if(checked.id!==match.id||checked.state!==match.state)throw Error('Saved solve changed. Review again.')
 return checked
}
function failure42(x){
 const text=typeof x.message==='string'?x.message.slice(0,512):''
 const s=x.stats
 if(s?.oversized!==true)return text
 const detail=Number.isFinite(s.estimateMB)&&Number.isFinite(s.budgetMB)?
  'Estimated memory: '+s.estimateMB+' MB. Available budget: '+s.budgetMB+' MB.':'The tree exceeds the memory budget.'
 return (text||detail)+' Try fewer sizes or free more memory and review the limit.'
}
function launchLimits42(c){
 if(!Number.isInteger(c.maxSeconds)||c.maxSeconds<1||c.maxSeconds>5400||
    !Number.isInteger(c.reserveMB)||c.reserveMB<4096)
  throw Error('New solves need at least 4096 MB reserved and a time limit of 1 to 5400 seconds. Review a new plan with these limits.')
}
function memoryText42(s,c){
 launchLimits42(c)
 if(!s||!Number.isSafeInteger(s.estimateMB)||s.estimateMB<1||
    !Number.isSafeInteger(s.freeMB)||s.freeMB<0||s.reserveMB!==c.reserveMB||
    s.budgetMB!==Math.max(0,Math.min(c.maxMemoryMB,s.freeMB-s.reserveMB))||
    s.oversized!==(s.estimateMB>s.budgetMB))
  throw Error('Memory estimate unavailable or inconsistent. Nothing started.')
 const detail='Estimated memory: '+s.estimateMB+' MB · Budget: '+s.budgetMB+' MB · Free: '+s.freeMB+' MB · Reserve: '+s.reserveMB+' MB.'
 if(s.oversized)throw Error(detail+' Too large. Use fewer sizes or free more memory. No solve started.')
 return detail
}
async function estimatePlan42(c,x){
 launchLimits42(c)
 if(x.legacy||!token42(x.hash))throw Error('Cannot verify this plan for a new solve.')
 const s=await api('estimate42',{config:c})
 if(s.id!==x.id||s.hash!==x.hash)throw Error('Memory estimate belongs to another plan. Review again.')
 const text=memoryText42(s,c)
 if(typeof s.estimateToken!=='string'||!/^[a-f0-9]{32}$/.test(s.estimateToken))throw Error('Estimate not approved. Estimate memory again.')
 return {text,estimateToken:s.estimateToken}
}
const diskWarning42=x=>'Low disk space: '+x.freeMB+' MB free. Allow about '+x.requiredMB+' MB for this solve.'
function diskOK42(x){
 if(x.freeMB<=512)throw Error('Disk space is unavailable or at the 512 MB reserve. Free space before starting this solve.')
 if(!x.lowDisk||window.confirm(diskWarning42(x)+'\nStart this solve anyway?'))return true
 status(diskWarning42(x)+' Nothing started.','error')
 return false
}
function checkStats42(x,c,m,below){
 const s=x.stats
 if((below?(x.state!=='below'||x.belowTarget!==true||s?.belowTarget!==true||s.accuracyReached!==false):
    (x.state!=='ready'||x.belowTarget===true||s?.belowTarget===true||s?.accuracyReached!==true))||
    !validMeasurement42(s,c,m,below))
  throw Error('Result status or accuracy does not match the saved solve. No new strategy opened.')
}
async function show(id,node,h,m,how,c,role='',below=false){
 status((below?'Below target · ':'')+'Reading solver decision: '+node)
 const x=await api('open',{id,node})
 if((m.range43?!samePlan(model42(x)?.range43,m.range43):model42(x)!==m)||(x.legacy||x.pot!==undefined||x.stack!==undefined)&&(x.pot!==m.pot||x.stack!==m.stack))
  throw Error('Saved model, pot or stack differs. No strategy opened.')
 if(x.id!==id||x.node?.id!==node||!id.endsWith('_'+x.board)||x.key!==m.key||cardText(x.node.board||x.board).slice(0,6)!==x.board||!Array.isArray(x.handOrder)||x.handOrder.length!==1326||x.handOrder.some((card,i)=>card!==m.handOrder[i]))throw Error('Result does not match the requested hand history. Nothing opened.')
 verifyPlan(x,c)
 checkStats42(x,c,m,below)
 const target=document.createElement('div')
 x.seats=[m.ipSeat||'BTN',m.oopSeat||'BB']
 x.chipsPerBB=100;x.flopStack=m.stack;x.flopPot=m.pot
 if(node==='r:0'){
  const ranges=adjusted(m,c.fills||{})
  x.startRanges={IP:ranges.ip,OOP:ranges.oop}
 }
 let currentHand=h,currentSeat=seat33(role)
 x.handSeat=currentSeat
 x.onHandChange=held=>{
  if(!target.isConnected)return
  if(m.range43){$('hand43').value=held;title45()}
  currentHand=held;$('hole28').value=held;remember(id,node,held,currentSeat)
 }
 x.onSeatChange=next=>{
  if(!target.isConnected)return
  currentSeat=seat33(next);if(role38)clear38()
  if(m.range43&&currentSeat){role38=currentSeat;$('seat43').value=currentSeat==='IP'?'BTN':'BB';title45()}
  remember(id,node,currentHand,currentSeat)
 }
 const visit=(next,held=currentHand,seat=currentSeat)=>target.isConnected&&busy(()=>show(id,next,held,m,how,c,seat33(seat),below))
 if(!window.displayStreet28(target,x,visit,h))throw Error('Decision data did not pass validation. No new strategy opened. The saved decision is unchanged.')
 const stamp=stamp37(x,m,how,node)
 $('work28').replaceChildren(target)
 $('stamp28').replaceChildren(stamp)
 if(m.range43){
  $('hand43').value=h;$('hole28').value=h;$('board43').value=x.board
  title45()
  $('answer43').textContent=(below?'Below target':'Result open')+' · '+m.label+' · '+m.source
 }
 $('settings28').open=false
 $('savedDrawer').open=false
 remember(id,node,h,currentSeat)
 status((below?'Below target · ':'')+'Solver result opened. '+(x.message||''),below?'warning':'ok')
 $('stamp28').scrollIntoView({block:'start',behavior:'instant'})
}
async function busy(fn){
 if(active)return
 active=true;buttons()
 try{await fn()}catch(e){message(e)}finally{active=false;buttons()}
}
function controls42(){
 const box=$('solveControls42'),j=job42,x=j?.info, state=x?.state
 const running=state==='running',waiting=state==='awaiting',fresh=restart42.includes(state)
 box.hidden=!(running||waiting||fresh)
 $('stop42').hidden=!running
 $('stop42').disabled=!running||!token42(x.controlToken)||!!j.stopSent||!!j.stopRequest
 $('fresh42').hidden=!fresh
 $('fresh42').disabled=active||!fresh||!token42(x.hash)||!token42(x.retryToken)
 for(const id of ['keep42','below42','discard42']){
  $(id).hidden=!waiting
  $(id).disabled=active||!waiting||!token42(x.controlToken)
 }
 if(box.hidden){$('solveInfo42').textContent='';return}
 const title=j.m.label+' · '+x.board
 const detail=running?(j.stopSent||j.stopRequest?'Stopping…':'Running'):
  waiting?'The engine is holding RAM until you choose an action. Closing this tab does not free it. Below target · '+x.stats.exploitPct+'% of pot · '+
   'Target '+j.c.accuracyPct+'%. Open anyway saves this result as Below target.':
   labels42[state]+' · Start fresh uses the same settings and starts from the beginning.'
 $('solveInfo42').textContent=title+'\n'+detail
}
function onQueueActive(info){
 if(!info){
  if(job42?.queue&&job42.info.state==='running')job42=null
 }else{
  const m=model42(info)
  check42(info,info.config)
  if(!m||info.state!=='running')throw Error('Unexpected queue job.')
  if(job42?.queue&&job42.info.state==='running'&&job42.info.id===info.id)job42.info=info
  else job42={info,m,c:info.config,h:'',role:'',queue:true}
 }
 controls42()
}
function onQueueDecision(info){
 const m=model42(info)
 check42(info,info.config)
 if(!m||!['awaiting','stopped','discarded'].includes(info.state))throw Error('Unexpected queue decision.')
 job42={info,m,c:info.config,h:'',role:'',queue:true}
 controls42()
 $('solveControls42').scrollIntoView({block:'nearest'})
}
// A running monitor holds the normal UI lock. Stop is the only command that
// bypasses it; the worker token binds the confirmation to this exact phase.
$('stop42').onclick=async()=>{
 const j=job42,x=j?.info
 if(x?.state!=='running'||!token42(x.controlToken)||j.stopSent||j.stopRequest)return
 if(!window.confirm('Stop this solve? Unfinished work will be lost.'))return
 if(j!==job42||x!==j.info)return
 window.pauseSolveQueue?.()
 j.revision=(j.revision||0)+1
 j.stopRequest=api('stop',{id:x.id,controlToken:x.controlToken,confirm:true})
 controls42();status('Stopping…')
 try{
  const reply=check42(await j.stopRequest,j.c,x.id)
  if(job42!==j)return
  j.stopSent=true
  if(reply.state!=='running')j.outcome=reply
 }catch(e){if(job42===j)message(e)}
 finally{j.stopRequest=null;if(job42===j)controls42()}
}
async function monitor(info,m,h,how,c,role=''){
 const id=check42(info,c).id
 const start=Date.now(),ticket=++epoch
 const j=job42={info,m,c,h,role,revision:0}
 try{
  while(j.info.state==='running'){
   controls42()
   status(j.stopSent||j.stopRequest?'Stopping…':j.info.message||'Solving…')
   $('liveMark').textContent=Math.floor((Date.now()-start)/1000)+' s elapsed'
   await new Promise(r=>setTimeout(r,1500))
   if(epoch!==ticket||job42!==j)return
   if(j.stopRequest)await j.stopRequest.catch(()=>{})
   if(j.outcome){j.info=j.outcome;break}
   const revision=j.revision
   let next
   try{next=await api('status',{id})}
   catch(e){if(revision!==j.revision)continue;throw e}
   // A poll issued before Stop cannot replace its acknowledgement.
   if(epoch!==ticket||job42!==j)return
   if(revision!==j.revision)continue
   j.info=check42(next,c,id)
  }
  info=j.info
  const state=info.state
  if(!['awaiting','stopped','discarded'].includes(state))job42=null
  controls42()
  $('liveMark').textContent=labels42[state]
  if(job42===j){
   status(state==='awaiting'?'Below target. Choose how to continue.':labels42[state]+'. No strategy was saved.')
   $('solveControls42').scrollIntoView({block:'nearest'})
  }
  await list(id)
  if(job42===j)return
  if(!results42.includes(state)){
   $('savedDrawer').open=true
   throw Error(failure42(info)||'Solve incomplete. No strategy opened.')
  }
  await show(id,'r:0',h,m,how,c,role,state==='below')
 }catch(e){
  if(job42===j&&j.info.state==='running'){job42=null;controls42()}
  throw e
 }
}
$('estimate42').onclick=()=>busy(async()=>{
 const c=config(),plan=plan42
 if(!plan||plan.state!=='new'||JSON.stringify(c)!==reviewed)throw Error('Review the current settings before estimating.')
 plan.memory=null
 $('estimateInfo42').textContent=''
 status('Estimating memory. No solve started.')
 const memory=await estimatePlan42(c,plan)
 if(plan!==plan42||JSON.stringify(config())!==reviewed)throw Error('Inputs changed. Review again.')
 plan.memory=memory
 $('estimateInfo42').textContent=memory.text
 status('Estimate fits. Confirm to solve.'+(plan.lowDisk?' '+diskWarning42(plan):''),plan.lowDisk?'error':'')
})
$('run28').onclick=()=>busy(async()=>{
 const c=config(),m=selected(),h=hole(c.board)
 if(!reviewed||!plan42||JSON.stringify(c)!==reviewed)throw Error('Inputs changed. Review the configuration again.')
 status('Checking the saved solve and disk space…')
 const check=plan42.existing?await preflight42(plan42.config):await reviewPlan42(c)
 if(check.id!==plan42.id||check.hash!==plan42.hash||(plan42.existing&&!check.existing))
  throw Error('The reviewed solve has changed. Review the configuration again.')
 const estimateToken=plan42.memory?.estimateToken
 if(!check.existing&&!estimateToken)throw Error('Estimate memory before solving.')
 if(!check.existing&&!diskOK42(check))return
 $('confirm28').hidden=true;reviewed=null;plan42=null
 $('work28').replaceChildren();$('stamp28').textContent=''
 const info=check.existing?check:check42(await api('solve',{config:c,estimateToken}),c,check.id)
 await monitor(info,m,h,results42.includes(info.state)?(info.config.maxMemoryMB===c.maxMemoryMB?'Exact saved match':'Saved match · '+info.config.maxMemoryMB+' MB limit'):'Solver',check.existing?check.config:c,role38)
})
function decide42(choice){
 const j=job42,x=j?.info
 if(active||x?.state!=='awaiting'||!token42(x.controlToken))return
 if(choice==='discard'&&!window.confirm('Discard this unfinished result? It cannot be reopened.'))return
 return busy(async()=>{
  check42(x,j.c,x.id)
  status(choice==='keep'?'Continuing the solve…':choice==='below'?'Saving Below target result…':'Discarding unfinished result…')
  const reply=check42(await api('decide',{id:x.id,controlToken:x.controlToken,choice,confirm:true}),j.c,x.id)
  if(j.queue)loadForm42(x,j.m)
  await monitor(reply,j.m,j.h,'Solver',j.c,j.role)
 })
}
for(const choice of ['keep','below','discard'])$(choice+'42').onclick=()=>decide42(choice)
$('fresh42').onclick=()=>busy(async()=>{
 const j=job42,x=j?.info
 if(!restart42.includes(x?.state)||!token42(x.retryToken)||!token42(x.hash))return
 const check=await preflight42(j.c)
 if(check.id!==x.id||check.state!==x.state||check.retryToken!==x.retryToken||check.hash!==x.hash)
  throw Error('The previous attempt changed. Refresh saved solves before starting again.')
 status('Estimating memory for a fresh solve…')
 const memory=await estimatePlan42(j.c,check)
 if(!window.confirm(memory.text+'\nStart this solve from the beginning?')){status('Cancelled. No solve started.');return}
 if(!diskOK42(check))return
 status('Starting a fresh solve…')
 const reply=check42(await api('retry',{id:x.id,hash:x.hash,retryToken:x.retryToken,estimateToken:memory.estimateToken,confirm:true}),j.c,x.id)
 if(j.queue)loadForm42(x,j.m)
 await monitor(reply,j.m,j.h,'Solver',j.c,j.role)
})
function last36(rec){
 let raw,s
 try{raw=rec.position43?JSON.stringify(rec.position43):localStorage.getItem('pyramid.live28.'+rec.id)}catch{return {notice:'History unavailable. Reopen starts at the flop.'}}
 if(raw==null)return {notice:'No study position in this browser session. Reopen starts at the flop.'}
 const invalid={invalid:true,notice:'This study position is unreadable. Open flop to start from the saved board.'}
 if(raw.length>1024)return invalid
 try{s=JSON.parse(raw)}catch{return invalid}
 if(!s||s.id!==rec.id||typeof s.node!=='string'||s.node.length>256||
    !/^r:0(?::(?:c|b[1-9][0-9]{0,8}|[2-9TJQKA][cdhs])){0,32}$/.test(s.node)||
    typeof s.h!=='string'||s.h.length>4||(s.role!==undefined&&!['','IP','OOP'].includes(s.role))||
    !/^(?:|([2-9TJQKA])\1|([2-9TJQKA])(?!\2)[2-9TJQKA][os]|([2-9TJQKA][cdhs])(?!\3)[2-9TJQKA][cdhs])$/.test(s.h))return invalid
 const cards=rec.board.match(/../g).concat(s.node.split(':').slice(2).filter(x=>/^[2-9TJQKA][cdhs]$/.test(x)))
 if(cards.length>5||new Set(cards).size!==cards.length)return invalid
 const street=['Flop','Turn','River'][cards.length-3]
 return {s,notice:'Reopen: '+street+' · '+(s.h||'Whole range')+'. Open flop starts a new review of the same solve.'}
}
function savedControls36(){
 const rec=records.find(v=>v.id===$('saved28').value)
 const saved=results42.includes(rec?.state)?last36(rec):null
 const unavailable=active||!nonce||!rec||archived43(rec)||(rec.legacy&&!saved)
 $('open28').disabled=unavailable||!!saved?.invalid||!['running','awaiting',...restart42,...results42].includes(rec?.state)
 $('open28').textContent=rec?.state==='running'?'Follow solve':rec?.state==='awaiting'?'Review decision':restart42.includes(rec?.state)?'Review restart':'Reopen'
 $('flopStart36').disabled=unavailable||!saved
 $('flopStart36').hidden=!saved?.s&&!saved?.invalid
 if(rec&&archived43(rec)){$('hint36').textContent='Archived · Not for study. '+(rec.message||'');return}
 $('hint36').textContent=(rec?.state==='below'?'Below target · ':'')+
  (rec?.legacy?'Legacy model · read only. '+(saved?.notice||'Start a new solve with the current ranges instead.'):saved?.notice||(!rec?'Review positions and saved solves remain on this PC.':
    rec.state==='running'?'Follow the running solve to see progress or stop it.':
    rec.state==='awaiting'?'Below target · Choose Keep solving, Open anyway or Discard.':
    restart42.includes(rec.state)?labels42[rec.state]+'. Review the settings to start fresh.':
    (rec.state==='failed'?'Failed. ':'Incomplete solve. ')+'No strategy available. '+failure42(rec)))
}

function loadForm42(rec,m){
 if(m.range43){
  install44(m)
  $('board43').value=rec.board;$('hand43').value=''
  $('rate44').value=rec.config.rakeFraction*100;$('cap44').value=rec.config.rakeCap/100
 }
 clear38();$('model28').value=m.key;$('flop28').value=rec.board;$('hole28').value=''
 modelText();drawFills(rec.config?.fills);sync42();invalidate()
 if(rec.legacy){
  $('spot32').textContent='New solves only: '+$('spot32').textContent
  return
 }
 for(const k of ['threads','reserveMB','maxSeconds','algorithm','accuracyPct'])$(k).value=rec.config[k]
 $('reserveMB').value=Math.max(4096,rec.config.reserveMB)
 $('maxSeconds').value=Math.min(5400,rec.config.maxSeconds)
 $('rakePct').value=rec.config.rakeFraction*100;$('capBB').value=rec.config.rakeCap/100;brief()
 $('inputs28').textContent=rec.config.lines.join('\n')
 $('cfgsummary').textContent='Reopened settings: '+window.sizing42.saved(m,rec.config.lines)+'. Sizing controls apply only to a new solve.'
}
const reopen36=start=>busy(async()=>{
 const rec=records.find(v=>v.id===$('saved28').value),m=model42(rec)
 if(archived43(rec))throw Error('Archived · Not for study.')
 if(!rec||!m)throw Error('Select a known model.')
 if(rec.legacy&&(!results42.includes(rec.state)||rec.pot!==m.pot||rec.stack!==m.stack))throw Error('Legacy save unavailable or not complete. It cannot be restarted.')
 if(!['running','awaiting',...results42,...restart42].includes(rec.state))throw Error('This attempt is incomplete. Review the failed attempt or refresh the saved list.')
 check42(rec,rec.config)
 if(start&&!results42.includes(rec.state))throw Error('Only completed saves can be opened at the flop.')
 const saved36=start||!results42.includes(rec.state)?{}:last36(rec)
 if(saved36.invalid)throw Error(saved36.notice)
 loadForm42(rec,m)
 if(!results42.includes(rec.state)){
  const current=check42(await api('status',{id:rec.id}),rec.config,rec.id)
  return monitor(current,m,'','Solver',rec.config)
 }
 const s=saved36.s
 $('hole28').value=s?.h||''
 if(m.range43){$('hand43').value=s?.h||'';$('seat43').value=s?.role==='OOP'?'BB':'BTN'}
 try{
  await show(rec.id,s?.node||'r:0',s?.h||'',m,'Reopened solve',rec.config,seat33(s?.role),rec.state==='below')
 }catch(e){
  if(s)throw Error(e.message+' The previous study position was not changed. Open flop to review the same saved solve from the start.')
  throw e
 }
})
$('open28').onclick=()=>reopen36(false)
$('flopStart36').onclick=()=>reopen36(true)
$('saved28').onchange=buttons;$('review28').onclick=review
$('edit30').onclick=()=>{invalidate();$('flop28').focus()}
for(const [id,rate,cap] of [['testRate',5,2.4],['zeroRate',0,0]])$(id).onclick=()=>{
 $('rakePct').value=rate;$('capBB').value=cap
 if(selected().range43){$('rate44').value=rate;$('cap44').value=cap}
 review()
}
$('customRate').onclick=()=>{$('rakeChoice').hidden=true;$('settings28').open=true;$('rakePct').focus()}
for(const id of ['flop28','hole28'])$(id).onkeydown=e=>{if(e.key==='Enter'&&!active){e.preventDefault();review()}}
$('refresh28').onclick=()=>busy(()=>list())
$('model28').add(new Option('Heads-up · Load starting ranges',''))
for(const m of models.filter(m=>m.ipSeat))$('model28').add(new Option('6-max · '+m.label,m.key))
function install44(m){
 hu44=m
 const key=Object.keys(bundles44).find(n=>samePlan(bundles44[n].model.range43,m.range43))||''
 $('bundle44').value=key
 const note=m.source==='Pyramids Default Ranges'?m.source:notes44.get(JSON.stringify(m.range43))||''
 $('note44').textContent=note;$('noteBox44').hidden=!note
 $('warning44').hidden=m.range43.id!==bundles44.limp_5_15_30.model.range43.id
 $('warning44').textContent=m.range43.id===bundles44.limp_5_15_30.model.range43.id?'Input warning: 20 hands fail a consistency check. Largest weight difference: 0.00005.':''
 sent44.set(m.key,m)
 let o=Array.from($('model28').options).find(x=>x.value===m.key)
 if(!o){o=new Option('',m.key);$('model28').add(o,1)}
 o.textContent='HU · '+m.label+' · '+m.source
 $('model28').value=m.key
 $('source44').textContent='Active: '+m.label+' · '+m.source
 $('stack44').textContent=m.pot/100+' bb flop pot · '+m.stack/100+' bb behind each'
}
function use44(){
 const b=$('board43').value.trim()?board($('board43').value):'',h=hole(b,$('hand43').value)
 if(!hu44?.range43)throw Error('Supply both starting ranges for this line first.')
 const r=numeric('rate44'),cap=numeric('cap44')
 if((r===0)!==(cap===0))throw Error('Set both rate and cap to zero for no rake.')
 $('model28').value=hu44.key;$('flop28').value=b;$('hole28').value=h
 $('rakePct').value=r;$('capBB').value=cap;role38=$('seat43').value==='BTN'?'IP':'OOP'
 drawFills();sync42();modelText();invalidate()
 title45()
 $('answer43').textContent='Starting ranges loaded · '+hu44.source+' · Postflop not solved yet'
 $('lab43').open=true
 if(b)review();else $('flop28').focus()
}
const bundles44={},notes44=new Map()
for(const [name,raw] of Object.entries(window.bundled44||{})){
 const item=HU.readFile(raw)
 bundles44[name]=item
 $('bundle44').add(new Option(item.model.label+(name==='limp_5_15_30'?' · Input warning':''),name))
}
$('bundle44').onchange=()=>{
 const item=bundles44[$('bundle44').value]
 if(item){send44(item.model,item.note);return}
 hu44=null;$('model28').value='';clear38();drawFills();sync42();modelText();invalidate()
 $('source44').textContent='';$('answer43').textContent='Not solved yet'
 $('warning44').hidden=true;$('noteBox44').hidden=true;$('stack44').textContent='100 bb each.'
}
function send44(m,note=''){
 try{
  if(active)throw Error('Wait for the current operation.')
  const checked=HU.modelFromConfig({key:m.key,range43:HU.configField(m)})
  if(checked.range43.stackBB!==100)throw Error('This solver requires 100 bb starting stacks.')
  if(/lucid|h[\W_]*u[\W_]*27|heads?[\W_]*up[\W_]*27/i.test(checked.range43.sourceName))throw Error('Reference or archived starting ranges cannot be used.')
  $('rangeStatus44').textContent=''
  if(note)notes44.set(JSON.stringify(checked.range43),note)
  install44(checked);invalidate();drawFills();sync42();modelText();use44()
 }catch(e){$('rangeStatus44').textContent=e.message}
}
{
 const file=document.createElement('input')
 file.type='file';file.accept='.json,application/json';file.id='file44'
 file.onchange=async()=>{
  try{
   const f=file.files[0];if(!f)return
   invalidate()
   if(f.size>2*1024*1024)throw Error('Range file exceeds 2 MB.')
   const raw=await f.text(),x=JSON.parse(raw)
   if(x.format){const item=HU.readFile(raw);send44(item.model,item.note)}
   else send44(x.range43?HU.modelFromConfig(x):HU.build(x))
  }catch(e){$('rangeStatus44').textContent=e.message}
  finally{file.value=''}
 }
 $('ranges43').append('Import a starting-range JSON file',file)
}
$('rangesPage45').onclick=e=>{
 if(active){e.preventDefault();return}
 invalidate()
 try{
  const draft=Object.fromEntries(['hand43','seat43','board43','rate44','cap44'].map(k=>[k,$(k).value]))
  if(hu44?.range43)draft.previous=HU.fileText(hu44,undefined,$('note44').textContent)
  sessionStorage.setItem('pyramid.entry45',JSON.stringify(draft))
 }catch{e.preventDefault();$('rangeStatus44').textContent='This tab cannot preserve the current entry. Load a range file here instead.'}
}
function restoreEditor45(){
 if(!['#send45','#back45'].includes(location.hash))return
 try{
  const raw=sessionStorage.getItem('pyramid.entry45')
  sessionStorage.removeItem('pyramid.entry45')
  const draft=raw?JSON.parse(raw):{}
  for(const k of ['hand43','seat43','board43','rate44','cap44'])if(typeof draft[k]==='string')$(k).value=draft[k]
  if(location.hash==='#send45'){
   const m=HU.handoff.read(),info=JSON.parse(sessionStorage.getItem('pyramid.note45')||'{}')
   sessionStorage.removeItem('pyramid.note45')
   if(!m)throw Error('No range was received. Return to Ranges and send again.')
   send44(m,info.id===m.range43.id?info.note:'')
  }else if(draft.previous){
   const item=HU.readFile(draft.previous);send44(item.model,item.note)
  }
 }catch(e){$('rangeStatus44').textContent=e.message}
 try{history.replaceState(null,'',location.pathname)}catch{}
}
window.addEventListener('pageshow',e=>{if(e.persisted&&!active)invalidate()})
function title45(){
 $('title43').textContent=[$('seat43').value,$('hand43').value.trim()||'Full range',$('board43').value.trim()||'Preflop'].join(' · ')
}
function check43(){
 try{
  const b=$('board43').value.trim()?board($('board43').value):''
  const h=hole(b,$('hand43').value)
  $('title43').textContent=[$('seat43').value,h||'Full range',b||'Preflop'].join(' · ')
  $('answer43').textContent='Not solved yet'
  if(hu44?.range43)use44()
 }catch(e){$('title43').textContent='Check your cards';$('answer43').textContent=e.message}
}
$('check43').onclick=check43
for(const id of ['hand43','seat43','board43']){
 $(id).oninput=()=>{
  $('title43').textContent='Hand entry';$('answer43').textContent='Not solved yet'
  if(!selected().range43)return
  $('flop28').value=$('board43').value;$('hole28').value=$('hand43').value
  role38=$('seat43').value==='BTN'?'IP':'OOP'
  sync42();invalidate()
 }
 $(id).onkeydown=e=>{if(e.key==='Enter')check43()}
}
window.sizing42.onchange=invalidate
for(const id of [...fields,'model28','flop28','hole28'])$(id).oninput=()=>{
 if(id==='model28'){
  clear38();drawFills()
  if(selected().range43){
   install44(selected())
   $('flop28').value=$('board43').value;$('hole28').value=$('hand43').value
   role38=$('seat43').value==='BTN'?'IP':'OOP'
  }
  $('rakePct').value=selected().ipSeat?'':$('rate44').value
  $('capBB').value=selected().ipSeat?'':$('cap44').value
 }
 if(!selected().ipSeat&&id==='rakePct')$('rate44').value=$(id).value
 if(!selected().ipSeat&&id==='capBB')$('cap44').value=$(id).value
 if(selected().range43){
  if(id==='flop28')$('board43').value=$('flop28').value
  if(id==='hole28')$('hand43').value=$('hole28').value
  title45();$('answer43').textContent='Not solved yet'
 }
 if(id==='model28'||id==='flop28')sync42()
 if(id==='maxMemoryMB'){memoryEdited42=true;memoryHint42()}
 modelText();invalidate()
}
for(const [id,v] of Object.entries({rakePct:5,capBB:2.4,threads:16,maxMemoryMB:'',reserveMB:4096,maxSeconds:5400,accuracyPct:0.1}))$(id).value=v
for(const [top,field] of [['rate44','rakePct'],['cap44','capBB']])$(top).oninput=()=>{
 if(!selected().ipSeat){$(field).value=$(top).value;invalidate()}
}
for(const id of ['flop28','hole28'])$(id).setAttribute('aria-describedby','guide32 status28')
if(!online){$('review28').textContent='Check inputs';$('run28').textContent='Solver offline'}
memoryNotice42=online?'Checking free memory…':'Offline preview does not require a memory limit.'
memoryHint42();drawFills();sync42();modelText();invalidate()
window.attachTransfer42?.({api,list,isBusy:()=>active,setBusy:v=>{active=v;buttons()},getRecords:()=>records})
const attachQueue45=()=>window.attachQueue30({api,config,online:()=>!!nonce,list,isBusy:()=>active,setBusy:v=>{active=v;buttons()},status,onQueueActive,onQueueDecision,estimatePlan42,memoryText42})
if(online){
 $('offline28').hidden=true
 busy(async()=>{
  const r=await fetch('/session'),t=await r.text()
  if(!r.ok||!/^[0-9A-F]{64}$/.test(t))throw Error('Bridge session unavailable.')
  nonce=t;$('connection28').textContent='Local bridge connected'
  await resources42()
  await list()
 }).then(attachQueue45).then(restoreEditor45)
}else{$('connection28').textContent='Offline · Solver disconnected';attachQueue45();restoreEditor45()}
})()
