// Pyramids V43 · starting ranges for the five heads-up flop starts.
// Standalone: no dependencies, no network. Browser: window.Ranges43. Node: module.exports.
// Units: chips, 100 per bb. IP = BTN, OOP = BB. Weights 0..1 in HAND_ORDER, the same
// 1326 order as input28.js handOrder, Bridge23.ps1 $hands and Live28.ps1 $canonical.
// Nothing here invents a weight: unknown or impossible input is refused.
;(function(root,factory){
 const api=factory()
 if(typeof module==='object'&&module.exports)module.exports=api
 if(root)root.Ranges43=api
})(typeof window!=='undefined'?window:null,function(){
'use strict'
const RANKS='23456789TJQKA',SUITS='cdhs',HIGH='AKQJT98765432'
const DECK=[];for(const r of RANKS)for(const s of SUITS)DECK.push(r+s)
const HAND_ORDER=[],CARDS=[]
for(let a=1;a<52;a++)for(let b=0;b<a;b++){HAND_ORDER.push(DECK[a]+DECK[b]);CARDS.push([a,b])}
const INDEX=new Map(HAND_ORDER.map((h,i)=>[h,i]))
const classOf=i=>{
 const [a,b]=CARDS[i],ra=a>>2,rb=b>>2
 return ra===rb?RANKS[ra]+RANKS[rb]:RANKS[ra]+RANKS[rb]+((a&3)===(b&3)?'s':'o')
}
const CLASS_COMBOS=new Map()
HAND_ORDER.forEach((h,i)=>{const c=classOf(i);if(!CLASS_COMBOS.has(c))CLASS_COMBOS.set(c,[]);CLASS_COMBOS.get(c).push(i)})
// 13x13 grid, A high top-left: pairs on the diagonal, suited above, offsuit below.
const GRID=[];for(let i=0;i<13;i++){const row=[];for(let j=0;j<13;j++)row.push(i===j?HIGH[i]+HIGH[i]:i<j?HIGH[i]+HIGH[j]+'s':HIGH[j]+HIGH[i]+'o');GRID.push(row)}
const fail=m=>{throw new Error(m)}

// ---- sha256 (synchronous; used for range ids and the HU27 blocklist) ----
const K256=(()=>{const k=[];let n=2;while(k.length<64){let p=true;for(let d=2;d*d<=n;d++)if(n%d===0){p=false;break}if(p)k.push(Math.floor((Math.cbrt(n)%1)*4294967296)>>>0);n++}return k})()
function utf8(s){
 if(typeof TextEncoder!=='undefined')return new TextEncoder().encode(s)
 const e=unescape(encodeURIComponent(s)),o=new Uint8Array(e.length);for(let i=0;i<e.length;i++)o[i]=e.charCodeAt(i);return o
}
function sha256(text){
 const d=utf8(String(text)),n=d.length,total=((n+9+63)>>6)<<6,m=new Uint8Array(total)
 m.set(d);m[n]=128
 const bits=n*8,v=new DataView(m.buffer);v.setUint32(total-8,Math.floor(bits/4294967296));v.setUint32(total-4,bits>>>0)
 const h=new Uint32Array([0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]),w=new Uint32Array(64)
 const rot=(x,r)=>(x>>>r)|(x<<(32-r))
 for(let o=0;o<total;o+=64){
  for(let i=0;i<16;i++)w[i]=v.getUint32(o+4*i)
  for(let i=16;i<64;i++){const a=w[i-15],b=w[i-2];w[i]=(w[i-16]+(rot(a,7)^rot(a,18)^(a>>>3))+w[i-7]+(rot(b,17)^rot(b,19)^(b>>>10)))>>>0}
  let [a,b,c,dd,e,f,g,hh]=h
  for(let i=0;i<64;i++){
   const t1=(hh+(rot(e,6)^rot(e,11)^rot(e,25))+((e&f)^(~e&g))+K256[i]+w[i])>>>0
   const t2=((rot(a,2)^rot(a,13)^rot(a,22))+((a&b)^(a&c)^(b&c)))>>>0
   hh=g;g=f;f=e;e=(dd+t1)>>>0;dd=c;c=b;b=a;a=(t1+t2)>>>0
  }
  h[0]+=a;h[1]+=b;h[2]+=c;h[3]+=dd;h[4]+=e;h[5]+=f;h[6]+=g;h[7]+=hh
 }
 return Array.from(h,x=>x.toString(16).padStart(8,'0')).join('')
}
// sha256(JSON.stringify(weights)) of the ten HU27 tables shipped as input28.js keys
// srp, 3bp, 4bp, limp_check, limp_iso350 (ip then oop). Known bad: never accepted.
const HU27=new Set(/*HU27_FINGERPRINTS*/["dd9a9f52b8f9d20700b1a8cd835c9949059ddcb94a991b6bbdc07ec05e0d9320",
 "644824842d42b2b8e65070f55d1cb1d77f349e4ec56f10c3110bb2cb73429c91",
 "cc8e61b6186f5f68e12aff0dd1c5804aa75649487fa8eec6f3e21a1ba1e8b644",
 "26e3a11f3e279b94db1969cc32a9fe0597ceadd676a908cf2e588c664c2271d6",
 "191ca919e96bf6547d2edb409d2182a92fb790539bd4a6c3540ab35124fc87b4",
 "031b4f53c4f504958cb8fb07e0d19d01ba77e23eaef29efaac9f7504d38b725b",
 "c0d500d5e20a7f8b2ca2c0c448a7c4c350e3e367f668ac6fa8b66a1b728baf84",
 "4f6365d05389e44a8bca6f3f1b1223d8ea1d1e523c347cf351ac4420009bebb9",
 "f72006044d53d00e2eb6310ba1cba45c7012a2cb006966f5433bf124388ee281",
 "3585d4267fb5a8ae5c7a68001ce77c6ab90a3f71701a99e0847c40b1d2201650"])

// ---- funding: pot and stacks from the preflop line ----
const STARTS={
 srp:{label:'BTN raise, BB call',sizes:[2.5],names:['BTN raise to']},
 '3bp':{label:'BTN raise, BB 3-bet, BTN call',sizes:[2.5,10],names:['BTN raise to','BB 3-bet to']},
 '4bp':{label:'BTN raise, BB 3-bet, BTN 4-bet, BB call',sizes:[2.5,10,22],names:['BTN raise to','BB 3-bet to','BTN 4-bet to']},
 limp_check:{label:'BTN limp, BB check',sizes:[],names:[]},
 limp_iso350:{label:'BTN limp, BB raise, BTN call',sizes:[3.5],names:['BB raise to']},
 // Extra limp-raise lines. Not part of the five starts: the solver page must allow these keys.
 limp_3bp:{label:'BTN limp, BB raise, BTN re-raise, BB call',sizes:[5,15],names:['BB raise to','BTN re-raise to'],extra:true},
 limp_4bp:{label:'BTN limp, BB raise, BTN re-raise, BB 4-bet, BTN call',sizes:[5,15,30],names:['BB raise to','BTN re-raise to','BB 4-bet to'],extra:true}
}
const START_KEYS=Object.keys(STARTS).filter(k=>!STARTS[k].extra)
const EXTRA_KEYS=Object.keys(STARTS).filter(k=>STARTS[k].extra)
const KEY_PREFIX='r43_'
function chips(bb,what){
 if(typeof bb!=='number'||!Number.isFinite(bb)||bb<=0)fail(what+' must be a positive number of big blinds.')
 const c=Math.round(bb*100)
 if(Math.abs(bb*100-c)>1e-7)fail(what+' must be a whole number of chips (steps of 0.01 bb).')
 return c
}
const bbText=c=>String(c/100)
function funding(start,sizes,stackBB=100){
 if(!Object.prototype.hasOwnProperty.call(STARTS,start))fail('Unknown start. Choose one of the five heads-up starts.')
 const def=STARTS[start]
 if(sizes===undefined||sizes===null)sizes=def.sizes
 if(!Array.isArray(sizes)||sizes.length!==def.sizes.length)fail(def.label+' needs '+def.sizes.length+' size'+(def.sizes.length===1?'':'s')+', got '+(Array.isArray(sizes)?sizes.length:'none')+'.')
 const total=chips(stackBB,'Starting stack')
 if(total!==10000)fail('This build is 100 bb only. Starting stack must be 100 bb.')
 const a=sizes.map((s,i)=>chips(s,def.names[i]))
 let commit,label
 const raise=(to,prev,incr,what)=>{if(to<prev+incr)fail(what+' '+bbText(to)+' bb is below the minimum raise ('+bbText(prev+incr)+' bb).')}
 if(start==='limp_check'){commit=100;label='BTN limp, BB check'}
 else if(start==='limp_iso350'||start==='limp_3bp'||start==='limp_4bp'){
  raise(a[0],100,100,'BB raise to');commit=a[0];label='BTN limp, BB '+bbText(a[0])+', BTN call'
  if(a.length>1){raise(a[1],a[0],a[0]-100,'BTN re-raise to');commit=a[1];label='BTN limp, BB '+bbText(a[0])+', BTN '+bbText(a[1])+', BB call'}
  if(a.length>2){raise(a[2],a[1],a[1]-a[0],'BB 4-bet to');commit=a[2];label='BTN limp, BB '+bbText(a[0])+', BTN '+bbText(a[1])+', BB '+bbText(a[2])+', BTN call'}
 }
 else{
  raise(a[0],100,100,'BTN raise to');commit=a[0];label='BTN '+bbText(a[0])+', BB call'
  if(a.length>1){raise(a[1],a[0],a[0]-100,'BB 3-bet to');commit=a[1];label='BTN '+bbText(a[0])+', BB '+bbText(a[1])+', BTN call'}
  if(a.length>2){raise(a[2],a[1],a[1]-a[0],'BTN 4-bet to');commit=a[2];label='BTN '+bbText(a[0])+', BB '+bbText(a[1])+', BTN '+bbText(a[2])+', BB call'}
 }
 if(commit>9999)fail('The last preflop amount ('+bbText(commit)+' bb) leaves no chips behind. The most a line can reach is 99.99 bb.')
 const pot=2*commit,stack=total-commit
 if(pot+2*stack!==2*total)fail('Pot and stacks do not add up.')
 return {start,key:KEY_PREFIX+start,sizes:a.map(c=>c/100),stackBB:total/100,commit,pot,stack,label}
}

// ---- cards and boards ----
function cardList(text,what){
 const t=String(text||'').replace(/[\s,]/g,'').replace(/10/g,'T')
 if(!t)return []
 if(t.length%2||!/^(?:[2-9TJQKAtjqka][cdhsCDHS])+$/.test(t))fail('Enter '+what+' as cards with suits, like Ks 8d 3c.')
 const cards=t.match(/../g).map(c=>c[0].toUpperCase()+c[1].toLowerCase())
 const twice=cards.find((c,i)=>cards.indexOf(c)!==i)
 if(twice)fail(twice+' appears twice.')
 return cards
}
function boardCards(board){
 const cards=cardList(board,'the board')
 if(cards.length&&(cards.length<3||cards.length>5))fail('A board has 3, 4 or 5 cards.')
 return cards.map(c=>DECK.indexOf(c))
}
const NUM=/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/
function weight(text,percent,where){
 if(!NUM.test(text))fail('"'+text+'" is not a number'+where+'.')
 let v=Number(text)
 if(!Number.isFinite(v))fail('"'+text+'" is not a usable number'+where+'.')
 if(v<0)fail('Negative weight '+text+where+'.')
 if(percent){if(v>100)fail('Weight '+text+'% is above 100%'+where+'.');v=v/100}
 else if(v>1)fail('Weight '+text+' is above 1'+where+'. Weights go from 0 to 1. Tick "weights are percentages" if these are percentages.')
 return v
}
function comboIndex(hand){
 const m=/^([2-9TJQKA])([cdhs])([2-9TJQKA])([cdhs])$/.exec(hand)
 if(!m)return -1
 const a=DECK.indexOf(m[1]+m[2]),b=DECK.indexOf(m[3]+m[4])
 if(a===b)fail(hand+' uses the same card twice.')
 return INDEX.get(a>b?DECK[a]+DECK[b]:DECK[b]+DECK[a])
}
function className(text){
 // Returns a canonical class name ('AA','AKs','AKo') or '' if text is not a class.
 let m=/^([2-9TJQKA])([2-9TJQKA])([so]?)$/.exec(text)
 if(!m)return ''
 let [,x,y,s]=m
 if(x===y)return s?'':x+y
 if(HIGH.indexOf(x)>HIGH.indexOf(y))[x,y]=[y,x]
 return x+y+s
}
function normalHand(raw){
 let t=raw.replace(/10/g,'T')
 if(t.length===4)return t[0].toUpperCase()+t[1].toLowerCase()+t[2].toUpperCase()+t[3].toLowerCase()
 if(t.length===3)return t.slice(0,2).toUpperCase()+t[2].toLowerCase()
 return t.toUpperCase()
}
function handCombos(raw){
 const h=normalHand(raw)
 const i=comboIndex(h)
 if(i>=0)return {name:h,list:[i],kind:'combo'}
 const c=className(h)
 if(!c)return null
 if(c.length===2&&c[0]!==c[1])return {name:c,list:[...CLASS_COMBOS.get(c+'s'),...CLASS_COMBOS.get(c+'o')],kind:'class'}
 return {name:c,list:CLASS_COMBOS.get(c),kind:'class'}
}

// ---- parsing ----
// Returns {weights|null, format, errors[], warnings[], listed, unlisted}. Never throws.
function parse(text,options={}){
 const percent=!!options.percent,strict=!!options.strict
 const out={weights:null,format:'',errors:[],warnings:[],listed:0,unlisted:0}
 let t=String(text===undefined||text===null?'':text).replace(/^\uFEFF/,'').trim()
 if(!t){out.errors.push('Nothing to read. Paste a range first.');return out}
 if(t.length>200000){out.errors.push('Too much text for one range.');return out}
 const bracket=/^\[[^\[\]]*\]$/.test(t)
 if(bracket)t=t.slice(1,-1).trim()
 t=t.replace(/"/g,'').replace(/\s*:\s*/g,':')
 const tokens=t.split(/[\s,;]+/).filter(Boolean)
 if(!tokens.length){out.errors.push('Nothing to read. Paste a range first.');return out}
 const numeric=tokens.every(x=>NUM.test(x))
 const pairsOnly=tokens.every(x=>/^([2-9])\1$/.test(x))
 if(numeric&&!(pairsOnly&&tokens.length!==1326)){
  out.format='1326'
  if(tokens.length!==1326){
   out.errors.push('Found '+tokens.length+' numbers. A list of weights needs exactly 1326, in solver order (2d2c first, AsAh last). Nothing was filled in.'+(tokens.length===169?' A 169-number table has no agreed order; paste it as hand:weight text instead.':''))
   return out
  }
  const w=[]
  for(let i=0;i<1326;i++){
   try{w.push(weight(tokens[i],percent,' at position '+(i+1)+' ('+HAND_ORDER[i]+')'))}
   catch(e){out.errors.push(e.message);if(out.errors.length>=8){out.errors.push('More problems not shown.');break}}
  }
  if(!out.errors.length){out.weights=w;out.listed=1326}
  return out
 }
 if(bracket&&/\[|\]/.test(t)){out.errors.push('Bracket formats are not supported. Use hand:weight text.');return out}
 out.format='hands'
 const w=new Array(1326).fill(null),seen=new Map()
 let bare=0,combos=false,duplicate=0
 const bad=m=>{if(out.errors.length<8)out.errors.push(m);else if(out.errors.length===8)out.errors.push('More problems not shown.')}
 for(const token of tokens){
  const parts=token.split(':')
  if(parts.length>2){bad('"'+token+'" has more than one colon.');continue}
  const [raw,wt]=parts
  if(/[+\-]/.test(raw)){bad('"'+token+'": shorthand such as TT+ or JTs-87s is not supported. List each hand.');continue}
  if(/[\[\]\(\)\/%]/.test(token)){bad('"'+token+'" is not hand:weight text.');continue}
  let hand
  try{hand=handCombos(raw)}catch(e){bad(e.message);continue}
  if(!hand){bad('"'+raw+'" is not a hand. Use AA, AKs, AKo, AK or exact cards like AhKh.');continue}
  let v
  if(parts.length===2){
   if(wt===''){bad(hand.name+' has a colon but no weight. Nothing was assumed.');continue}
   try{v=weight(wt,percent,' for '+hand.name)}catch(e){bad(e.message);continue}
  }else{
   if(strict){bad(hand.name+' has no weight. Strict reading needs a weight for every hand.');continue}
   v=1;bare++
  }
  if(hand.kind==='combo')combos=true
  for(const i of hand.list){
   if(w[i]!==null){
    if(w[i]!==v){bad(HAND_ORDER[i]+' is given twice with different weights ('+w[i]+' by '+seen.get(i)+', '+v+' by '+hand.name+').');continue}
    duplicate++
   }
   w[i]=v;seen.set(i,hand.name)
  }
 }
 if(out.errors.length)return out
 out.listed=w.filter(x=>x!==null).length
 out.unlisted=1326-out.listed
 if(out.unlisted){
  const classes=[...CLASS_COMBOS].filter(([,list])=>list.every(i=>w[i]===null)).length
  const note=out.unlisted+' of 1326 combos ('+classes+' whole hands of 169) are not listed.'
  if(strict){out.errors.push(note+' Strict reading needs every hand listed.');return out}
  out.warnings.push(note+' In hand:weight text an unlisted hand is not in the range, so they are 0.')
  for(let i=0;i<1326;i++)if(w[i]===null)w[i]=0
 }
 if(bare)out.warnings.push(bare+' hand'+(bare===1?' has':'s have')+' no weight and '+(bare===1?'was':'were')+' read as 1 (always in range), as this text format defines.')
 if(duplicate)out.warnings.push(duplicate+' combos were listed twice with the same weight.')
 if(combos)out.format='combos'
 out.weights=w
 return out
}

// ---- validation ----
function fingerprint(weights){return sha256(JSON.stringify(weights))}
function validateSide(weights,who='Range'){
 const r={ok:false,errors:[],warnings:[],combos:0,positive:0,tiny:0}
 if(!Array.isArray(weights)){r.errors.push(who+' is missing. Paste or load it first.');return r}
 if(weights.length!==1326){r.errors.push(who+' has '+weights.length+' weights, not 1326.');return r}
 for(let i=0;i<1326;i++){
  const v=weights[i]
  if(typeof v!=='number'||!Number.isFinite(v)){r.errors.push(who+': '+HAND_ORDER[i]+' has no usable weight.');break}
  if(v<0||v>1){r.errors.push(who+': '+HAND_ORDER[i]+' has weight '+v+', outside 0 to 1.');break}
  if(v>0){r.positive++;r.combos+=v;if(v<0.0001)r.tiny++}
 }
 if(r.errors.length)return r
 if(!r.positive)r.errors.push(who+' is empty: no hand has a weight above 0.')
 else if(HU27.has(fingerprint(weights)))r.errors.push(who+' is an HU27 table. HU27 is known bad and is not available for study.')
 if(r.tiny)r.warnings.push(who+': '+r.tiny+' combos have a weight below 0.0001. They are sent as given; not tested with Pio.')
 r.ok=!r.errors.length
 return r
}
function live(weights,board){
 const dead=new Set(typeof board==='string'||board===undefined||board===null?boardCards(board):board)
 return weights.map((v,i)=>dead.has(CARDS[i][0])||dead.has(CARDS[i][1])?0:v)
}
function sum(weights){let s=0;for(const v of weights)s+=v;return s}
function compatible(ip,oop,board){
 const dead=new Set(boardCards(board)),pick=w=>{const o=[];for(let i=0;i<1326;i++)if(w[i]>0&&!dead.has(CARDS[i][0])&&!dead.has(CARDS[i][1]))o.push(CARDS[i]);return o}
 const a=pick(ip),b=pick(oop)
 for(const [p,q] of a)for(const [x,y] of b)if(p!==x&&p!==y&&q!==x&&q!==y)return true
 return false
}
const ORIGINS={imported:'Imported',own:'Own ranges'},ASCII=/^[\x20-\x7E]*$/
function neutral45(s){return typeof s==='string'?s.replace(/gto\s*w(?:izard)?(?: copy)?/ig,'Starting ranges'):s}
const DEFAULT45='Pyramids Default Ranges',CUSTOM45='Custom ranges'
const trusted45=new Map([["3a131ddeec52570605e64282bbefa9b0096e144d33e8ce0478e53a170d3a211f","[\"3bp\",[2.5,11.5],100]"],["d94703720e7776792f51342f364f45937c2411a8ecbe67f53f8824d26cbef7fe","[\"4bp\",[2.5,11.5,26],100]"],["a74f12f146b04f5918089fc20f7f9f3dda604cd1f5b940ae20dd4d1122fa993c","[\"limp_iso350\",[5],100]"],["3dc9071da7918214361b1e157fbd98e73df56ff8353d87d93a2e87342ad5718a","[\"limp_3bp\",[5,15],100]"],["70505aa8630748661ffcfbdfb83fbc89d63d6666a874bdaeca60f6bc749b84ae","[\"limp_4bp\",[5,15,30],100]"],["ca6fe35e5654b0a6d5e5787d9c43a012621a489056033b990c4a58639722b986","[\"limp_check\",[],100]"],["88d817658ed97cee5173cc3d97aa2226b52eb69de85358cd0e85090e4a89950e","[\"srp\",[2.5],100]"]])
function isDefault45(e){
 try{
  const f=funding(e.start,e.sizes,e.stackBB??100)
  return trusted45.get(modelId(f.key,f.pot,f.stack,e.ip,e.oop))===JSON.stringify([e.start,e.sizes,e.stackBB??100])
 }catch{return false}
}
function sourceText(entry){
 const errors=[],name=typeof entry.sourceName==='string'?neutral45(entry.sourceName.trim()):''
 if(!Object.prototype.hasOwnProperty.call(ORIGINS,entry.origin))errors.push('Say where these ranges come from: imported from another source, or your own.')
 if(!name)errors.push('Name the source of these ranges.')
 else if(name.length>120)errors.push('Source name is longer than 120 characters.')
 else if(!ASCII.test(name))errors.push('Source name must use plain keyboard characters only (letters, digits, spaces, punctuation).')
 else if(/h[\W_]*u[\W_]*27|heads?[\W_]*up[\W_]*27/i.test(name))errors.push('HU27 is known bad and cannot be named as a source.')
 else if(/lucid/i.test(name))errors.push('Reference charts cannot be used as a source.')
 else if(/pyramid/i.test(name)&&!(name===DEFAULT45&&entry.origin==='imported'&&isDefault45(entry)))errors.push('An imported source cannot be named as Pyramids. Name the source it came from.')
 if(errors.length)return {errors,source:''}
 const edited=entry.edited===true?' · edited here':''
 return isDefault45(entry)?{errors,name:DEFAULT45,source:DEFAULT45}:{errors,name,source:CUSTOM45+edited}
}
function validate(entry,board){
 const r={ok:false,errors:[],warnings:[],funding:null,ip:null,oop:null}
 if(!entry||typeof entry!=='object'){r.errors.push('No ranges to check.');return r}
 try{r.funding=funding(entry.start,entry.sizes,entry.stackBB===undefined?100:entry.stackBB)}catch(e){r.errors.push(e.message)}
 r.ip=validateSide(entry.ip,'BTN range');r.oop=validateSide(entry.oop,'BB range')
 r.errors.push(...r.ip.errors,...r.oop.errors);r.warnings.push(...r.ip.warnings,...r.oop.warnings)
 r.errors.push(...sourceText(entry).errors)
 if(entry.name!==undefined&&(typeof entry.name!=='string'||entry.name.trim().length>120||!ASCII.test(entry.name)))r.errors.push('Name must use plain keyboard characters, at most 120.')
 if(entry.edited!==undefined&&typeof entry.edited!=='boolean')r.errors.push('Edited flag must be true or false.')
 if(r.ip.ok&&r.oop.ok){
  let cards=[]
  try{cards=boardCards(board)}catch(e){r.errors.push(e.message)}
  if(!compatible(entry.ip,entry.oop,''))r.errors.push('No BTN hand can be dealt together with any BB hand. These two ranges cannot meet.')
  else if(cards.length&&!compatible(entry.ip,entry.oop,board))r.errors.push('On this board no BTN hand can be dealt together with any BB hand.')
 }
 r.ok=!r.errors.length
 return r
}

// ---- grid and editing ----
function toGrid(weights){
 return GRID.map(row=>row.map(hand=>{
  const list=CLASS_COMBOS.get(hand)
  let min=Infinity,max=-Infinity,total=0,unknown=false
  for(const i of list){const v=weights?weights[i]:null;if(typeof v!=='number'||!Number.isFinite(v)){unknown=true;continue}if(v<min)min=v;if(v>max)max=v;total+=v}
  if(unknown)return {hand,n:list.length,avg:null,min:null,max:null,mixed:false}
  return {hand,n:list.length,avg:total/list.length,min,max,mixed:min!==max}
 }))
}
function checkedWeight(v){
 if(typeof v!=='number'||!Number.isFinite(v)||v<0||v>1)fail('Enter a weight from 0 to 1.')
 return v
}
function setClass(weights,hand,v){
 const c=className(normalHand(String(hand)))
 if(!c||!CLASS_COMBOS.has(c))fail('"'+hand+'" is not one of the 169 hands.')
 if(!Array.isArray(weights)||weights.length!==1326)fail('Load a range before editing.')
 checkedWeight(v)
 const out=weights.slice();for(const i of CLASS_COMBOS.get(c))out[i]=v
 return out
}
function setCombo(weights,hand,v){
 const i=comboIndex(normalHand(String(hand)))
 if(i<0)fail('"'+hand+'" is not two exact cards.')
 if(!Array.isArray(weights)||weights.length!==1326)fail('Load a range before editing.')
 checkedWeight(v)
 const out=weights.slice();out[i]=v
 return out
}

// ---- model for the solver ----
function modelId(key,pot,stack,ip,oop){return sha256(JSON.stringify([key,pot,stack,ip,oop]))}
function build(entry,board){
 const check=validate(entry,board)
 if(!check.ok)fail(check.errors.join(' '))
 const f=check.funding,s=sourceText(entry)
 const ip=entry.ip.slice(),oop=entry.oop.slice()
 const meta={v:1,id:modelId(f.key,f.pot,f.stack,ip,oop),start:f.start,sizes:f.sizes.slice(),stackBB:f.stackBB,origin:entry.origin,sourceName:s.name,name:typeof entry.name==='string'?entry.name.trim():''}
 meta.name=neutral45(meta.name)
 if(s.source===DEFAULT45){meta.origin='imported';meta.name=DEFAULT45}
 if(entry.edited===true&&s.source!==DEFAULT45)meta.edited=true
 return {key:f.key,label:f.label,source:s.source,pot:f.pot,stack:f.stack,ip,oop,handOrder:HAND_ORDER.slice(),range43:meta}
}
function entryOf(model){
 const m=model&&model.range43
 if(!m||typeof m!=='object')fail('Not a ranges43 model.')
 const e={start:m.start,sizes:m.sizes,stackBB:m.stackBB,ip:model.ip,oop:model.oop,origin:m.origin,sourceName:m.sourceName,name:m.name}
 if(m.edited!==undefined)e.edited=m.edited
 return e
}
function same(a,b){return JSON.stringify(a)===JSON.stringify(b)}
// Rebuild and compare, so a model that was changed after build() is refused.
function verified(model){
 const fresh=build(entryOf(model))
 if(model.key!==fresh.key||model.pot!==fresh.pot||model.stack!==fresh.stack||model.range43.v!==1||model.range43.id!==fresh.range43.id||
    !Array.isArray(model.handOrder)||!same(model.handOrder,HAND_ORDER))fail('Ranges, pot or stacks do not match their saved identity. Nothing was sent.')
 return fresh
}
function configField(model){
 const m=verified(model),r=m.range43
 const o={v:1,id:r.id,start:r.start,sizes:r.sizes,stackBB:r.stackBB,pot:m.pot,stack:m.stack,origin:r.origin,sourceName:r.sourceName,name:r.name}
 if(r.edited)o.edited=true
 o.ip=m.ip;o.oop=m.oop
 return o
}
const FIELD_KEYS=['v','id','start','sizes','stackBB','pot','stack','origin','sourceName','name','edited','ip','oop']
function modelFromField(key,r){
 if(!r||typeof r!=='object'||Array.isArray(r))fail('Saved ranges are missing.')
 for(const k of Object.keys(r))if(!FIELD_KEYS.includes(k))fail('Saved ranges have an unknown field: '+k+'.')
 if(r.v!==1)fail('Saved ranges use an unknown version.')
 const e={start:r.start,sizes:r.sizes,stackBB:r.stackBB,ip:r.ip,oop:r.oop,origin:r.origin,sourceName:r.sourceName,name:r.name}
 if(r.edited!==undefined)e.edited=r.edited
 const m=build(e)
 if(key!==undefined&&key!==m.key)fail('Saved ranges belong to a different start.')
 if(r.pot!==m.pot||r.stack!==m.stack)fail('Saved pot or stacks do not match the preflop sizes.')
 if(r.id!==m.range43.id)fail('Saved ranges do not match their identity.')
 return m
}
function modelFromConfig(config){
 if(!config||typeof config!=='object')fail('No saved settings.')
 if(typeof config.key!=='string'||!config.key.startsWith(KEY_PREFIX))fail('Not a ranges43 solve.')
 return modelFromField(config.key,config.range43)
}
// The text shown by V42/V43 "Inspect ranges": hand:weight in solver order.
function dump(weights){return weights.map((v,i)=>HAND_ORDER[i]+':'+v).join(' ')}

// ---- local library ----
const FORMAT='PyramidRanges43/1',STORE_KEY='pyramid.ranges43.v1'
// The note stays with the file and the local library. It is not part of the solver config.
function checkedNote(note){
 if(note===undefined||note===null||note==='')return ''
 if(typeof note!=='string'||note.length>4000||!/^[\x20-\x7E\n]*$/.test(note))fail('The note must be plain keyboard text, at most 4000 characters.')
 return neutral45(note)
}
function fileRecord(model,savedAt,note){
 const rec={format:FORMAT,savedAt,key:model.key},n=model.source===DEFAULT45?DEFAULT45:checkedNote(note)
 if(n)rec.note=n
 rec.range43=configField(model)
 return rec
}
function openRecord(rec){
 if(!rec||typeof rec!=='object'||rec.format!==FORMAT)fail('This is not a Pyramids ranges file.')
 const model=modelFromField(rec.key,rec.range43)
 return {model,note:model.source===DEFAULT45?DEFAULT45:checkedNote(rec.note),savedAt:typeof rec.savedAt==='string'?rec.savedAt:''}
}
function createStore(storage){
 const area=()=>{const s=storage||(typeof localStorage!=='undefined'?localStorage:null);if(!s)fail('This browser has no local storage. Use Download instead.');return s}
 const read=()=>{
  const raw=area().getItem(STORE_KEY)
  if(raw===null||raw===undefined)return {}
  let x;try{x=JSON.parse(raw)}catch{fail('Saved ranges in this browser are unreadable. Nothing was changed.')}
  if(!x||x.format!==FORMAT||typeof x.items!=='object'||!x.items)fail('Saved ranges in this browser are unreadable. Nothing was changed.')
  return x.items
 }
 const write=items=>{try{area().setItem(STORE_KEY,JSON.stringify({format:FORMAT,items}))}catch(e){fail('Could not save in this browser ('+(e&&e.name||'error')+'). Use Download instead.')}}
 const record=(model,savedAt,note)=>fileRecord(model,savedAt,note)
 const open=rec=>openRecord(rec).model
 return {
  save(entry,now,note){
   const model=build(entry),items=read(),rec=record(model,now||new Date().toISOString(),note)
   items[model.range43.id]=rec;write(items)
   return {id:model.range43.id,model,savedAt:rec.savedAt}
  },
  list(){
   return Object.entries(read()).map(([id,rec])=>{
    const r=rec&&rec.range43||{}
    return {id,key:rec&&rec.key,note:rec&&typeof rec.note==='string'?neutral45(rec.note):'',start:r.start,sizes:r.sizes,pot:r.pot,stack:r.stack,origin:r.origin,sourceName:neutral45(r.sourceName),name:neutral45(r.name),edited:r.edited===true,savedAt:rec&&rec.savedAt}
   }).sort((a,b)=>String(b.savedAt).localeCompare(String(a.savedAt)))
  },
  get(id){const rec=read()[id];if(!rec)fail('That saved range is no longer here.');const m=open(rec);if(m.range43.id!==id)fail('Saved range does not match its identity.');return m},
  note(id){const rec=read()[id];if(!rec)fail('That saved range is no longer here.');return openRecord(rec).note},
  remove(id){const items=read();if(!Object.prototype.hasOwnProperty.call(items,id))return false;delete items[id];write(items);return true},
  exportText(id){const rec=read()[id];if(!rec)fail('That saved range is no longer here.');return JSON.stringify(fileRecord(open(rec),rec.savedAt,rec.note))},
  importText(text,now){
   let rec;try{rec=JSON.parse(String(text))}catch{fail('This file is not a Pyramids ranges file.')}
   const {model,note}=openRecord(rec),items=read()
   items[model.range43.id]=record(model,typeof rec.savedAt==='string'&&rec.savedAt.length<=40?rec.savedAt:(now||new Date().toISOString()),note)
   write(items)
   return {id:model.range43.id,model,note}
  }
 }
}
function fileText(model,now,note){return JSON.stringify(fileRecord(model,now||new Date().toISOString(),note))}
function readFile(text){
 let rec;try{rec=JSON.parse(String(text))}catch{fail('This file is not a Pyramids ranges file.')}
 return openRecord(rec)
}
function modelFromFile(text){return readFile(text).model}
// Same-tab hand-off to the solver page (like pyramid.study38): one read, then removed.
const HANDOFF='pyramid.ranges43.send'
const handoff={
 write(model,storage){const s=storage||sessionStorage;s.setItem(HANDOFF,JSON.stringify({key:model.key,range43:configField(model)}))},
 read(storage){
  const s=storage||sessionStorage,raw=s.getItem(HANDOFF)
  if(raw===null||raw===undefined)return null
  s.removeItem(HANDOFF)
  let x;try{x=JSON.parse(raw)}catch{fail('Ranges hand-off unreadable. Send again.')}
  return modelFromConfig(x)
 }
}

const api={RANKS,SUITS,DECK,HAND_ORDER,GRID,STARTS,START_KEYS,EXTRA_KEYS,KEY_PREFIX,FORMAT,STORE_KEY,
 classOf,combosOf:hand=>{const c=className(normalHand(String(hand)));const l=c&&CLASS_COMBOS.get(c);if(!l)fail('"'+hand+'" is not one of the 169 hands.');return l.slice()},
 comboIndex:hand=>{const i=comboIndex(normalHand(String(hand)));if(i<0)fail('"'+hand+'" is not two exact cards.');return i},
 sha256,fingerprint,funding,parse,validateSide,validate,live,sum,compatible,boardCards,toGrid,setClass,setCombo,
 build,verified,configField,modelFromConfig,modelFromFile,readFile,fileText,dump,createStore,handoff,sourceText,
 get store(){return this._store||(this._store=createStore())}}
/*UI-BEGIN*/
// ---- editor (browser only) ----
// mount(element,{onSend,extraStarts,store,imports}) draws the whole editor. BTN is on the left, BB on the right.
// Cell colour is weight in range only (green scale). It is not an action colour.
const CSS=`
.r43{color:#e2ebf7;font:14px/1.45 system-ui,sans-serif}
.r43 *{box-sizing:border-box}
.r43 h2{font-size:16px;margin:0 0 8px}
.r43 h3{font-size:14px;margin:0 0 6px}
.r43 .r43-box{background:#101c2b;border:1px solid #26374f;border-radius:10px;padding:14px;margin:0 0 12px}
.r43 .r43-row{display:flex;flex-wrap:wrap;gap:12px;align-items:flex-end}
.r43 .r43-row>*{max-width:100%}
.r43 table{table-layout:fixed}
.r43 label{display:grid;grid-template-columns:minmax(0,1fr);gap:5px;color:#c2d1e2;font-size:13px;min-width:0}
.r43 label.r43-inline{display:flex;flex-wrap:wrap;align-items:center;gap:7px}
.r43 input,.r43 select,.r43 button,.r43 textarea{background:#17273a;color:#eff6ff;font:inherit;border:1px solid #354b64;border-radius:6px;padding:8px 10px;max-width:100%;min-width:0}
.r43 input[type=checkbox],.r43 input[type=radio]{width:auto;padding:0}
.r43 input[readonly],.r43 textarea[readonly]{opacity:.75}
.r43 textarea{width:100%;min-height:74px;font:12px/1.4 ui-monospace,Consolas,monospace;resize:vertical}
.r43 button{cursor:pointer;font-weight:650}
.r43 button:hover{border-color:#9cda63}
.r43 button:disabled{opacity:.5;cursor:default}
.r43 button.r43-main{background:#b8f576;color:#0f1b14;border-color:#a8db72}
.r43 .r43-sides{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
@media (max-width:900px){.r43 .r43-sides{grid-template-columns:minmax(0,1fr)}}
.r43 .r43-grid{display:grid;grid-template-columns:repeat(13,minmax(0,1fr));gap:1px;margin:10px 0 6px;max-width:560px}
.r43 .r43-cell{padding:3px 0;border:1px solid #223247;border-radius:3px;font:600 11px/1.2 system-ui,sans-serif;text-align:center;min-height:34px;overflow:hidden}
.r43 .r43-cell small{display:block;font-weight:400;font-size:10px;color:inherit}
.r43 .r43-cell[data-mixed="1"]{border-style:dashed;border-color:#e2ebf7}
.r43 .r43-cell[data-picked="1"]{outline:2px solid #ffffff;outline-offset:-2px}
.r43 .r43-muted{color:#a9bdd4;font-size:12px}
.r43 .r43-err{color:#ffb69c;white-space:pre-wrap;overflow-wrap:anywhere;margin:6px 0 0}
.r43 .r43-warn{color:#f2d58a;white-space:pre-wrap;overflow-wrap:anywhere;margin:6px 0 0}
.r43 .r43-ok{color:#95efc5;white-space:pre-wrap;overflow-wrap:anywhere;margin:6px 0 0}
.r43 .r43-badge{display:inline-block;border:1px solid #f2d58a;color:#f2d58a;border-radius:6px;padding:4px 9px;font-weight:650;overflow-wrap:anywhere}
.r43 .r43-badge[data-origin=own]{border-color:#95efc5;color:#95efc5}
.r43 .r43-note{white-space:pre-wrap;overflow-wrap:anywhere;background:#0c1622;border:1px solid #26374f;border-radius:6px;padding:9px;font-size:12px;color:#c2d1e2;margin:8px 0 0}
.r43 .r43-combos{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0 0}
.r43 .r43-combos label{font:12px ui-monospace,Consolas,monospace}
.r43 .r43-combos input{width:92px}
.r43 table{border-collapse:collapse;width:100%;font-size:13px}
.r43 td,.r43 th{border-bottom:1px solid #26374f;padding:6px 8px;text-align:left;vertical-align:top;overflow-wrap:anywhere}
`
function mount(root,options={}){
 if(typeof document==='undefined'||!root||!root.ownerDocument)fail('The ranges editor needs a page element to draw in.')
 const doc=root.ownerDocument,win=doc.defaultView
 const starts=START_KEYS.concat(options.extraStarts===false?[]:EXTRA_KEYS)
 const shelf=options.store||null
 const lib=()=>shelf||api.store
 const el=(tag,props,...kids)=>{
  const n=doc.createElement(tag)
  for(const [k,v] of Object.entries(props||{})){
   if(k==='text')n.textContent=v
   else if(k==='class')n.className=v
   else if(k==='on')for(const [e,f] of Object.entries(v))n.addEventListener(e,f)
   else if(v===true)n.setAttribute(k,'')
   else if(v!==false&&v!==null&&v!==undefined)n.setAttribute(k,String(v))
  }
  for(const c of kids)if(c!==null&&c!==undefined&&c!==false)n.appendChild(typeof c==='string'?doc.createTextNode(c):c)
  return n
 }
 if(!doc.getElementById('r43-style'))doc.head.appendChild(el('style',{id:'r43-style',text:CSS}))
 const blank=()=>({start:'srp',sizeText:STARTS.srp.sizes.map(String),origin:'',sourceName:'',name:'',note:'',ip:null,oop:null,edited:false,locked:false,board:'',
  picked:null,text:{ip:'',oop:''},percent:{ip:false,oop:false},sideMsg:{ip:null,oop:null},status:null,confirm:null})
 let state=blank()
 const WHO={ip:'BTN',oop:'BB'},LONG={ip:'BTN (in position)',oop:'BB (out of position)'}
 const num=t=>{const s=String(t).trim();return NUM.test(s)?Number(s):NaN}
 const sizes=()=>state.sizeText.map(num)
 const entry=()=>{
  const e={start:state.start,sizes:sizes(),stackBB:100,ip:state.ip,oop:state.oop,origin:state.origin,sourceName:state.sourceName,name:state.name}
  if(state.edited)e.edited=true
  return e
 }
 const fmt=v=>v===null?'-':v===0?'0':v===1?'1':v>=0.995?v.toFixed(3).replace(/0+$/,''):v<0.005?'<.01':v.toFixed(2).replace(/^0/,'')
 const shade=v=>{const a=[28,42,58],b=[79,196,106],k=v<=0?0:0.12+0.88*v;return 'rgb('+a.map((x,i)=>Math.round(x+(b[i]-x)*k)).join(',')+')'}
 const touched=()=>{state.edited=true;if(state.sourceName===DEFAULT45){state.sourceName=CUSTOM45;state.name='';state.note=CUSTOM45}}
 const say=(kind,lines)=>{state.status={kind,lines:[].concat(lines)}}

 function readSide(side,text,percent){
  const p=parse(text,{percent:!!percent})
  if(!p.weights){state.sideMsg[side]={errors:p.errors,warnings:[],ok:''};return false}
  const v=validateSide(p.weights,WHO[side]+' range')
  if(!v.ok){state.sideMsg[side]={errors:v.errors,warnings:p.warnings,ok:''};return false}
  if(state.locked||state[side])touched()
  state[side]=p.weights
  if(state.picked&&state.picked.side===side)state.picked=null
  state.sideMsg[side]={errors:[],warnings:p.warnings.concat(v.warnings),ok:'Read '+(p.format==='combos'||p.format==='1326'?'1326 weights':'hand:weight text')+'. '+v.combos.toFixed(4)+' combos.'}
  return true
 }
 function loadModel(model,note,from){
  const r=model.range43
  state=Object.assign(blank(),{start:r.start,sizeText:r.sizes.map(String),origin:r.origin,sourceName:r.sourceName,name:r.name||'',note:note||'',ip:model.ip.slice(),oop:model.oop.slice(),
   edited:r.edited===true,locked:r.origin==='imported',board:state.board})
  say('ok',['Loaded '+model.label+'.',model.source])
 }
 function check(){
  let board=state.board
  const r=validate(entry(),board)
  if(r.ok)say('ok',['Valid. '+r.funding.label+': pot '+r.funding.pot/100+' bb, '+r.funding.stack/100+' bb behind each.','BTN '+r.ip.combos.toFixed(4)+' combos, BB '+r.oop.combos.toFixed(4)+' combos.'].concat(r.warnings.map(w=>'Warning: '+w)))
  else say('err',r.errors.concat(r.warnings.map(w=>'Warning: '+w)))
  return r
 }
 const stamp=()=>new Date().toISOString()
 const made=()=>{try{return build(entry())}catch(e){say('err',[e.message]);return null}}
 const actions={
  validate(){check();draw()},
  save(){const m=made();if(m){try{const r=lib().save(entry(),stamp(),state.note);say('ok',['Saved in this browser as '+m.label+' ('+r.id.slice(0,12)+'). This copy lives only in this browser on this address; use Download for a file you can keep.'])}catch(e){say('err',['Not saved. '+e.message])}}draw()},
  download(){
   const m=made()
   if(m){try{
    const text=fileText(m,stamp(),state.note),name='ranges43_'+m.key+'_'+m.range43.id.slice(0,8)+'.json'
    const url=win.URL.createObjectURL(new win.Blob([text],{type:'application/json'})),a=el('a',{href:url,download:name})
    doc.body.appendChild(a);a.click();a.remove();win.setTimeout(()=>win.URL.revokeObjectURL(url),1000)
    say('ok',['File '+name+' handed to the browser for download.'])
   }catch(e){say('err',['No file made. '+e.message])}}
   draw()
  },
  send(){
   const m=made()
   if(m){try{
    if(typeof options.onSend==='function'){options.onSend(m,{note:state.note});say('ok',['Sent to the solver: '+m.label+' · pot '+m.pot+' · stack '+m.stack+' · '+m.source])}
    else{handoff.write(m);say('ok',['Stored for the solver page ('+HANDOFF+'): '+m.label+'. No solver is connected to this page.'])}
   }catch(e){say('err',['Not sent. '+e.message])}}
   draw()
  },
  fresh(){state=Object.assign(blank(),{board:state.board});draw()},
  loadText(text,from){try{const r=readFile(text);loadModel(r.model,r.note,from||'file')}catch(e){say('err',['Not loaded. '+e.message])}draw()}
 }

 function sidePanel(side){
  const w=state[side],msg=state.sideMsg[side],box=el('section',{class:'r43-box','data-side':side})
  box.appendChild(el('h2',{text:LONG[side]}))
  const area=el('textarea',{'data-r43':'text-'+side,spellcheck:'false',placeholder:'AA:1, AKs:0.5, AhKh:0.25 ...  or 1326 weights in solver order','aria-label':WHO[side]+' range text'})
  area.value=state.text[side]
  area.addEventListener('input',()=>{state.text[side]=area.value})
  const pct=el('input',{type:'checkbox'});pct.checked=state.percent[side];pct.addEventListener('change',()=>{state.percent[side]=pct.checked})
  box.appendChild(area)
  box.appendChild(el('div',{class:'r43-row',style:'margin-top:8px'},
   el('button',{type:'button','data-r43':'read-'+side,text:'Read '+WHO[side]+' text',on:{click:()=>{readSide(side,state.text[side],state.percent[side]);draw()}}}),
   el('button',{type:'button','data-r43':'show-'+side,text:'Show as 1326 weights',disabled:!w,on:{click:()=>{state.text[side]=w.join(' ');draw()}}}),
   el('label',{class:'r43-inline'},pct,'Weights are percentages (0 to 100)')))
  if(msg){
   if(msg.errors.length)box.appendChild(el('p',{class:'r43-err',role:'alert',text:'Refused. '+msg.errors.join('\n')}))
   if(msg.ok)box.appendChild(el('p',{class:'r43-ok',text:msg.ok}))
   if(msg.warnings.length)box.appendChild(el('p',{class:'r43-warn',text:msg.warnings.map(x=>'Warning: '+x).join('\n')}))
  }
  const grid=el('div',{class:'r43-grid',role:'group','aria-label':WHO[side]+' range grid','data-r43':'grid-'+side})
  for(const row of toGrid(w))for(const c of row){
   const picked=state.picked&&state.picked.side===side&&state.picked.hand===c.hand
   const b=el('button',{type:'button',class:'r43-cell','data-hand':c.hand,'data-mixed':c.mixed?'1':'0','data-picked':picked?'1':'0',disabled:!w,
    title:c.avg===null?c.hand+': no range loaded':c.hand+': '+(c.mixed?'combos differ, '+c.min+' to '+c.max+', average '+c.avg:'weight '+c.avg),
    'aria-label':c.hand+(c.avg===null?' no range':' weight '+c.avg+(c.mixed?' combos differ':'')),
    on:{click:()=>{state.picked={side,hand:c.hand};draw()}}},c.hand,el('small',{text:c.avg===null?'':fmt(c.avg)+(c.mixed?'*':'')}))
   b.style.background=c.avg===null?'#131f2e':shade(c.avg)
   b.style.color=c.avg!==null&&c.avg>0.5?'#07130b':'#e2ebf7'
   grid.appendChild(b)
  }
  box.appendChild(grid)
  if(w){
   const v=validateSide(w,WHO[side]+' range')
   let line=v.combos.toFixed(4)+' combos · '+v.positive+' of 1326 above 0'
   try{const cards=boardCards(state.board);if(cards.length)line+=' · with '+cards.map(c=>typeof c==='number'?DECK[c]:c).join(' ')+' on the board: '+sum(live(w,cards)).toFixed(4)+' combos'}catch{}
   box.appendChild(el('p',{class:'r43-muted','data-r43':'sum-'+side,text:line}))
  }else box.appendChild(el('p',{class:'r43-muted','data-r43':'sum-'+side,text:'No '+WHO[side]+' range yet. Nothing is assumed for it.'}))
  box.appendChild(el('p',{class:'r43-muted',text:'Colour shows weight in the range, darker to brighter green. A dashed cell marked * has combos with different weights. Click a cell to edit it.'}))
  if(state.picked&&state.picked.side===side&&w)box.appendChild(cellEditor(side,state.picked.hand))
  return box
 }
 function cellEditor(side,hand){
  const w=state[side],list=CLASS_COMBOS.get(hand),box=el('div',{class:'r43-note','data-r43':'editor'})
  const same=list.every(i=>w[i]===w[list[0]])
  const all=el('input',{type:'text',inputmode:'decimal','aria-label':hand+' weight for all combos','data-r43':'class-weight'});all.value=same?String(w[list[0]]):''
  if(!same)all.setAttribute('placeholder','differs')
  const err=el('p',{class:'r43-err',role:'alert'})
  const apply=(fn)=>{try{state[side]=fn();touched();state.sideMsg[side]=null;draw()}catch(e){err.textContent='Not changed. '+e.message}}
  box.appendChild(el('h3',{text:WHO[side]+' · '+hand+' · '+list.length+' combos'}))
  box.appendChild(el('div',{class:'r43-row'},el('label',{},'Weight for all '+list.length+' (0 to 1)',all),
   el('button',{type:'button','data-r43':'set-class',text:'Set '+hand,on:{click:()=>apply(()=>setClass(w,hand,num(all.value)))}}),
   el('button',{type:'button',text:'Close',on:{click:()=>{state.picked=null;draw()}}})))
  const combos=el('div',{class:'r43-combos'})
  for(const i of list){
   const inp=el('input',{type:'text',inputmode:'decimal','aria-label':HAND_ORDER[i]+' weight','data-combo':HAND_ORDER[i]});inp.value=String(w[i])
   inp.addEventListener('change',()=>apply(()=>setCombo(w,HAND_ORDER[i],num(inp.value))))
   combos.appendChild(el('label',{},HAND_ORDER[i],inp))
  }
  box.appendChild(combos);box.appendChild(err)
  return box
 }
 function draw(){
  const keep=doc.activeElement&&doc.activeElement.getAttribute&&doc.activeElement.getAttribute('data-r43')
  root.textContent=''
  const top=el('div',{class:'r43'})
  // start and sizes
  const def=STARTS[state.start],pick=el('select',{'aria-label':'Start','data-r43':'start'})
  for(const k of starts){const o=el('option',{value:k,text:STARTS[k].label+(STARTS[k].extra?' (extra line)':'')});if(k===state.start)o.selected=true;pick.appendChild(o)}
  pick.addEventListener('change',()=>{state.start=pick.value;state.sizeText=STARTS[pick.value].sizes.map(String);if(state.locked)touched();draw()})
  const sizeRow=el('div',{class:'r43-row'},el('label',{},'Heads-up start, 100 bb',pick))
  def.names.forEach((name,i)=>{
   const inp=el('input',{type:'text',inputmode:'decimal',style:'width:110px','data-r43':'size-'+i});inp.value=state.sizeText[i]
   inp.addEventListener('change',()=>{state.sizeText[i]=inp.value;if(state.locked)touched();draw()})
   sizeRow.appendChild(el('label',{},name+' (bb)',inp))
  })
  let fund=null,fundErr=''
  try{fund=funding(state.start,sizes())}catch(e){fundErr=e.message}
  const startBox=el('section',{class:'r43-box'},el('h2',{text:'Start, pot and stacks'}),sizeRow,
   fund?el('p',{class:'r43-ok','data-r43':'funding',text:fund.label+' · pot '+fund.pot/100+' bb ('+fund.pot+' chips) · '+fund.stack/100+' bb behind each ('+fund.stack+' chips) · solver key '+fund.key})
       :el('p',{class:'r43-err','data-r43':'funding',role:'alert',text:'Refused. '+fundErr}))
  top.appendChild(startBox)
  // source
  const radio=(value,label)=>{const r=el('input',{type:'radio',name:'r43-origin',value,disabled:state.locked,'data-r43':'origin-'+value});r.checked=state.origin===value;r.addEventListener('change',()=>{state.origin=value;draw()});return el('label',{class:'r43-inline'},r,label)}
  const src=el('input',{type:'text',maxlength:'120',style:'width:420px',readonly:state.locked,'data-r43':'source','aria-label':'Source name'});src.value=state.locked?sourceText(entry()).source:state.sourceName
  src.addEventListener('input',()=>{state.sourceName=src.value});src.addEventListener('change',()=>draw())
  const nm=el('input',{type:'text',maxlength:'120',style:'width:300px','data-r43':'name','aria-label':'Your label'});nm.value=state.name
  nm.addEventListener('input',()=>{state.name=nm.value})
  const st=sourceText(entry())
  if(st.source===DEFAULT45&&state.start==='limp_4bp')top.appendChild(el('p',{class:'r43-warn',text:'Input warning: 20 hands fail a consistency check. Largest weight difference: 0.00005.'}))
  const noteArea=el('textarea',{'data-r43':'note',readonly:state.locked,'aria-label':'Note kept with the file',placeholder:'Optional note kept with the saved file (limits, where it came from).'});noteArea.value=state.note
  noteArea.addEventListener('input',()=>{state.note=noteArea.value})
  top.appendChild(el('section',{class:'r43-box'},el('h2',{text:'Where these ranges come from'}),
   el('div',{class:'r43-row'},radio('imported','Imported from another source'),radio('own','My own ranges')),
   el('div',{class:'r43-row',style:'margin-top:8px'},el('label',{},'Source name (required for traceability)',src),el('label',{},'Your label (optional)',nm)),
   st.source?el('p',{style:'margin:10px 0 0'},el('span',{class:'r43-badge','data-origin':state.origin,'data-r43':'badge',text:st.source})):el('p',{class:'r43-warn','data-r43':'badge',text:st.errors.join(' ')}),
   state.locked?el('p',{class:'r43-muted',text:'Changes to weights or sizes create custom ranges.'}):null,
   state.locked?el('div',{style:'margin-top:10px'},el('h3',{text:'Limits noted in the file'}),el('div',{class:'r43-note','data-r43':'note',text:st.source===DEFAULT45?DEFAULT45:state.note})):el('label',{style:'margin-top:10px'},'Note',noteArea)))
  // flop preview
  const flop=el('input',{type:'text',style:'width:150px','data-r43':'board',placeholder:'Ah7d2c','aria-label':'Flop for card removal preview'});flop.value=state.board
  flop.addEventListener('change',()=>{state.board=flop.value;draw()})
  let boardErr='';try{boardCards(state.board)}catch(e){boardErr=e.message}
  top.appendChild(el('section',{class:'r43-box'},el('div',{class:'r43-row'},el('label',{},'Flop for a card-removal preview (optional, not sent)',flop),
   boardErr?el('p',{class:'r43-err',role:'alert',text:boardErr}):el('p',{class:'r43-muted',text:'Combos that hold a board card count as 0 in the preview. The stored ranges are not changed.'}))))
  // ranges: BTN left, BB right
  top.appendChild(el('div',{class:'r43-sides'},sidePanel('ip'),sidePanel('oop')))
  // actions
  const file=el('input',{type:'file',accept:'.json,application/json','data-r43':'file','aria-label':'Load a ranges file'})
  file.addEventListener('change',()=>{const f=file.files&&file.files[0];if(!f)return;const rd=new win.FileReader();rd.onload=()=>{file.value='';actions.loadText(String(rd.result),'file')};rd.onerror=()=>{say('err',['Could not read that file.']);draw()};rd.readAsText(f)})
  const act=el('section',{class:'r43-box'},el('h2',{text:'Check, keep, send'}),el('div',{class:'r43-row'},
   el('button',{type:'button','data-r43':'validate',text:'Validate',on:{click:actions.validate}}),
   el('button',{type:'button','data-r43':'save',text:'Save in this browser',on:{click:actions.save}}),
   el('button',{type:'button','data-r43':'download',text:'Download file',on:{click:actions.download}}),
   el('label',{},'Load a ranges file',file),
   el('button',{type:'button',class:'r43-main','data-r43':'send',text:'Send to solver',on:{click:actions.send}}),
   el('button',{type:'button','data-r43':'fresh',text:'Start new',on:{click:actions.fresh}})))
  if(Array.isArray(options.imports)&&options.imports.length){
   const sel=el('select',{'data-r43':'imports','aria-label':'Pyramids Default Ranges'});sel.appendChild(el('option',{value:'',text:'Choose a line'}))
   options.imports.forEach((x,i)=>sel.appendChild(el('option',{value:String(i),text:x.label||x.file})))
   act.appendChild(el('div',{class:'r43-row',style:'margin-top:10px'},el('label',{},'Pyramids Default Ranges',sel),
    el('button',{type:'button','data-r43':'load-import',text:'Load',on:{click:()=>{const x=options.imports[Number(sel.value)];if(sel.value===''||!x){say('err',['Choose a file first.']);draw();return}actions.loadText(x.text,x.file)}}})))
  }
  if(state.status)act.appendChild(el('p',{class:state.status.kind==='ok'?'r43-ok':'r43-err',role:state.status.kind==='ok'?'status':'alert','data-r43':'status',text:(state.status.kind==='ok'?'':'Refused.\n')+state.status.lines.join('\n')}))
  top.appendChild(act)
  // saved in this browser
  const saved=el('section',{class:'r43-box'},el('h2',{text:'Saved in this browser'}))
  let items=null
  try{items=lib().list()}catch(e){saved.appendChild(el('p',{class:'r43-err',text:e.message}))}
  if(items&&!items.length)saved.appendChild(el('p',{class:'r43-muted',text:'Nothing saved yet.'}))
  if(items&&items.length){
   const tb=el('tbody')
   for(const it of items){
    let label='';try{label=funding(it.start,it.sizes).label}catch{label='unreadable start'}
    const getM=()=>lib().get(it.id)
    let savedSource='Invalid range file';try{savedSource=getM().source}catch{}
    tb.appendChild(el('tr',{'data-id':it.id},el('td',{text:label+' · pot '+it.pot+' · stack '+it.stack}),
     el('td',{text:savedSource}),
     el('td',{text:String(it.savedAt||'')}),
     el('td',{},el('div',{class:'r43-row'},
      el('button',{type:'button',text:'Open',on:{click:()=>{try{loadModel(getM(),lib().note(it.id),'this browser')}catch(e){say('err',['Not opened. '+e.message])}draw()}}}),
      el('button',{type:'button',text:state.confirm===it.id?'Confirm remove':'Remove',on:{click:()=>{if(state.confirm!==it.id){state.confirm=it.id;draw();return}try{lib().remove(it.id);state.confirm=null;say('ok',['Removed from this browser.'])}catch(e){say('err',[e.message])}draw()}}})))))
   }
   saved.appendChild(el('table',{},el('thead',{},el('tr',{},el('th',{text:'Start'}),el('th',{text:'Source'}),el('th',{text:'Saved'}),el('th',{text:''}))),tb))
  }
  top.appendChild(saved)
  root.appendChild(top)
  if(keep){const again=root.querySelector('[data-r43="'+keep+'"]');if(again&&again.focus)again.focus()}
 }
 draw()
 return {
  get state(){return state},
  entry,
  setText(side,text,percent){if(side!=='ip'&&side!=='oop')fail('Side must be ip or oop.');state.text[side]=String(text);state.percent[side]=!!percent;const ok=readSide(side,state.text[side],percent);draw();return ok},
  setSource(origin,sourceName,name){if(state.locked)fail('Loaded as imported: the source cannot be changed. Start new first.');state.origin=origin;state.sourceName=String(sourceName||'');state.name=String(name||'');draw()},
  setStart(start,sizeList){if(!starts.includes(start))fail('Unknown start.');state.start=start;state.sizeText=(sizeList||STARTS[start].sizes).map(String);if(state.locked)touched();draw()},
  setBoard(board){state.board=String(board||'');draw()},
  loadText:actions.loadText,validate(){const r=check();draw();return r},send:actions.send,save:actions.save,fresh:actions.fresh,redraw:draw
 }
}
api.mount=mount
/*UI-END*/
return api
})

;window.bundled44={"srp":"{\"format\":\"PyramidRanges43/1\",\"savedAt\":\"2026-12-25T07:30:00.000Z\",\"key\":\"r43_srp\",\"note\":\"Pyramids Default Ranges\",\"range43\":{\"v\":1,\"id\":\"88d817658ed97cee5173cc3d97aa2226b52eb69de85358cd0e85090e4a89950e\",\"start\":\"srp\",\"sizes\":[2.5],\"stackBB\":100,\"pot\":500,\"stack\":9750,\"origin\":\"imported\",\"sourceName\":\"Pyramids Default Ranges\",\"name\":\"Pyramids Default Ranges\",\"ip\":[0.4859,0.4859,0.4859,0.4859,0.4859,0.4859,0.9997,0,0,0,0,0.9997,0,0,0.5093,0,0,0.9997,0,0.5093,0.5093,0,0,0,0.9997,0.5093,0.5093,0.5093,0.8881,0.0001,0.0001,0.0001,0.5871,0.5413,0.5413,0.5413,0.0001,0.8881,0.0001,0.0001,0.5413,0.5871,0.5413,0.5413,0.6032,0.0001,0.0001,0.8881,0.0001,0.5413,0.5413,0.5871,0.5413,0.6032,0.6032,0.0001,0.0001,0.0001,0.8881,0.5413,0.5413,0.5413,0.5871,0.6032,0.6032,0.6032,0.7567,0.0004,0.0004,0.0004,0.648,0.7523,0.7523,0.7523,0.6107,0.8486,0.8486,0.8486,0.0004,0.7567,0.0004,0.0004,0.7523,0.648,0.7523,0.7523,0.8486,0.6107,0.8486,0.8486,0.5523,0.0004,0.0004,0.7567,0.0004,0.7523,0.7523,0.648,0.7523,0.8486,0.8486,0.6107,0.8486,0.5523,0.5523,0.0004,0.0004,0.0004,0.7567,0.7523,0.7523,0.7523,0.648,0.8486,0.8486,0.8486,0.6107,0.5523,0.5523,0.5523,0.7504,0,0,0,0.5583,0.0126,0.0126,0.0126,0.5795,0.6808,0.6808,0.6808,0.7294,0.8697,0.8697,0.8697,0,0.7504,0,0,0.0126,0.5583,0.0126,0.0126,0.6808,0.5795,0.6808,0.6808,0.8697,0.7294,0.8697,0.8697,0.6241,0,0,0.7504,0,0.0126,0.0126,0.5583,0.0126,0.6808,0.6808,0.5795,0.6808,0.8697,0.8697,0.7294,0.8697,0.6241,0.6241,0,0,0,0.7504,0.0126,0.0126,0.0126,0.5583,0.6808,0.6808,0.6808,0.5795,0.8697,0.8697,0.8697,0.7294,0.6241,0.6241,0.6241,0.1615,0,0,0,0.9998,0.0001,0.0001,0.0001,0.4479,0.1829,0.1829,0.1829,0.4486,0.663,0.663,0.663,0.7244,0.7258,0.7258,0.7258,0,0.1615,0,0,0.0001,0.9998,0.0001,0.0001,0.1829,0.4479,0.1829,0.1829,0.663,0.4486,0.663,0.663,0.7258,0.7244,0.7258,0.7258,0.6196,0,0,0.1615,0,0.0001,0.0001,0.9998,0.0001,0.1829,0.1829,0.4479,0.1829,0.663,0.663,0.4486,0.663,0.7258,0.7258,0.7244,0.7258,0.6196,0.6196,0,0,0,0.1615,0.0001,0.0001,0.0001,0.9998,0.1829,0.1829,0.1829,0.4479,0.663,0.663,0.663,0.4486,0.7258,0.7258,0.7258,0.7244,0.6196,0.6196,0.6196,0.8622,0,0,0,0.9757,0,0,0,0.9957,0.0005,0.0005,0.0005,0.3876,0.4258,0.4258,0.4258,0.4278,0.6744,0.6744,0.6744,0.8888,0.6834,0.6834,0.6834,0,0.8622,0,0,0,0.9757,0,0,0.0005,0.9957,0.0005,0.0005,0.4258,0.3876,0.4258,0.4258,0.6744,0.4278,0.6744,0.6744,0.6834,0.8888,0.6834,0.6834,0.6912,0,0,0.8622,0,0,0,0.9757,0,0.0005,0.0005,0.9957,0.0005,0.4258,0.4258,0.3876,0.4258,0.6744,0.6744,0.4278,0.6744,0.6834,0.6834,0.8888,0.6834,0.6912,0.6912,0,0,0,0.8622,0,0,0,0.9757,0.0005,0.0005,0.0005,0.9957,0.4258,0.4258,0.4258,0.3876,0.6744,0.6744,0.6744,0.4278,0.6834,0.6834,0.6834,0.8888,0.6912,0.6912,0.6912,0.9999,0,0,0,0.9996,0.0002,0.0002,0.0002,0.9988,0.0003,0.0003,0.0003,0.6073,0.3878,0.3878,0.3878,0.5893,0.6319,0.6319,0.6319,0.3652,0.9539,0.9539,0.9539,0.9965,0.6366,0.6366,0.6366,0,0.9999,0,0,0.0002,0.9996,0.0002,0.0002,0.0003,0.9988,0.0003,0.0003,0.3878,0.6073,0.3878,0.3878,0.6319,0.5893,0.6319,0.6319,0.9539,0.3652,0.9539,0.9539,0.6366,0.9965,0.6366,0.6366,0.8433,0,0,0.9999,0,0.0002,0.0002,0.9996,0.0002,0.0003,0.0003,0.9988,0.0003,0.3878,0.3878,0.6073,0.3878,0.6319,0.6319,0.5893,0.6319,0.9539,0.9539,0.3652,0.9539,0.6366,0.6366,0.9965,0.6366,0.8433,0.8433,0,0,0,0.9999,0.0002,0.0002,0.0002,0.9996,0.0003,0.0003,0.0003,0.9988,0.3878,0.3878,0.3878,0.6073,0.6319,0.6319,0.6319,0.5893,0.9539,0.9539,0.9539,0.3652,0.6366,0.6366,0.6366,0.9965,0.8433,0.8433,0.8433,0.9998,0.0373,0.0373,0.0373,1,0.214,0.214,0.214,0.9998,0.3218,0.3218,0.3218,0.9996,0.1869,0.1869,0.1869,0.0955,0.7004,0.7004,0.7004,0.3782,0.9682,0.9682,0.9682,0.6724,0.8633,0.8633,0.8633,0.9999,0.5799,0.5799,0.5799,0.0373,0.9998,0.0373,0.0373,0.214,1,0.214,0.214,0.3218,0.9998,0.3218,0.3218,0.1869,0.9996,0.1869,0.1869,0.7004,0.0955,0.7004,0.7004,0.9682,0.3782,0.9682,0.9682,0.8633,0.6724,0.8633,0.8633,0.5799,0.9999,0.5799,0.5799,0.8821,0.0373,0.0373,0.9998,0.0373,0.214,0.214,1,0.214,0.3218,0.3218,0.9998,0.3218,0.1869,0.1869,0.9996,0.1869,0.7004,0.7004,0.0955,0.7004,0.9682,0.9682,0.3782,0.9682,0.8633,0.8633,0.6724,0.8633,0.5799,0.5799,0.9999,0.5799,0.8821,0.8821,0.0373,0.0373,0.0373,0.9998,0.214,0.214,0.214,1,0.3218,0.3218,0.3218,0.9998,0.1869,0.1869,0.1869,0.9996,0.7004,0.7004,0.7004,0.0955,0.9682,0.9682,0.9682,0.3782,0.8633,0.8633,0.8633,0.6724,0.5799,0.5799,0.5799,0.9999,0.8821,0.8821,0.8821,0.9999,0.1543,0.1543,0.1543,0.9333,0.2733,0.2733,0.2733,0.477,0.4253,0.4253,0.4253,0.5817,0.4187,0.4187,0.4187,0.3168,0.3163,0.3163,0.3163,0.2646,0.7516,0.7516,0.7516,0.4019,0.9609,0.9609,0.9609,0.985,0.6841,0.6841,0.6841,0.9994,0.5081,0.5081,0.5081,0.1543,0.9999,0.1543,0.1543,0.2733,0.9333,0.2733,0.2733,0.4253,0.477,0.4253,0.4253,0.4187,0.5817,0.4187,0.4187,0.3163,0.3168,0.3163,0.3163,0.7516,0.2646,0.7516,0.7516,0.9609,0.4019,0.9609,0.9609,0.6841,0.985,0.6841,0.6841,0.5081,0.9994,0.5081,0.5081,0.8843,0.1543,0.1543,0.9999,0.1543,0.2733,0.2733,0.9333,0.2733,0.4253,0.4253,0.477,0.4253,0.4187,0.4187,0.5817,0.4187,0.3163,0.3163,0.3168,0.3163,0.7516,0.7516,0.2646,0.7516,0.9609,0.9609,0.4019,0.9609,0.6841,0.6841,0.985,0.6841,0.5081,0.5081,0.9994,0.5081,0.8843,0.8843,0.1543,0.1543,0.1543,0.9999,0.2733,0.2733,0.2733,0.9333,0.4253,0.4253,0.4253,0.477,0.4187,0.4187,0.4187,0.5817,0.3163,0.3163,0.3163,0.3168,0.7516,0.7516,0.7516,0.2646,0.9609,0.9609,0.9609,0.4019,0.6841,0.6841,0.6841,0.985,0.5081,0.5081,0.5081,0.9994,0.8843,0.8843,0.8843,0.4126,0.1726,0.1726,0.1726,0.2328,0.2963,0.2963,0.2963,0.4659,0.4667,0.4667,0.4667,0.4851,0.5994,0.5994,0.5994,0.356,0.582,0.582,0.582,0.4236,0.8518,0.8518,0.8518,0.3715,0.9896,0.9896,0.9896,0.5682,0.9466,0.9466,0.9466,0.9997,0.4913,0.4913,0.4913,0.9994,0.5693,0.5693,0.5693,0.1726,0.4126,0.1726,0.1726,0.2963,0.2328,0.2963,0.2963,0.4667,0.4659,0.4667,0.4667,0.5994,0.4851,0.5994,0.5994,0.582,0.356,0.582,0.582,0.8518,0.4236,0.8518,0.8518,0.9896,0.3715,0.9896,0.9896,0.9466,0.5682,0.9466,0.9466,0.4913,0.9997,0.4913,0.4913,0.5693,0.9994,0.5693,0.5693,0.8596,0.1726,0.1726,0.4126,0.1726,0.2963,0.2963,0.2328,0.2963,0.4667,0.4667,0.4659,0.4667,0.5994,0.5994,0.4851,0.5994,0.582,0.582,0.356,0.582,0.8518,0.8518,0.4236,0.8518,0.9896,0.9896,0.3715,0.9896,0.9466,0.9466,0.5682,0.9466,0.4913,0.4913,0.9997,0.4913,0.5693,0.5693,0.9994,0.5693,0.8596,0.8596,0.1726,0.1726,0.1726,0.4126,0.2963,0.2963,0.2963,0.2328,0.4667,0.4667,0.4667,0.4659,0.5994,0.5994,0.5994,0.4851,0.582,0.582,0.582,0.356,0.8518,0.8518,0.8518,0.4236,0.9896,0.9896,0.9896,0.3715,0.9466,0.9466,0.9466,0.5682,0.4913,0.4913,0.4913,0.9997,0.5693,0.5693,0.5693,0.9994,0.8596,0.8596,0.8596,0.2014,0.1654,0.1654,0.1654,0.1382,0.2984,0.2984,0.2984,0.3151,0.6287,0.6287,0.6287,0.4718,0.9567,0.9567,0.9567,0.6214,0.957,0.957,0.957,0.6031,0.9872,0.9872,0.9872,0.5547,0.9968,0.9968,0.9968,0.99,0.7764,0.7764,0.7764,0.9999,0.5658,0.5658,0.5658,0.9996,0.6936,0.6936,0.6936,0.9993,0.6857,0.6857,0.6857,0.1654,0.2014,0.1654,0.1654,0.2984,0.1382,0.2984,0.2984,0.6287,0.3151,0.6287,0.6287,0.9567,0.4718,0.9567,0.9567,0.957,0.6214,0.957,0.957,0.9872,0.6031,0.9872,0.9872,0.9968,0.5547,0.9968,0.9968,0.7764,0.99,0.7764,0.7764,0.5658,0.9999,0.5658,0.5658,0.6936,0.9996,0.6936,0.6936,0.6857,0.9993,0.6857,0.6857,0.9171,0.1654,0.1654,0.2014,0.1654,0.2984,0.2984,0.1382,0.2984,0.6287,0.6287,0.3151,0.6287,0.9567,0.9567,0.4718,0.9567,0.957,0.957,0.6214,0.957,0.9872,0.9872,0.6031,0.9872,0.9968,0.9968,0.5547,0.9968,0.7764,0.7764,0.99,0.7764,0.5658,0.5658,0.9999,0.5658,0.6936,0.6936,0.9996,0.6936,0.6857,0.6857,0.9993,0.6857,0.9171,0.9171,0.1654,0.1654,0.1654,0.2014,0.2984,0.2984,0.2984,0.1382,0.6287,0.6287,0.6287,0.3151,0.9567,0.9567,0.9567,0.4718,0.957,0.957,0.957,0.6214,0.9872,0.9872,0.9872,0.6031,0.9968,0.9968,0.9968,0.5547,0.7764,0.7764,0.7764,0.99,0.5658,0.5658,0.5658,0.9999,0.6936,0.6936,0.6936,0.9996,0.6857,0.6857,0.6857,0.9993,0.9171,0.9171,0.9171,0.1031,0.7057,0.7057,0.7057,0.4097,0.9723,0.9723,0.9723,0.8785,0.733,0.733,0.733,0.993,0.5801,0.5801,0.5801,0.5268,0.9738,0.9738,0.9738,0.8701,0.898,0.898,0.898,0.9996,0.6878,0.6878,0.6878,0.9978,0.5743,0.5743,0.5743,0.9967,0.603,0.603,0.603,0.9994,0.6609,0.6609,0.6609,0.9999,0.8869,0.8869,0.8869,1,0.8255,0.8255,0.8255,0.7057,0.1031,0.7057,0.7057,0.9723,0.4097,0.9723,0.9723,0.733,0.8785,0.733,0.733,0.5801,0.993,0.5801,0.5801,0.9738,0.5268,0.9738,0.9738,0.898,0.8701,0.898,0.898,0.6878,0.9996,0.6878,0.6878,0.5743,0.9978,0.5743,0.5743,0.603,0.9967,0.603,0.603,0.6609,0.9994,0.6609,0.6609,0.8869,0.9999,0.8869,0.8869,0.8255,1,0.8255,0.8255,0.8698,0.7057,0.7057,0.1031,0.7057,0.9723,0.9723,0.4097,0.9723,0.733,0.733,0.8785,0.733,0.5801,0.5801,0.993,0.5801,0.9738,0.9738,0.5268,0.9738,0.898,0.898,0.8701,0.898,0.6878,0.6878,0.9996,0.6878,0.5743,0.5743,0.9978,0.5743,0.603,0.603,0.9967,0.603,0.6609,0.6609,0.9994,0.6609,0.8869,0.8869,0.9999,0.8869,0.8255,0.8255,1,0.8255,0.8698,0.8698,0.7057,0.7057,0.7057,0.1031,0.9723,0.9723,0.9723,0.4097,0.733,0.733,0.733,0.8785,0.5801,0.5801,0.5801,0.993,0.9738,0.9738,0.9738,0.5268,0.898,0.898,0.898,0.8701,0.6878,0.6878,0.6878,0.9996,0.5743,0.5743,0.5743,0.9978,0.603,0.603,0.603,0.9967,0.6609,0.6609,0.6609,0.9994,0.8869,0.8869,0.8869,0.9999,0.8255,0.8255,0.8255,1,0.8698,0.8698,0.8698],\"oop\":[1,1,1,1,1,1,0.7521,0,0,0,0,0.7521,0,0,1,0,0,0.7521,0,1,1,0,0,0,0.7521,1,1,1,1,0,0,0,0.8425,0,0,0,0,1,0,0,0,0.8425,0,0,1,0,0,1,0,0,0,0.8425,0,1,1,0,0,0,1,0,0,0,0.8425,1,1,1,0.9358,0,0,0,0.7709,0.2639,0.2639,0.2639,0.0001,0.9892,0.9892,0.9892,0,0.9358,0,0,0.2639,0.7709,0.2639,0.2639,0.9892,0.0001,0.9892,0.9892,0.9478,0,0,0.9358,0,0.2639,0.2639,0.7709,0.2639,0.9892,0.9892,0.0001,0.9892,0.9478,0.9478,0,0,0,0.9358,0.2639,0.2639,0.2639,0.7709,0.9892,0.9892,0.9892,0.0001,0.9478,0.9478,0.9478,0.8754,0,0,0,0.9797,0,0,0,0.52,0.4261,0.4261,0.4261,0.0053,0.9898,0.9898,0.9898,0,0.8754,0,0,0,0.9797,0,0,0.4261,0.52,0.4261,0.4261,0.9898,0.0053,0.9898,0.9898,0.7514,0,0,0.8754,0,0,0,0.9797,0,0.4261,0.4261,0.52,0.4261,0.9898,0.9898,0.0053,0.9898,0.7514,0.7514,0,0,0,0.8754,0,0,0,0.9797,0.4261,0.4261,0.4261,0.52,0.9898,0.9898,0.9898,0.0053,0.7514,0.7514,0.7514,0.9995,0,0,0,0.80611938,0,0,0,0.92720727,0,0,0,0.0417,0.9905,0.9905,0.9905,0.0003,0.9999,0.9999,0.9999,0,0.9995,0,0,0,0.80611938,0,0,0,0.92720727,0,0,0.9905,0.0417,0.9905,0.9905,0.9999,0.0003,0.9999,0.9999,0.7041,0,0,0.9995,0,0,0,0.80611938,0,0,0,0.92720727,0,0.9905,0.9905,0.0417,0.9905,0.9999,0.9999,0.0003,0.9999,0.7041,0.7041,0,0,0,0.9995,0,0,0,0.80611938,0,0,0,0.92720727,0.9905,0.9905,0.9905,0.0417,0.9999,0.9999,0.9999,0.0003,0.7041,0.7041,0.7041,0.9260926,0,0,0,0.9727,0,0,0,0.7563,0,0,0,0.9131,0,0,0,0.0313,0.9416,0.9416,0.9416,0.0006,0.9999,0.9999,0.9999,0,0.9260926,0,0,0,0.9727,0,0,0,0.7563,0,0,0,0.9131,0,0,0.9416,0.0313,0.9416,0.9416,0.9999,0.0006,0.9999,0.9999,0.6582,0,0,0.9260926,0,0,0,0.9727,0,0,0,0.7563,0,0,0,0.9131,0,0.9416,0.9416,0.0313,0.9416,0.9999,0.9999,0.0006,0.9999,0.6582,0.6582,0,0,0,0.9260926,0,0,0,0.9727,0,0,0,0.7563,0,0,0,0.9131,0.9416,0.9416,0.9416,0.0313,0.9999,0.9999,0.9999,0.0006,0.6582,0.6582,0.6582,0.9184,0,0,0,0.9735,0,0,0,0.9899,0,0,0,0.6832,0,0,0,0.1746,0.8518,0.8518,0.8518,0.4205,0.7918,0.7918,0.7918,0.026,0.9663,0.9663,0.9663,0,0.9184,0,0,0,0.9735,0,0,0,0.9899,0,0,0,0.6832,0,0,0.8518,0.1746,0.8518,0.8518,0.7918,0.4205,0.7918,0.7918,0.9663,0.026,0.9663,0.9663,0.0961,0,0,0.9184,0,0,0,0.9735,0,0,0,0.9899,0,0,0,0.6832,0,0.8518,0.8518,0.1746,0.8518,0.7918,0.7918,0.4205,0.7918,0.9663,0.9663,0.026,0.9663,0.0961,0.0961,0,0,0,0.9184,0,0,0,0.9735,0,0,0,0.9899,0,0,0,0.6832,0.8518,0.8518,0.8518,0.1746,0.7918,0.7918,0.7918,0.4205,0.9663,0.9663,0.9663,0.026,0.0961,0.0961,0.0961,0.991,0,0,0,0.9764,0,0,0,0.8447,0,0,0,0.9892,0,0,0,0.538,0.3883,0.3883,0.3883,0.7438,0.7072,0.7072,0.7072,0.736,0.7253,0.7253,0.7253,0.7197,0.7775,0.7775,0.7775,0,0.991,0,0,0,0.9764,0,0,0,0.8447,0,0,0,0.9892,0,0,0.3883,0.538,0.3883,0.3883,0.7072,0.7438,0.7072,0.7072,0.7253,0.736,0.7253,0.7253,0.7775,0.7197,0.7775,0.7775,0,0,0,0.991,0,0,0,0.9764,0,0,0,0.8447,0,0,0,0.9892,0,0.3883,0.3883,0.538,0.3883,0.7072,0.7072,0.7438,0.7072,0.7253,0.7253,0.736,0.7253,0.7775,0.7775,0.7197,0.7775,0,0,0,0,0,0.991,0,0,0,0.9764,0,0,0,0.8447,0,0,0,0.9892,0.3883,0.3883,0.3883,0.538,0.7072,0.7072,0.7072,0.7438,0.7253,0.7253,0.7253,0.736,0.7775,0.7775,0.7775,0.7197,0,0,0,0.9749,0,0,0,0.9968,0,0,0,1,0,0,0,1,0.0122,0.0122,0.0122,1,0.107,0.107,0.107,0.988,0.7483,0.7483,0.7483,0.9993,0.7416,0.7416,0.7416,1,0.7432,0.7432,0.7432,0.6409,0.8973,0.8973,0.8973,0,0.9749,0,0,0,0.9968,0,0,0,1,0,0,0.0122,1,0.0122,0.0122,0.107,1,0.107,0.107,0.7483,0.988,0.7483,0.7483,0.7416,0.9993,0.7416,0.7416,0.7432,1,0.7432,0.7432,0.8973,0.6409,0.8973,0.8973,0,0,0,0.9749,0,0,0,0.9968,0,0,0,1,0,0.0122,0.0122,1,0.0122,0.107,0.107,1,0.107,0.7483,0.7483,0.988,0.7483,0.7416,0.7416,0.9993,0.7416,0.7432,0.7432,1,0.7432,0.8973,0.8973,0.6409,0.8973,0,0,0,0,0,0.9749,0,0,0,0.9968,0,0,0,1,0.0122,0.0122,0.0122,1,0.107,0.107,0.107,1,0.7483,0.7483,0.7483,0.988,0.7416,0.7416,0.7416,0.9993,0.7432,0.7432,0.7432,1,0.8973,0.8973,0.8973,0.6409,0,0,0,1,0,0,0,1,0,0,0,1,0.1409,0.1409,0.1409,1,0.87578757,0.87578757,0.87578757,1,0.7893,0.7893,0.7893,1,0.9003,0.9003,0.9003,1,0.8101,0.8101,0.8101,0.971,0.8668,0.8668,0.8668,0.5096,0.8958,0.8958,0.8958,0.0007,1,1,1,0,1,0,0,0,1,0,0,0.1409,1,0.1409,0.1409,0.87578757,1,0.87578757,0.87578757,0.7893,1,0.7893,0.7893,0.9003,1,0.9003,0.9003,0.8101,1,0.8101,0.8101,0.8668,0.971,0.8668,0.8668,0.8958,0.5096,0.8958,0.8958,1,0.0007,1,1,0,0,0,1,0,0,0,1,0,0.1409,0.1409,1,0.1409,0.87578757,0.87578757,1,0.87578757,0.7893,0.7893,1,0.7893,0.9003,0.9003,1,0.9003,0.8101,0.8101,1,0.8101,0.8668,0.8668,0.971,0.8668,0.8958,0.8958,0.5096,0.8958,1,1,0.0007,1,0,0,0,0,0,1,0,0,0,1,0.1409,0.1409,0.1409,1,0.87578757,0.87578757,0.87578757,1,0.7893,0.7893,0.7893,1,0.9003,0.9003,0.9003,1,0.8101,0.8101,0.8101,1,0.8668,0.8668,0.8668,0.971,0.8958,0.8958,0.8958,0.5096,1,1,1,0.0007,0,0,0,1,0.3951,0.3951,0.3951,1,0.82241775,0.82241775,0.82241775,0.9998,0.8144,0.8144,0.8144,0.9999,0.8314,0.8314,0.8314,0.9892,0.6952,0.6952,0.6952,0.9999,0.9029,0.9029,0.9029,0.9998,0.9039,0.9039,0.9039,1,0.7804,0.7804,0.7804,0.1835,0.842,0.842,0.842,0.0003,0.8176,0.8176,0.8176,0,0.3733,0.3733,0.3733,0.3951,1,0.3951,0.3951,0.82241775,1,0.82241775,0.82241775,0.8144,0.9998,0.8144,0.8144,0.8314,0.9999,0.8314,0.8314,0.6952,0.9892,0.6952,0.6952,0.9029,0.9999,0.9029,0.9029,0.9039,0.9998,0.9039,0.9039,0.7804,1,0.7804,0.7804,0.842,0.1835,0.842,0.842,0.8176,0.0003,0.8176,0.8176,0.3733,0,0.3733,0.3733,0,0.3951,0.3951,1,0.3951,0.82241775,0.82241775,1,0.82241775,0.8144,0.8144,0.9998,0.8144,0.8314,0.8314,0.9999,0.8314,0.6952,0.6952,0.9892,0.6952,0.9029,0.9029,0.9999,0.9029,0.9039,0.9039,0.9998,0.9039,0.7804,0.7804,1,0.7804,0.842,0.842,0.1835,0.842,0.8176,0.8176,0.0003,0.8176,0.3733,0.3733,0,0.3733,0,0,0.3951,0.3951,0.3951,1,0.82241775,0.82241775,0.82241775,1,0.8144,0.8144,0.8144,0.9998,0.8314,0.8314,0.8314,0.9999,0.6952,0.6952,0.6952,0.9892,0.9029,0.9029,0.9029,0.9999,0.9039,0.9039,0.9039,0.9998,0.7804,0.7804,0.7804,1,0.842,0.842,0.842,0.1835,0.8176,0.8176,0.8176,0.0003,0.3733,0.3733,0.3733,0,0,0,0,0.6375,0.9612,0.9612,0.9612,0.7931,0.8992,0.8992,0.8992,0.3321,0.8753,0.8753,0.8753,0.4517,0.8418,0.8418,0.8418,1,0.8932,0.8932,0.8932,0.9961,0.9868,0.9868,0.9868,1,0.9998,0.9998,0.9998,0.712,0.917,0.917,0.917,0.0001,0.6615,0.6615,0.6615,0.0001,0.2749,0.2749,0.2749,0,0,0,0,0,0,0,0,0.9612,0.6375,0.9612,0.9612,0.8992,0.7931,0.8992,0.8992,0.8753,0.3321,0.8753,0.8753,0.8418,0.4517,0.8418,0.8418,0.8932,1,0.8932,0.8932,0.9868,0.9961,0.9868,0.9868,0.9998,1,0.9998,0.9998,0.917,0.712,0.917,0.917,0.6615,0.0001,0.6615,0.6615,0.2749,0.0001,0.2749,0.2749,0,0,0,0,0,0,0,0,0,0.9612,0.9612,0.6375,0.9612,0.8992,0.8992,0.7931,0.8992,0.8753,0.8753,0.3321,0.8753,0.8418,0.8418,0.4517,0.8418,0.8932,0.8932,1,0.8932,0.9868,0.9868,0.9961,0.9868,0.9998,0.9998,1,0.9998,0.917,0.917,0.712,0.917,0.6615,0.6615,0.0001,0.6615,0.2749,0.2749,0.0001,0.2749,0,0,0,0,0,0,0,0,0,0,0.9612,0.9612,0.9612,0.6375,0.8992,0.8992,0.8992,0.7931,0.8753,0.8753,0.8753,0.3321,0.8418,0.8418,0.8418,0.4517,0.8932,0.8932,0.8932,1,0.9868,0.9868,0.9868,0.9961,0.9998,0.9998,0.9998,1,0.917,0.917,0.917,0.712,0.6615,0.6615,0.6615,0.0001,0.2749,0.2749,0.2749,0.0001,0,0,0,0,0,0,0,0,0,0,0]}}","3bp":"{\"format\":\"PyramidRanges43/1\",\"savedAt\":\"2026-12-25T07:30:00.000Z\",\"key\":\"r43_3bp\",\"note\":\"Pyramids Default Ranges\",\"range43\":{\"v\":1,\"id\":\"3a131ddeec52570605e64282bbefa9b0096e144d33e8ce0478e53a170d3a211f\",\"start\":\"3bp\",\"sizes\":[2.5,11.5],\"stackBB\":100,\"pot\":2300,\"stack\":8850,\"origin\":\"imported\",\"sourceName\":\"Pyramids Default Ranges\",\"name\":\"Pyramids Default Ranges\",\"ip\":[0.4859,0.4859,0.4859,0.4859,0.4859,0.4859,0,0,0,0,0,0,0,0,0.5093,0,0,0,0,0.5093,0.5093,0,0,0,0,0.5093,0.5093,0.5093,0.00301954,0,0,0,0.5871,0,0,0,0,0.00301954,0,0,0,0.5871,0,0,0.6032,0,0,0.00301954,0,0,0,0.5871,0,0.6032,0.6032,0,0,0,0.00301954,0,0,0,0.5871,0.6032,0.6032,0.6032,0.01929585,0,0,0,0.648,0,0,0,0.6107,0,0,0,0,0.01929585,0,0,0,0.648,0,0,0,0.6107,0,0,0.5523,0,0,0.01929585,0,0,0,0.648,0,0,0,0.6107,0,0.5523,0.5523,0,0,0,0.01929585,0,0,0,0.648,0,0,0,0.6107,0.5523,0.5523,0.5523,0,0,0,0,0.31354128,0,0,0,0.5795,0,0,0,0.7294,0,0,0,0,0,0,0,0,0.31354128,0,0,0,0.5795,0,0,0,0.7294,0,0,0.6241,0,0,0,0,0,0,0.31354128,0,0,0,0.5795,0,0,0,0.7294,0,0.6241,0.6241,0,0,0,0,0,0,0,0.31354128,0,0,0,0.5795,0,0,0,0.7294,0.6241,0.6241,0.6241,0,0,0,0,0,0,0,0,0.28894029,0,0,0,0.4486,0,0,0,0.7244,0,0,0,0,0,0,0,0,0,0,0,0,0.28894029,0,0,0,0.4486,0,0,0,0.7244,0,0,0.6196,0,0,0,0,0,0,0,0,0,0,0.28894029,0,0,0,0.4486,0,0,0,0.7244,0,0.6196,0.6196,0,0,0,0,0,0,0,0,0,0,0,0.28894029,0,0,0,0.4486,0,0,0,0.7244,0.6196,0.6196,0.6196,0,0,0,0,0,0,0,0,0.00009957,0,0,0,0.38756124,0,0,0,0.4278,0,0,0,0.8888,0,0,0,0,0,0,0,0,0,0,0,0,0.00009957,0,0,0,0.38756124,0,0,0,0.4278,0,0,0,0.8888,0,0,0.65712384,0,0,0,0,0,0,0,0,0,0,0.00009957,0,0,0,0.38756124,0,0,0,0.4278,0,0,0,0.8888,0,0.65712384,0.65712384,0,0,0,0,0,0,0,0,0,0,0,0.00009957,0,0,0,0.38756124,0,0,0,0.4278,0,0,0,0.8888,0.65712384,0.65712384,0.65712384,0,0,0,0,0,0,0,0,0,0,0,0,0.00006073,0,0,0,0.5893,0,0,0,0.3652,0,0,0,0.9965,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.00006073,0,0,0,0.5893,0,0,0,0.3652,0,0,0,0.9965,0,0,0.76757166,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.00006073,0,0,0,0.5893,0,0,0,0.3652,0,0,0,0.9965,0,0.76757166,0.76757166,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.00006073,0,0,0,0.5893,0,0,0,0.3652,0,0,0,0.9965,0.76757166,0.76757166,0.76757166,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.0709374,0,0,0,0.3782,0,0,0,0.6724,0,0,0,0.9999,0.16167612,0.16167612,0.16167612,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.0709374,0,0,0,0.3782,0,0,0,0.6724,0,0,0.16167612,0.9999,0.16167612,0.16167612,0.45454613,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.0709374,0,0,0,0.3782,0,0,0,0.6724,0,0.16167612,0.16167612,0.9999,0.16167612,0.45454613,0.45454613,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.0709374,0,0,0,0.3782,0,0,0,0.6724,0.16167612,0.16167612,0.16167612,0.9999,0.45454613,0.45454613,0.45454613,0,0,0,0,0,0,0,0,0.0002862,0,0,0,0.03117912,0,0,0,0.18082944,0,0,0,0.2646,0,0,0,0.4019,0,0,0,0.985,0,0,0,0.9994,0.45175171,0.45175171,0.45175171,0,0,0,0,0,0,0,0,0,0.0002862,0,0,0,0.03117912,0,0,0,0.18082944,0,0,0,0.2646,0,0,0,0.4019,0,0,0,0.985,0,0,0.45175171,0.9994,0.45175171,0.45175171,0.21992541,0,0,0,0,0,0,0,0,0,0,0.0002862,0,0,0,0.03117912,0,0,0,0.18082944,0,0,0,0.2646,0,0,0,0.4019,0,0,0,0.985,0,0.45175171,0.45175171,0.9994,0.45175171,0.21992541,0.21992541,0,0,0,0,0,0,0,0,0,0,0,0.0002862,0,0,0,0.03117912,0,0,0,0.18082944,0,0,0,0.2646,0,0,0,0.4019,0,0,0,0.985,0.45175171,0.45175171,0.45175171,0.9994,0.21992541,0.21992541,0.21992541,0.10790568949,0,0,0,0.123931831944,0,0,0,0.15547083,0,0,0,0.43033221,0,0,0,0.1720548,0,0,0,0.42304932,0,0,0,0.3715,0,0,0,0.5682,0,0,0,0.9997,0.34646476,0.34646476,0.34646476,0.9994,0.33907508,0.33907508,0.33907508,0,0.10790568949,0,0,0,0.123931831944,0,0,0,0.15547083,0,0,0,0.43033221,0,0,0,0.1720548,0,0,0,0.42304932,0,0,0,0.3715,0,0,0,0.5682,0,0,0.34646476,0.9997,0.34646476,0.34646476,0.33907508,0.9994,0.33907508,0.33907508,0.0008596,0,0,0.10790568949,0,0,0,0.123931831944,0,0,0,0.15547083,0,0,0,0.43033221,0,0,0,0.1720548,0,0,0,0.42304932,0,0,0,0.3715,0,0,0,0.5682,0,0.34646476,0.34646476,0.9997,0.34646476,0.33907508,0.33907508,0.9994,0.33907508,0.0008596,0.0008596,0,0,0,0.10790568949,0,0,0,0.123931831944,0,0,0,0.15547083,0,0,0,0.43033221,0,0,0,0.1720548,0,0,0,0.42304932,0,0,0,0.3715,0,0,0,0.5682,0.34646476,0.34646476,0.34646476,0.9997,0.33907508,0.33907508,0.33907508,0.9994,0.0008596,0.0008596,0.0008596,0.08974384,0,0,0,0.12699310861,0,0,0,0.21612709,0,0,0,0.47000716,0,0,0,0.6210893,0,0,0,0.6031,0,0,0,0.5547,0,0,0,0.99,0.00007764,0.00007764,0.00007764,0.9999,0.41829594,0.41829594,0.41829594,0.9996,0.55202210852,0.55202210852,0.55202210852,0.9993,0.67898014,0.67898014,0.67898014,0,0.08974384,0,0,0,0.12699310861,0,0,0,0.21612709,0,0,0,0.47000716,0,0,0,0.6210893,0,0,0,0.6031,0,0,0,0.5547,0,0,0.00007764,0.99,0.00007764,0.00007764,0.41829594,0.9999,0.41829594,0.41829594,0.55202210852,0.9996,0.55202210852,0.55202210852,0.67898014,0.9993,0.67898014,0.67898014,0.00036684,0,0,0.08974384,0,0,0,0.12699310861,0,0,0,0.21612709,0,0,0,0.47000716,0,0,0,0.6210893,0,0,0,0.6031,0,0,0,0.5547,0,0.00007764,0.00007764,0.99,0.00007764,0.41829594,0.41829594,0.9999,0.41829594,0.55202210852,0.55202210852,0.9996,0.55202210852,0.67898014,0.67898014,0.9993,0.67898014,0.00036684,0.00036684,0,0,0,0.08974384,0,0,0,0.12699310861,0,0,0,0.21612709,0,0,0,0.47000716,0,0,0,0.6210893,0,0,0,0.6031,0,0,0,0.5547,0.00007764,0.00007764,0.00007764,0.99,0.41829594,0.41829594,0.41829594,0.9999,0.55202210852,0.55202210852,0.55202210852,0.9996,0.67898014,0.67898014,0.67898014,0.9993,0.00036684,0.00036684,0.00036684,0.1031,0,0,0,0.4097,0,0,0,0.8785,0,0,0,0.993,0,0,0,0.5268,0,0,0,0.8701,0,0,0,0.9996,0,0,0,0.9978,0.10193825,0.10193825,0.10193825,0.9967,0.3608352,0.3608352,0.3608352,0.9994,0.52178055,0.52178055,0.52178055,0.99930006,0.66588452,0.66588452,0.66588452,0,0,0,0,0,0.1031,0,0,0,0.4097,0,0,0,0.8785,0,0,0,0.993,0,0,0,0.5268,0,0,0,0.8701,0,0,0,0.9996,0,0,0.10193825,0.9978,0.10193825,0.10193825,0.3608352,0.9967,0.3608352,0.3608352,0.52178055,0.9994,0.52178055,0.52178055,0.66588452,0.99930006,0.66588452,0.66588452,0,0,0,0,0.1239465,0,0,0.1031,0,0,0,0.4097,0,0,0,0.8785,0,0,0,0.993,0,0,0,0.5268,0,0,0,0.8701,0,0,0,0.9996,0,0.10193825,0.10193825,0.9978,0.10193825,0.3608352,0.3608352,0.9967,0.3608352,0.52178055,0.52178055,0.9994,0.52178055,0.66588452,0.66588452,0.99930006,0.66588452,0,0,0,0,0.1239465,0.1239465,0,0,0,0.1031,0,0,0,0.4097,0,0,0,0.8785,0,0,0,0.993,0,0,0,0.5268,0,0,0,0.8701,0,0,0,0.9996,0.10193825,0.10193825,0.10193825,0.9978,0.3608352,0.3608352,0.3608352,0.9967,0.52178055,0.52178055,0.52178055,0.9994,0.66588452,0.66588452,0.66588452,0.99930006,0,0,0,0,0.1239465,0.1239465,0.1239465],\"oop\":[0,0,0,0,0,0,0.2479,0,0,0,0,0.2479,0,0,0,0,0,0.2479,0,0,0,0,0,0,0.2479,0,0,0,0,0,0,0,0.1575,0,0,0,0,0,0,0,0,0.1575,0,0,0,0,0,0,0,0,0,0.1575,0,0,0,0,0,0,0,0,0,0,0.1575,0,0,0,0.0642,0,0,0,0.2291,0,0,0,0.9999,0.0108,0.0108,0.0108,0,0.0642,0,0,0,0.2291,0,0,0.0108,0.9999,0.0108,0.0108,0.0522,0,0,0.0642,0,0,0,0.2291,0,0.0108,0.0108,0.9999,0.0108,0.0522,0.0522,0,0,0,0.0642,0,0,0,0.2291,0.0108,0.0108,0.0108,0.9999,0.0522,0.0522,0.0522,0.1246,0,0,0,0.0203,0,0,0,0.48,0,0,0,0.9947,0.0102,0.0102,0.0102,0,0.1246,0,0,0,0.0203,0,0,0,0.48,0,0,0.0102,0.9947,0.0102,0.0102,0.2486,0,0,0.1246,0,0,0,0.0203,0,0,0,0.48,0,0.0102,0.0102,0.9947,0.0102,0.2486,0.2486,0,0,0,0.1246,0,0,0,0.0203,0,0,0,0.48,0.0102,0.0102,0.0102,0.9947,0.2486,0.2486,0.2486,0.0004,0,0,0,0.19368063,0,0,0,0.07259274,0,0,0,0.9583,0.0026,0.0026,0.0026,0.9997,0.0001,0.0001,0.0001,0,0.0004,0,0,0,0.19368063,0,0,0,0.07259274,0,0,0.0026,0.9583,0.0026,0.0026,0.0001,0.9997,0.0001,0.0001,0.2959,0,0,0.0004,0,0,0,0.19368063,0,0,0,0.07259274,0,0.0026,0.0026,0.9583,0.0026,0.0001,0.0001,0.9997,0.0001,0.2959,0.2959,0,0,0,0.0004,0,0,0,0.19368063,0,0,0,0.07259274,0.0026,0.0026,0.0026,0.9583,0.0001,0.0001,0.0001,0.9997,0.2959,0.2959,0.2959,0.0740074,0,0,0,0.0273,0,0,0,0.2437,0,0,0,0.0869,0,0,0,0.9687,0.0583,0.0583,0.0583,0.9994,0.0001,0.0001,0.0001,0,0.0740074,0,0,0,0.0273,0,0,0,0.2437,0,0,0,0.0869,0,0,0.0583,0.9687,0.0583,0.0583,0.0001,0.9994,0.0001,0.0001,0.3418,0,0,0.0740074,0,0,0,0.0273,0,0,0,0.2437,0,0,0,0.0869,0,0.0583,0.0583,0.9687,0.0583,0.0001,0.0001,0.9994,0.0001,0.3418,0.3418,0,0,0,0.0740074,0,0,0,0.0273,0,0,0,0.2437,0,0,0,0.0869,0.0583,0.0583,0.0583,0.9687,0.0001,0.0001,0.0001,0.9994,0.3418,0.3418,0.3418,0.0816,0,0,0,0.0265,0,0,0,0.0101,0,0,0,0.3168,0,0,0,0.8254,0.0506,0.0506,0.0506,0.5795,0.2082,0.2082,0.2082,0.974,0.0337,0.0337,0.0337,0,0.0816,0,0,0,0.0265,0,0,0,0.0101,0,0,0,0.3168,0,0,0.0506,0.8254,0.0506,0.0506,0.2082,0.5795,0.2082,0.2082,0.0337,0.974,0.0337,0.0337,0.9039,0,0,0.0816,0,0,0,0.0265,0,0,0,0.0101,0,0,0,0.3168,0,0.0506,0.0506,0.8254,0.0506,0.2082,0.2082,0.5795,0.2082,0.0337,0.0337,0.974,0.0337,0.9039,0.9039,0,0,0,0.0816,0,0,0,0.0265,0,0,0,0.0101,0,0,0,0.3168,0.0506,0.0506,0.0506,0.8254,0.2082,0.2082,0.2082,0.5795,0.0337,0.0337,0.0337,0.974,0.9039,0.9039,0.9039,0.009,0,0,0,0.0236,0,0,0,0.1553,0,0,0,0.0108,0,0,0,0.462,0.0014,0.0014,0.0014,0.2562,0.2928,0.2928,0.2928,0.264,0.2747,0.2747,0.2747,0.2803,0.2225,0.2225,0.2225,0,0.009,0,0,0,0.0236,0,0,0,0.1553,0,0,0,0.0108,0,0,0.0014,0.462,0.0014,0.0014,0.2928,0.2562,0.2928,0.2928,0.2747,0.264,0.2747,0.2747,0.2225,0.2803,0.2225,0.2225,0.9996,0,0,0.009,0,0,0,0.0236,0,0,0,0.1553,0,0,0,0.0108,0,0.0014,0.0014,0.462,0.0014,0.2928,0.2928,0.2562,0.2928,0.2747,0.2747,0.264,0.2747,0.2225,0.2225,0.2803,0.2225,0.9996,0.9996,0,0,0,0.009,0,0,0,0.0236,0,0,0,0.1553,0,0,0,0.0108,0.0014,0.0014,0.0014,0.462,0.2928,0.2928,0.2928,0.2562,0.2747,0.2747,0.2747,0.264,0.2225,0.2225,0.2225,0.2803,0.9996,0.9996,0.9996,0.0251,0,0,0,0.0032,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.012,0.2514,0.2514,0.2514,0.0007,0.2584,0.2584,0.2584,0,0.2568,0.2568,0.2568,0.3591,0.1027,0.1027,0.1027,0,0.0251,0,0,0,0.0032,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.2514,0.012,0.2514,0.2514,0.2584,0.0007,0.2584,0.2584,0.2568,0,0.2568,0.2568,0.1027,0.3591,0.1027,0.1027,1,0,0,0.0251,0,0,0,0.0032,0,0,0,0,0,0,0,0,0,0,0,0,0,0.2514,0.2514,0.012,0.2514,0.2584,0.2584,0.0007,0.2584,0.2568,0.2568,0,0.2568,0.1027,0.1027,0.3591,0.1027,1,1,0,0,0,0.0251,0,0,0,0.0032,0,0,0,0,0,0,0,0,0,0,0,0,0.2514,0.2514,0.2514,0.012,0.2584,0.2584,0.2584,0.0007,0.2568,0.2568,0.2568,0,0.1027,0.1027,0.1027,0.3591,1,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0.12371237,0.12371237,0.12371237,0,0.2104,0.2104,0.2104,0,0.0997,0.0997,0.0997,0,0.1899,0.1899,0.1899,0.029,0.1332,0.1332,0.1332,0.4904,0.1042,0.1042,0.1042,0.9993,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.12371237,0,0.12371237,0.12371237,0.2104,0,0.2104,0.2104,0.0997,0,0.0997,0.0997,0.1899,0,0.1899,0.1899,0.1332,0.029,0.1332,0.1332,0.1042,0.4904,0.1042,0.1042,0,0.9993,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0.12371237,0.12371237,0,0.12371237,0.2104,0.2104,0,0.2104,0.0997,0.0997,0,0.0997,0.1899,0.1899,0,0.1899,0.1332,0.1332,0.029,0.1332,0.1042,0.1042,0.4904,0.1042,0,0,0.9993,0,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0.12371237,0.12371237,0.12371237,0,0.2104,0.2104,0.2104,0,0.0997,0.0997,0.0997,0,0.1899,0.1899,0.1899,0,0.1332,0.1332,0.1332,0.029,0.1042,0.1042,0.1042,0.4904,0,0,0,0.9993,1,1,1,0,0.0385,0.0385,0.0385,0,0.17728227,0.17728227,0.17728227,0.0002,0.1856,0.1856,0.1856,0.0001,0.1686,0.1686,0.1686,0.0108,0.3048,0.3048,0.3048,0.0001,0.0971,0.0971,0.0971,0.0002,0.0961,0.0961,0.0961,0,0.2196,0.2196,0.2196,0.8165,0.158,0.158,0.158,0.9997,0.1824,0.1824,0.1824,1,0.6267,0.6267,0.6267,0.0385,0,0.0385,0.0385,0.17728227,0,0.17728227,0.17728227,0.1856,0.0002,0.1856,0.1856,0.1686,0.0001,0.1686,0.1686,0.3048,0.0108,0.3048,0.3048,0.0971,0.0001,0.0971,0.0971,0.0961,0.0002,0.0961,0.0961,0.2196,0,0.2196,0.2196,0.158,0.8165,0.158,0.158,0.1824,0.9997,0.1824,0.1824,0.6267,1,0.6267,0.6267,1,0.0385,0.0385,0,0.0385,0.17728227,0.17728227,0,0.17728227,0.1856,0.1856,0.0002,0.1856,0.1686,0.1686,0.0001,0.1686,0.3048,0.3048,0.0108,0.3048,0.0971,0.0971,0.0001,0.0971,0.0961,0.0961,0.0002,0.0961,0.2196,0.2196,0,0.2196,0.158,0.158,0.8165,0.158,0.1824,0.1824,0.9997,0.1824,0.6267,0.6267,1,0.6267,1,1,0.0385,0.0385,0.0385,0,0.17728227,0.17728227,0.17728227,0,0.1856,0.1856,0.1856,0.0002,0.1686,0.1686,0.1686,0.0001,0.3048,0.3048,0.3048,0.0108,0.0971,0.0971,0.0971,0.0001,0.0961,0.0961,0.0961,0.0002,0.2196,0.2196,0.2196,0,0.158,0.158,0.158,0.8165,0.1824,0.1824,0.1824,0.9997,0.6267,0.6267,0.6267,1,1,1,1,0.3625,0.0388,0.0388,0.0388,0.2069,0.1008,0.1008,0.1008,0.6679,0.1247,0.1247,0.1247,0.5483,0.1582,0.1582,0.1582,0,0.1068,0.1068,0.1068,0.0039,0.0132,0.0132,0.0132,0,0.0002,0.0002,0.0002,0.288,0.083,0.083,0.083,0.9999,0.3385,0.3385,0.3385,0.9999,0.7251,0.7251,0.7251,1,0.9999,0.9999,0.9999,1,0.9996,0.9996,0.9996,0.0388,0.3625,0.0388,0.0388,0.1008,0.2069,0.1008,0.1008,0.1247,0.6679,0.1247,0.1247,0.1582,0.5483,0.1582,0.1582,0.1068,0,0.1068,0.1068,0.0132,0.0039,0.0132,0.0132,0.0002,0,0.0002,0.0002,0.083,0.288,0.083,0.083,0.3385,0.9999,0.3385,0.3385,0.7251,0.9999,0.7251,0.7251,0.9999,1,0.9999,0.9999,0.9996,1,0.9996,0.9996,1,0.0388,0.0388,0.3625,0.0388,0.1008,0.1008,0.2069,0.1008,0.1247,0.1247,0.6679,0.1247,0.1582,0.1582,0.5483,0.1582,0.1068,0.1068,0,0.1068,0.0132,0.0132,0.0039,0.0132,0.0002,0.0002,0,0.0002,0.083,0.083,0.288,0.083,0.3385,0.3385,0.9999,0.3385,0.7251,0.7251,0.9999,0.7251,0.9999,0.9999,1,0.9999,0.9996,0.9996,1,0.9996,1,1,0.0388,0.0388,0.0388,0.3625,0.1008,0.1008,0.1008,0.2069,0.1247,0.1247,0.1247,0.6679,0.1582,0.1582,0.1582,0.5483,0.1068,0.1068,0.1068,0,0.0132,0.0132,0.0132,0.0039,0.0002,0.0002,0.0002,0,0.083,0.083,0.083,0.288,0.3385,0.3385,0.3385,0.9999,0.7251,0.7251,0.7251,0.9999,0.9999,0.9999,0.9999,1,0.9996,0.9996,0.9996,1,1,1,1]}}","4bp":"{\"format\":\"PyramidRanges43/1\",\"savedAt\":\"2026-12-25T07:30:00.000Z\",\"key\":\"r43_4bp\",\"note\":\"Pyramids Default Ranges\",\"range43\":{\"v\":1,\"id\":\"d94703720e7776792f51342f364f45937c2411a8ecbe67f53f8824d26cbef7fe\",\"start\":\"4bp\",\"sizes\":[2.5,11.5,26],\"stackBB\":100,\"pot\":5200,\"stack\":7400,\"origin\":\"imported\",\"sourceName\":\"Pyramids Default Ranges\",\"name\":\"Pyramids Default Ranges\",\"ip\":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.06448365,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.06448365,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.06448365,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.06448365,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.15878055,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.15878055,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.15878055,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.15878055,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.0009957,0,0,0,0,0,0,0,0,0,0,0,0,0.00334866,0.00334866,0.00334866,0,0,0,0,0,0,0,0,0,0.0009957,0,0,0,0,0,0,0,0,0,0,0.00334866,0,0.00334866,0.00334866,0.03407616,0,0,0,0,0,0,0,0,0,0,0.0009957,0,0,0,0,0,0,0,0,0,0.00334866,0.00334866,0,0.00334866,0.03407616,0.03407616,0,0,0,0,0,0,0,0,0,0,0,0.0009957,0,0,0,0,0,0,0,0,0.00334866,0.00334866,0.00334866,0,0.03407616,0.03407616,0.03407616,0,0,0,0,0,0,0,0,0,0,0,0,0.00898804,0,0,0,0,0,0,0,0,0,0,0,0,0.02279028,0.02279028,0.02279028,0,0,0,0,0,0,0,0,0,0,0,0,0,0.00898804,0,0,0,0,0,0,0,0,0,0,0.02279028,0,0.02279028,0.02279028,0.07572834,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.00898804,0,0,0,0,0,0,0,0,0,0.02279028,0.02279028,0,0.02279028,0.07572834,0.07572834,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.00898804,0,0,0,0,0,0,0,0,0.02279028,0.02279028,0.02279028,0,0.07572834,0.07572834,0.07572834,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.02455305,0,0,0,0,0,0,0,0,0,0,0,0,0.10241034,0.10241034,0.10241034,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.02455305,0,0,0,0,0,0,0,0,0,0,0.10241034,0,0.10241034,0.10241034,0.42755387,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.02455305,0,0,0,0,0,0,0,0,0,0.10241034,0.10241034,0,0.10241034,0.42755387,0.42755387,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.02455305,0,0,0,0,0,0,0,0,0.10241034,0.10241034,0.10241034,0,0.42755387,0.42755387,0.42755387,0,0,0,0,0.00158661,0,0,0,0.0552843,0,0,0,0.17421915,0,0,0,0.13235904,0,0,0,0,0,0,0,0,0,0,0,0,0.01204016,0.01204016,0.01204016,0,0.05634829,0.05634829,0.05634829,0,0,0,0,0,0.00158661,0,0,0,0.0552843,0,0,0,0.17421915,0,0,0,0.13235904,0,0,0,0,0,0,0,0,0,0,0.01204016,0,0.01204016,0.01204016,0.05634829,0,0.05634829,0.05634829,0.66437459,0,0,0,0,0,0,0.00158661,0,0,0,0.0552843,0,0,0,0.17421915,0,0,0,0.13235904,0,0,0,0,0,0,0,0,0,0.01204016,0.01204016,0,0.01204016,0.05634829,0.05634829,0,0.05634829,0.66437459,0.66437459,0,0,0,0,0,0,0,0.00158661,0,0,0,0.0552843,0,0,0,0.17421915,0,0,0,0.13235904,0,0,0,0,0,0,0,0,0.01204016,0.01204016,0.01204016,0,0.05634829,0.05634829,0.05634829,0,0.66437459,0.66437459,0.66437459,0.024304570214,0,0,0,0.108332672184,0,0,0,0.31042917,0,0,0,0.05476779,0,0,0,0.1839452,0,0,0,0.00055068,0,0,0,0,0,0,0,0,0,0,0,0,0.11678201,0.11678201,0.11678201,0,0.20654204,0.20654204,0.20654204,0,0.024304570214,0,0,0,0.108332672184,0,0,0,0.31042917,0,0,0,0.05476779,0,0,0,0.1839452,0,0,0,0.00055068,0,0,0,0,0,0,0,0,0,0,0.11678201,0,0.11678201,0.11678201,0.20654204,0,0.20654204,0.20654204,0.8587404,0,0,0.024304570214,0,0,0,0.108332672184,0,0,0,0.31042917,0,0,0,0.05476779,0,0,0,0.1839452,0,0,0,0.00055068,0,0,0,0,0,0,0,0,0,0.11678201,0.11678201,0,0.11678201,0.20654204,0.20654204,0,0.20654204,0.8587404,0.8587404,0,0,0,0.024304570214,0,0,0,0.108332672184,0,0,0,0.31042917,0,0,0,0.05476779,0,0,0,0.1839452,0,0,0,0.00055068,0,0,0,0,0,0,0,0,0.11678201,0.11678201,0.11678201,0,0.20654204,0.20654204,0.20654204,0,0.8587404,0.8587404,0.8587404,0.11165616,0,0,0,0.011179262771,0,0,0,0.09897291,0,0,0,0.00179284,0,0,0,0.0003107,0,0,0,0,0,0,0,0,0,0,0,0,0.00007764,0.00007764,0.00007764,0,0.14750406,0.14750406,0.14750406,0,0.12444429036,0.12444429036,0.12444429036,0,0.00671986,0.00671986,0.00671986,0,0.11165616,0,0,0,0.011179262771,0,0,0,0.09897291,0,0,0,0.00179284,0,0,0,0.0003107,0,0,0,0,0,0,0,0,0,0,0.00007764,0,0.00007764,0.00007764,0.14750406,0,0.14750406,0.14750406,0.12444429036,0,0.12444429036,0.12444429036,0.00671986,0,0.00671986,0.00671986,0.91673316,0,0,0.11165616,0,0,0,0.011179262771,0,0,0,0.09897291,0,0,0,0.00179284,0,0,0,0.0003107,0,0,0,0,0,0,0,0,0,0.00007764,0.00007764,0,0.00007764,0.14750406,0.14750406,0,0.14750406,0.12444429036,0.12444429036,0,0.12444429036,0.00671986,0.00671986,0,0.00671986,0.91673316,0.91673316,0,0,0,0.11165616,0,0,0,0.011179262771,0,0,0,0.09897291,0,0,0,0.00179284,0,0,0,0.0003107,0,0,0,0,0,0,0,0,0.00007764,0.00007764,0.00007764,0,0.14750406,0.14750406,0.14750406,0,0.12444429036,0.12444429036,0.12444429036,0,0.00671986,0.00671986,0.00671986,0,0.91673316,0.91673316,0.91673316,0,0,0,0,0,0,0,0,0,0.0417077,0.0417077,0.0417077,0,0.2260423674,0.2260423674,0.2260423674,0,0.00058428,0.00058428,0.00058428,0,0.0514554,0.0514554,0.0514554,0,0.12427302784,0.12427302784,0.12427302784,0,0.21633881,0.21633881,0.21633881,0,0.2419839,0.2419839,0.2419839,0,0.13859073,0.13859073,0.13859073,0.00059994,0.19059481,0.19059481,0.19059481,1,0.7530211,0.7530211,0.7530211,0,0,0,0,0,0,0,0,0.0417077,0,0.0417077,0.0417077,0.2260423674,0,0.2260423674,0.2260423674,0.00058428,0,0.00058428,0.00058428,0.0514554,0,0.0514554,0.0514554,0.12427302784,0,0.12427302784,0.12427302784,0.21633881,0,0.21633881,0.21633881,0.2419839,0,0.2419839,0.2419839,0.13859073,0,0.13859073,0.13859073,0.19059481,0.00059994,0.19059481,0.19059481,0.7530211,1,0.7530211,0.7530211,0.7458535,0,0,0,0,0,0,0,0,0.0417077,0.0417077,0,0.0417077,0.2260423674,0.2260423674,0,0.2260423674,0.00058428,0.00058428,0,0.00058428,0.0514554,0.0514554,0,0.0514554,0.12427302784,0.12427302784,0,0.12427302784,0.21633881,0.21633881,0,0.21633881,0.2419839,0.2419839,0,0.2419839,0.13859073,0.13859073,0,0.13859073,0.19059481,0.19059481,0.00059994,0.19059481,0.7530211,0.7530211,1,0.7530211,0.7458535,0.7458535,0,0,0,0,0,0,0,0,0.0417077,0.0417077,0.0417077,0,0.2260423674,0.2260423674,0.2260423674,0,0.00058428,0.00058428,0.00058428,0,0.0514554,0.0514554,0.0514554,0,0.12427302784,0.12427302784,0.12427302784,0,0.21633881,0.21633881,0.21633881,0,0.2419839,0.2419839,0.2419839,0,0.13859073,0.13859073,0.13859073,0,0.19059481,0.19059481,0.19059481,0.00059994,0.7530211,0.7530211,0.7530211,1,0.7458535,0.7458535,0.7458535],\"oop\":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.00057275,0,0,0,0.99960003,0,0,0,0,0,0,0,0,0.00057275,0,0,0,0.99960003,0,0,0,0,0,0,0,0,0,0.00057275,0,0,0,0.99960003,0,0,0,0,0,0,0,0,0,0,0.00057275,0,0,0,0.99960003,0,0,0,0,0,0,0,0,0,0,0,0.413808,0,0,0,0.9947,0,0,0,0,0,0,0,0,0,0,0,0,0.413808,0,0,0,0.9947,0,0,0.1301421,0,0,0,0,0,0,0,0,0,0,0.413808,0,0,0,0.9947,0,0.1301421,0.1301421,0,0,0,0,0,0,0,0,0,0,0,0.413808,0,0,0,0.9947,0.1301421,0.1301421,0.1301421,0,0,0,0,0,0,0,0,0.00000726,0,0,0,0.01907017,0,0,0,0.9997,0,0,0,0,0,0,0,0,0,0,0,0,0.00000726,0,0,0,0.01907017,0,0,0,0.9997,0,0,0,0,0,0,0,0,0,0,0,0,0,0.00000726,0,0,0,0.01907017,0,0,0,0.9997,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.00000726,0,0,0,0.01907017,0,0,0,0.9997,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.2402376,0,0,0,0.9994,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.2402376,0,0,0,0.9994,0,0,0.15370746,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.2402376,0,0,0,0.9994,0,0.15370746,0.15370746,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.2402376,0,0,0,0.9994,0.15370746,0.15370746,0.15370746,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.00016508,0,0,0,0.1542629,0,0,0,0.943319,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.00016508,0,0,0,0.1542629,0,0,0,0.943319,0,0,0.50961882,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.00016508,0,0,0,0.1542629,0,0,0,0.943319,0,0.50961882,0.50961882,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.00016508,0,0,0,0.1542629,0,0,0,0.943319,0.50961882,0.50961882,0.50961882,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.0047784,0,0,0,0.27612353,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.0047784,0,0,0,0.27612353,0,0,0.47301072,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.0047784,0,0,0,0.27612353,0,0.47301072,0.47301072,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.0047784,0,0,0,0.27612353,0.47301072,0.47301072,0.47301072,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.0000024,0,0,0,0.00000721,0,0,0,0,0,0,0,0.3591,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.0000024,0,0,0,0.00000721,0,0,0,0,0,0,0,0.3591,0,0,0.1692,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.0000024,0,0,0,0.00000721,0,0,0,0,0,0,0,0.3591,0,0.1692,0.1692,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.0000024,0,0,0,0.00000721,0,0,0,0,0,0,0,0.3591,0.1692,0.1692,0.1692,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.029,0,0,0,0.49035096,0,0,0,0.99920007,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.029,0,0,0,0.49035096,0,0,0,0.99920007,0,0,0.0639,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.029,0,0,0,0.49035096,0,0,0,0.99920007,0,0.0639,0.0639,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.029,0,0,0,0.49035096,0,0,0,0.99920007,0.0639,0.0639,0.0639,0,0,0,0,0,0,0,0,0.00012792,0,0,0,0.00000193,0,0,0,0.01072116,0,0,0,0.00009596,0,0,0,0.000175342464,0,0,0,0,0,0,0,0.8165,0,0,0,0.9997,0.00003648,0.00003648,0.00003648,0.8617,0.35853507,0.35853507,0.35853507,0,0,0,0,0,0,0,0,0,0.00012792,0,0,0,0.00000193,0,0,0,0.01072116,0,0,0,0.00009596,0,0,0,0.000175342464,0,0,0,0,0,0,0,0.8165,0,0,0.00003648,0.9997,0.00003648,0.00003648,0.35853507,0.8617,0.35853507,0.35853507,0.0037,0,0,0,0,0,0,0,0,0,0,0.00012792,0,0,0,0.00000193,0,0,0,0.01072116,0,0,0,0.00009596,0,0,0,0.000175342464,0,0,0,0,0,0,0,0.8165,0,0.00003648,0.00003648,0.9997,0.00003648,0.35853507,0.35853507,0.8617,0.35853507,0.0037,0.0037,0,0,0,0,0,0,0,0,0,0,0,0.00012792,0,0,0,0.00000193,0,0,0,0.01072116,0,0,0,0.00009596,0,0,0,0.000175342464,0,0,0,0,0,0,0,0.8165,0.00003648,0.00003648,0.00003648,0.9997,0.35853507,0.35853507,0.35853507,0.8617,0.0037,0.0037,0.0037,0.275907398888,0,0,0,0.01975895,0,0,0,0.2107013746,0,0,0,0.15483992,0,0,0,0,0,0,0,0.00383097,0,0,0,0,0,0,0,0.288,0,0,0,0.9999,0,0,0,0.9999,0.25240731,0.25240731,0.25240731,0.9965,0.5039496,0.5039496,0.5039496,0,0,0,0,0,0.275907398888,0,0,0,0.01975895,0,0,0,0.2107013746,0,0,0,0.15483992,0,0,0,0,0,0,0,0.00383097,0,0,0,0,0,0,0,0.288,0,0,0,0.9999,0,0,0.25240731,0.9999,0.25240731,0.25240731,0.5039496,0.9965,0.5039496,0.5039496,0,0,0,0,1,0,0,0.275907398888,0,0,0,0.01975895,0,0,0,0.2107013746,0,0,0,0.15483992,0,0,0,0,0,0,0,0.00383097,0,0,0,0,0,0,0,0.288,0,0,0,0.9999,0,0.25240731,0.25240731,0.9999,0.25240731,0.5039496,0.5039496,0.9965,0.5039496,0,0,0,0,1,1,0,0,0,0.275907398888,0,0,0,0.01975895,0,0,0,0.2107013746,0,0,0,0.15483992,0,0,0,0,0,0,0,0.00383097,0,0,0,0,0,0,0,0.288,0,0,0,0.9999,0.25240731,0.25240731,0.25240731,0.9999,0.5039496,0.5039496,0.5039496,0.9965,0,0,0,0,1,1,1]}}","limp_check":"{\"format\":\"PyramidRanges43/1\",\"savedAt\":\"2026-12-25T07:30:00.000Z\",\"key\":\"r43_limp_check\",\"note\":\"Pyramids Default Ranges\",\"range43\":{\"v\":1,\"id\":\"ca6fe35e5654b0a6d5e5787d9c43a012621a489056033b990c4a58639722b986\",\"start\":\"limp_check\",\"sizes\":[],\"stackBB\":100,\"pot\":200,\"stack\":9900,\"origin\":\"imported\",\"sourceName\":\"Pyramids Default Ranges\",\"name\":\"Pyramids Default Ranges\",\"ip\":[0.5141,0.5141,0.5141,0.5141,0.5141,0.5141,0.0003,0,0,0,0,0.0003,0,0,0.4907,0,0,0.0003,0,0.4907,0.4907,0,0,0,0.0003,0.4907,0.4907,0.4907,0.1118,0.0146,0.0146,0.0146,0.4129,0.4587,0.4587,0.4587,0.0146,0.1118,0.0146,0.0146,0.4587,0.4129,0.4587,0.4587,0.3968,0.0146,0.0146,0.1118,0.0146,0.4587,0.4587,0.4129,0.4587,0.3968,0.3968,0.0146,0.0146,0.0146,0.1118,0.4587,0.4587,0.4587,0.4129,0.3968,0.3968,0.3968,0.2433,0.9995,0.9995,0.9995,0.352,0.2477,0.2477,0.2477,0.3893,0.1514,0.1514,0.1514,0.9995,0.2433,0.9995,0.9995,0.2477,0.352,0.2477,0.2477,0.1514,0.3893,0.1514,0.1514,0.4477,0.9995,0.9995,0.2433,0.9995,0.2477,0.2477,0.352,0.2477,0.1514,0.1514,0.3893,0.1514,0.4477,0.4477,0.9995,0.9995,0.9995,0.2433,0.2477,0.2477,0.2477,0.352,0.1514,0.1514,0.1514,0.3893,0.4477,0.4477,0.4477,0.2496,0,0,0,0.4417,0.9874,0.9874,0.9874,0.4205,0.3192,0.3192,0.3192,0.2706,0.1303,0.1303,0.1303,0,0.2496,0,0,0.9874,0.4417,0.9874,0.9874,0.3192,0.4205,0.3192,0.3192,0.1303,0.2706,0.1303,0.1303,0.3759,0,0,0.2496,0,0.9874,0.9874,0.4417,0.9874,0.3192,0.3192,0.4205,0.3192,0.1303,0.1303,0.2706,0.1303,0.3759,0.3759,0,0,0,0.2496,0.9874,0.9874,0.9874,0.4417,0.3192,0.3192,0.3192,0.4205,0.1303,0.1303,0.1303,0.2706,0.3759,0.3759,0.3759,0.8385,0,0,0,0.0002,0.9998,0.9998,0.9998,0.5521,0.8171,0.8171,0.8171,0.5514,0.337,0.337,0.337,0.2756,0.2742,0.2742,0.2742,0,0.8385,0,0,0.9998,0.0002,0.9998,0.9998,0.8171,0.5521,0.8171,0.8171,0.337,0.5514,0.337,0.337,0.2742,0.2756,0.2742,0.2742,0.3804,0,0,0.8385,0,0.9998,0.9998,0.0002,0.9998,0.8171,0.8171,0.5521,0.8171,0.337,0.337,0.5514,0.337,0.2742,0.2742,0.2756,0.2742,0.3804,0.3804,0,0,0,0.8385,0.9998,0.9998,0.9998,0.0002,0.8171,0.8171,0.8171,0.5521,0.337,0.337,0.337,0.5514,0.2742,0.2742,0.2742,0.2756,0.3804,0.3804,0.3804,0.1378,0,0,0,0.0243,0.7905,0.7905,0.7905,0.0043,0.9995,0.9995,0.9995,0.6124,0.5742,0.5742,0.5742,0.5722,0.3256,0.3256,0.3256,0.1112,0.3166,0.3166,0.3166,0,0.1378,0,0,0.7905,0.0243,0.7905,0.7905,0.9995,0.0043,0.9995,0.9995,0.5742,0.6124,0.5742,0.5742,0.3256,0.5722,0.3256,0.3256,0.3166,0.1112,0.3166,0.3166,0.3088,0,0,0.1378,0,0.7905,0.7905,0.0243,0.7905,0.9995,0.9995,0.0043,0.9995,0.5742,0.5742,0.6124,0.5742,0.3256,0.3256,0.5722,0.3256,0.3166,0.3166,0.1112,0.3166,0.3088,0.3088,0,0,0,0.1378,0.7905,0.7905,0.7905,0.0243,0.9995,0.9995,0.9995,0.0043,0.5742,0.5742,0.5742,0.6124,0.3256,0.3256,0.3256,0.5722,0.3166,0.3166,0.3166,0.1112,0.3088,0.3088,0.3088,0.0001,0.6074,0.6074,0.6074,0.0004,0.9996,0.9996,0.9996,0.0012,0.9996,0.9996,0.9996,0.3927,0.6122,0.6122,0.6122,0.4107,0.3681,0.3681,0.3681,0.6348,0.0461,0.0461,0.0461,0.0035,0.3634,0.3634,0.3634,0.6074,0.0001,0.6074,0.6074,0.9996,0.0004,0.9996,0.9996,0.9996,0.0012,0.9996,0.9996,0.6122,0.3927,0.6122,0.6122,0.3681,0.4107,0.3681,0.3681,0.0461,0.6348,0.0461,0.0461,0.3634,0.0035,0.3634,0.3634,0.1567,0.6074,0.6074,0.0001,0.6074,0.9996,0.9996,0.0004,0.9996,0.9996,0.9996,0.0012,0.9996,0.6122,0.6122,0.3927,0.6122,0.3681,0.3681,0.4107,0.3681,0.0461,0.0461,0.6348,0.0461,0.3634,0.3634,0.0035,0.3634,0.1567,0.1567,0.6074,0.6074,0.6074,0.0001,0.9996,0.9996,0.9996,0.0004,0.9996,0.9996,0.9996,0.0012,0.6122,0.6122,0.6122,0.3927,0.3681,0.3681,0.3681,0.4107,0.0461,0.0461,0.0461,0.6348,0.3634,0.3634,0.3634,0.0035,0.1567,0.1567,0.1567,0.0002,0.9625,0.9625,0.9625,0,0.786,0.786,0.786,0.0002,0.6782,0.6782,0.6782,0.0004,0.8131,0.8131,0.8131,0.9045,0.2996,0.2996,0.2996,0.6218,0.0318,0.0318,0.0318,0.3276,0.1367,0.1367,0.1367,0.0001,0.4201,0.4201,0.4201,0.9625,0.0002,0.9625,0.9625,0.786,0,0.786,0.786,0.6782,0.0002,0.6782,0.6782,0.8131,0.0004,0.8131,0.8131,0.2996,0.9045,0.2996,0.2996,0.0318,0.6218,0.0318,0.0318,0.1367,0.3276,0.1367,0.1367,0.4201,0.0001,0.4201,0.4201,0.1179,0.9625,0.9625,0.0002,0.9625,0.786,0.786,0,0.786,0.6782,0.6782,0.0002,0.6782,0.8131,0.8131,0.0004,0.8131,0.2996,0.2996,0.9045,0.2996,0.0318,0.0318,0.6218,0.0318,0.1367,0.1367,0.3276,0.1367,0.4201,0.4201,0.0001,0.4201,0.1179,0.1179,0.9625,0.9625,0.9625,0.0002,0.786,0.786,0.786,0,0.6782,0.6782,0.6782,0.0002,0.8131,0.8131,0.8131,0.0004,0.2996,0.2996,0.2996,0.9045,0.0318,0.0318,0.0318,0.6218,0.1367,0.1367,0.1367,0.3276,0.4201,0.4201,0.4201,0.0001,0.1179,0.1179,0.1179,0.0001,0.8457,0.8457,0.8457,0.0667,0.7267,0.7267,0.7267,0.523,0.5747,0.5747,0.5747,0.4183,0.5813,0.5813,0.5813,0.6832,0.6837,0.6837,0.6837,0.7354,0.2484,0.2484,0.2484,0.5981,0.0391,0.0391,0.0391,0.015,0.3159,0.3159,0.3159,0.0006,0.4919,0.4919,0.4919,0.8457,0.0001,0.8457,0.8457,0.7267,0.0667,0.7267,0.7267,0.5747,0.523,0.5747,0.5747,0.5813,0.4183,0.5813,0.5813,0.6837,0.6832,0.6837,0.6837,0.2484,0.7354,0.2484,0.2484,0.0391,0.5981,0.0391,0.0391,0.3159,0.015,0.3159,0.3159,0.4919,0.0006,0.4919,0.4919,0.1156,0.8457,0.8457,0.0001,0.8457,0.7267,0.7267,0.0667,0.7267,0.5747,0.5747,0.523,0.5747,0.5813,0.5813,0.4183,0.5813,0.6837,0.6837,0.6832,0.6837,0.2484,0.2484,0.7354,0.2484,0.0391,0.0391,0.5981,0.0391,0.3159,0.3159,0.015,0.3159,0.4919,0.4919,0.0006,0.4919,0.1156,0.1156,0.8457,0.8457,0.8457,0.0001,0.7267,0.7267,0.7267,0.0667,0.5747,0.5747,0.5747,0.523,0.5813,0.5813,0.5813,0.4183,0.6837,0.6837,0.6837,0.6832,0.2484,0.2484,0.2484,0.7354,0.0391,0.0391,0.0391,0.5981,0.3159,0.3159,0.3159,0.015,0.4919,0.4919,0.4919,0.0006,0.1156,0.1156,0.1156,0.5874,0.8274,0.8274,0.8274,0.7672,0.7037,0.7037,0.7037,0.5341,0.5333,0.5333,0.5333,0.5149,0.4006,0.4006,0.4006,0.644,0.418,0.418,0.418,0.5764,0.1482,0.1482,0.1482,0.6285,0.0104,0.0104,0.0104,0.4318,0.0534,0.0534,0.0534,0.0003,0.5087,0.5087,0.5087,0.0006,0.4307,0.4307,0.4307,0.8274,0.5874,0.8274,0.8274,0.7037,0.7672,0.7037,0.7037,0.5333,0.5341,0.5333,0.5333,0.4006,0.5149,0.4006,0.4006,0.418,0.644,0.418,0.418,0.1482,0.5764,0.1482,0.1482,0.0104,0.6285,0.0104,0.0104,0.0534,0.4318,0.0534,0.0534,0.5087,0.0003,0.5087,0.5087,0.4307,0.0006,0.4307,0.4307,0.1403,0.8274,0.8274,0.5874,0.8274,0.7037,0.7037,0.7672,0.7037,0.5333,0.5333,0.5341,0.5333,0.4006,0.4006,0.5149,0.4006,0.418,0.418,0.644,0.418,0.1482,0.1482,0.5764,0.1482,0.0104,0.0104,0.6285,0.0104,0.0534,0.0534,0.4318,0.0534,0.5087,0.5087,0.0003,0.5087,0.4307,0.4307,0.0006,0.4307,0.1403,0.1403,0.8274,0.8274,0.8274,0.5874,0.7037,0.7037,0.7037,0.7672,0.5333,0.5333,0.5333,0.5341,0.4006,0.4006,0.4006,0.5149,0.418,0.418,0.418,0.644,0.1482,0.1482,0.1482,0.5764,0.0104,0.0104,0.0104,0.6285,0.0534,0.0534,0.0534,0.4318,0.5087,0.5087,0.5087,0.0003,0.4307,0.4307,0.4307,0.0006,0.1403,0.1403,0.1403,0.7986,0.8346,0.8346,0.8346,0.8618,0.7016,0.7016,0.7016,0.6849,0.3713,0.3713,0.3713,0.5282,0.0433,0.0433,0.0433,0.3786,0.043,0.043,0.043,0.3969,0.0128,0.0128,0.0128,0.4453,0.0032,0.0032,0.0032,0.01,0.2236,0.2236,0.2236,0.0001,0.4342,0.4342,0.4342,0.0004,0.3064,0.3064,0.3064,0.0007,0.3143,0.3143,0.3143,0.8346,0.7986,0.8346,0.8346,0.7016,0.8618,0.7016,0.7016,0.3713,0.6849,0.3713,0.3713,0.0433,0.5282,0.0433,0.0433,0.043,0.3786,0.043,0.043,0.0128,0.3969,0.0128,0.0128,0.0032,0.4453,0.0032,0.0032,0.2236,0.01,0.2236,0.2236,0.4342,0.0001,0.4342,0.4342,0.3064,0.0004,0.3064,0.3064,0.3143,0.0007,0.3143,0.3143,0.0829,0.8346,0.8346,0.7986,0.8346,0.7016,0.7016,0.8618,0.7016,0.3713,0.3713,0.6849,0.3713,0.0433,0.0433,0.5282,0.0433,0.043,0.043,0.3786,0.043,0.0128,0.0128,0.3969,0.0128,0.0032,0.0032,0.4453,0.0032,0.2236,0.2236,0.01,0.2236,0.4342,0.4342,0.0001,0.4342,0.3064,0.3064,0.0004,0.3064,0.3143,0.3143,0.0007,0.3143,0.0829,0.0829,0.8346,0.8346,0.8346,0.7986,0.7016,0.7016,0.7016,0.8618,0.3713,0.3713,0.3713,0.6849,0.0433,0.0433,0.0433,0.5282,0.043,0.043,0.043,0.3786,0.0128,0.0128,0.0128,0.3969,0.0032,0.0032,0.0032,0.4453,0.2236,0.2236,0.2236,0.01,0.4342,0.4342,0.4342,0.0001,0.3064,0.3064,0.3064,0.0004,0.3143,0.3143,0.3143,0.0007,0.0829,0.0829,0.0829,0.8969,0.2943,0.2943,0.2943,0.5903,0.0277,0.0277,0.0277,0.1215,0.267,0.267,0.267,0.007,0.4199,0.4199,0.4199,0.4732,0.0262,0.0262,0.0262,0.1299,0.102,0.102,0.102,0.0004,0.3122,0.3122,0.3122,0.0022,0.4257,0.4257,0.4257,0.0033,0.397,0.397,0.397,0.0006,0.3391,0.3391,0.3391,0.0001,0.1131,0.1131,0.1131,0,0.1742,0.1742,0.1742,0.2943,0.8969,0.2943,0.2943,0.0277,0.5903,0.0277,0.0277,0.267,0.1215,0.267,0.267,0.4199,0.007,0.4199,0.4199,0.0262,0.4732,0.0262,0.0262,0.102,0.1299,0.102,0.102,0.3122,0.0004,0.3122,0.3122,0.4257,0.0022,0.4257,0.4257,0.397,0.0033,0.397,0.397,0.3391,0.0006,0.3391,0.3391,0.1131,0.0001,0.1131,0.1131,0.1742,0,0.1742,0.1742,0.1302,0.2943,0.2943,0.8969,0.2943,0.0277,0.0277,0.5903,0.0277,0.267,0.267,0.1215,0.267,0.4199,0.4199,0.007,0.4199,0.0262,0.0262,0.4732,0.0262,0.102,0.102,0.1299,0.102,0.3122,0.3122,0.0004,0.3122,0.4257,0.4257,0.0022,0.4257,0.397,0.397,0.0033,0.397,0.3391,0.3391,0.0006,0.3391,0.1131,0.1131,0.0001,0.1131,0.1742,0.1742,0,0.1742,0.1302,0.1302,0.2943,0.2943,0.2943,0.8969,0.0277,0.0277,0.0277,0.5903,0.267,0.267,0.267,0.1215,0.4199,0.4199,0.4199,0.007,0.0262,0.0262,0.0262,0.4732,0.102,0.102,0.102,0.1299,0.3122,0.3122,0.3122,0.0004,0.4257,0.4257,0.4257,0.0022,0.397,0.397,0.397,0.0033,0.3391,0.3391,0.3391,0.0006,0.1131,0.1131,0.1131,0.0001,0.1742,0.1742,0.1742,0,0.1302,0.1302,0.1302],\"oop\":[0.6423,0.6423,0.6423,0.6423,0.6423,0.6423,0.011,0.9988,0.9988,0.9988,0.9988,0.011,0.9988,0.9988,0.5774,0.9988,0.9988,0.011,0.9988,0.5774,0.5774,0.9988,0.9988,0.9988,0.011,0.5774,0.5774,0.5774,0.1872,0.96930306,0.96930306,0.96930306,0.0061,0.8776,0.8776,0.8776,0.96930306,0.1872,0.96930306,0.96930306,0.8776,0.0061,0.8776,0.8776,0.5168,0.96930306,0.96930306,0.1872,0.96930306,0.8776,0.8776,0.0061,0.8776,0.5168,0.5168,0.96930306,0.96930306,0.96930306,0.1872,0.8776,0.8776,0.8776,0.0061,0.5168,0.5168,0.5168,0.3111,0.92100789,0.92100789,0.92100789,0.0143,0.9194,0.9194,0.9194,0.0904,0.7888,0.7888,0.7888,0.92100789,0.3111,0.92100789,0.92100789,0.9194,0.0143,0.9194,0.9194,0.7888,0.0904,0.7888,0.7888,0.3317,0.92100789,0.92100789,0.3111,0.92100789,0.9194,0.9194,0.0143,0.9194,0.7888,0.7888,0.0904,0.7888,0.3317,0.3317,0.92100789,0.92100789,0.92100789,0.3111,0.9194,0.9194,0.9194,0.0143,0.7888,0.7888,0.7888,0.0904,0.3317,0.3317,0.3317,0.6797,0.99980001,0.99980001,0.99980001,0.0456,0.9661,0.9661,0.9661,0.2831,0.621,0.621,0.621,0.0009,0.7312,0.7312,0.7312,0.99980001,0.6797,0.99980001,0.99980001,0.9661,0.0456,0.9661,0.9661,0.621,0.2831,0.621,0.621,0.7312,0.0009,0.7312,0.7312,0.1478,0.99980001,0.99980001,0.6797,0.99980001,0.9661,0.9661,0.0456,0.9661,0.621,0.621,0.2831,0.621,0.7312,0.7312,0.0009,0.7312,0.1478,0.1478,0.99980001,0.99980001,0.99980001,0.6797,0.9661,0.9661,0.9661,0.0456,0.621,0.621,0.621,0.2831,0.7312,0.7312,0.7312,0.0009,0.1478,0.1478,0.1478,0.9999,0.99980001,0.99980001,0.99980001,0.2882,0.99980001,0.99980001,0.99980001,0.0031,0.9125,0.9125,0.9125,0.486,0.859,0.859,0.859,0.0762,0.7123,0.7123,0.7123,0.99980001,0.9999,0.99980001,0.99980001,0.99980001,0.2882,0.99980001,0.99980001,0.9125,0.0031,0.9125,0.9125,0.859,0.486,0.859,0.859,0.7123,0.0762,0.7123,0.7123,0.0205,0.99980001,0.99980001,0.9999,0.99980001,0.99980001,0.99980001,0.2882,0.99980001,0.9125,0.9125,0.0031,0.9125,0.859,0.859,0.486,0.859,0.7123,0.7123,0.0762,0.7123,0.0205,0.0205,0.99980001,0.99980001,0.99980001,0.9999,0.99980001,0.99980001,0.99980001,0.2882,0.9125,0.9125,0.9125,0.0031,0.859,0.859,0.859,0.486,0.7123,0.7123,0.7123,0.0762,0.0205,0.0205,0.0205,0.6861,0.99980001,0.99980001,0.99980001,0.8316,0.99980001,0.99980001,0.99980001,0.5861,1,1,1,0.0102,0.8292,0.8292,0.8292,0.043,0.8335,0.8335,0.8335,0.3687,0.7145,0.7145,0.7145,0.99980001,0.6861,0.99980001,0.99980001,0.99980001,0.8316,0.99980001,0.99980001,1,0.5861,1,1,0.8292,0.0102,0.8292,0.8292,0.8335,0.043,0.8335,0.8335,0.7145,0.3687,0.7145,0.7145,0.0052,0.99980001,0.99980001,0.6861,0.99980001,0.99980001,0.99980001,0.8316,0.99980001,1,1,0.5861,1,0.8292,0.8292,0.0102,0.8292,0.8335,0.8335,0.043,0.8335,0.7145,0.7145,0.3687,0.7145,0.0052,0.0052,0.99980001,0.99980001,0.99980001,0.6861,0.99980001,0.99980001,0.99980001,0.8316,1,1,1,0.5861,0.8292,0.8292,0.8292,0.0102,0.8335,0.8335,0.8335,0.043,0.7145,0.7145,0.7145,0.3687,0.0052,0.0052,0.0052,0.25807419,0.99980001,0.99980001,0.99980001,0.7336,0.99980001,0.99980001,0.99980001,0.9538,0.9999,0.9999,0.9999,0.2383,0.95970402,0.95970402,0.95970402,0.3667,0.8638,0.8638,0.8638,0.2549,0.8113,0.8113,0.8113,0.4268,0.6894,0.6894,0.6894,0.99980001,0.25807419,0.99980001,0.99980001,0.99980001,0.7336,0.99980001,0.99980001,0.9999,0.9538,0.9999,0.9999,0.95970402,0.2383,0.95970402,0.95970402,0.8638,0.3667,0.8638,0.8638,0.8113,0.2549,0.8113,0.8113,0.6894,0.4268,0.6894,0.6894,0.0002,0.99980001,0.99980001,0.25807419,0.99980001,0.99980001,0.99980001,0.7336,0.99980001,0.9999,0.9999,0.9538,0.9999,0.95970402,0.95970402,0.2383,0.95970402,0.8638,0.8638,0.3667,0.8638,0.8113,0.8113,0.2549,0.8113,0.6894,0.6894,0.4268,0.6894,0.0002,0.0002,0.99980001,0.99980001,0.99980001,0.25807419,0.99980001,0.99980001,0.99980001,0.7336,0.9999,0.9999,0.9999,0.9538,0.95970402,0.95970402,0.95970402,0.2383,0.8638,0.8638,0.8638,0.3667,0.8113,0.8113,0.8113,0.2549,0.6894,0.6894,0.6894,0.4268,0.0002,0.0002,0.0002,0.6127,1,1,1,0.9064,0.99980001,0.99980001,0.99980001,0.2923,1,1,1,0.9452,0.99980001,0.99980001,0.99980001,0.3703,0.9808,0.9808,0.9808,0.3015,0.7422,0.7422,0.7422,0.1089,0.7704,0.7704,0.7704,0.0753,0.74282571,0.74282571,0.74282571,1,0.6127,1,1,0.99980001,0.9064,0.99980001,0.99980001,1,0.2923,1,1,0.99980001,0.9452,0.99980001,0.99980001,0.9808,0.3703,0.9808,0.9808,0.7422,0.3015,0.7422,0.7422,0.7704,0.1089,0.7704,0.7704,0.74282571,0.0753,0.74282571,0.74282571,0,1,1,0.6127,1,0.99980001,0.99980001,0.9064,0.99980001,1,1,0.2923,1,0.99980001,0.99980001,0.9452,0.99980001,0.9808,0.9808,0.3703,0.9808,0.7422,0.7422,0.3015,0.7422,0.7704,0.7704,0.1089,0.7704,0.74282571,0.74282571,0.0753,0.74282571,0,0,1,1,1,0.6127,0.99980001,0.99980001,0.99980001,0.9064,1,1,1,0.2923,0.99980001,0.99980001,0.99980001,0.9452,0.9808,0.9808,0.9808,0.3703,0.7422,0.7422,0.7422,0.3015,0.7704,0.7704,0.7704,0.1089,0.74282571,0.74282571,0.74282571,0.0753,0,0,0,0.3569,1,1,1,0.874,0.99980001,0.99980001,0.99980001,0.7787,0.9997,0.9997,0.9997,0.5484,0.9988,0.9988,0.9988,0.4772,0.9999,0.9999,0.9999,0.0285,0.9265,0.9265,0.9265,0.2652,0.8032,0.8032,0.8032,0.304,0.7594,0.7594,0.7594,0.0122,0.7602,0.7602,0.7602,1,0.3569,1,1,0.99980001,0.874,0.99980001,0.99980001,0.9997,0.7787,0.9997,0.9997,0.9988,0.5484,0.9988,0.9988,0.9999,0.4772,0.9999,0.9999,0.9265,0.0285,0.9265,0.9265,0.8032,0.2652,0.8032,0.8032,0.7594,0.304,0.7594,0.7594,0.7602,0.0122,0.7602,0.7602,0,1,1,0.3569,1,0.99980001,0.99980001,0.874,0.99980001,0.9997,0.9997,0.7787,0.9997,0.9988,0.9988,0.5484,0.9988,0.9999,0.9999,0.4772,0.9999,0.9265,0.9265,0.0285,0.9265,0.8032,0.8032,0.2652,0.8032,0.7594,0.7594,0.304,0.7594,0.7602,0.7602,0.0122,0.7602,0,0,1,1,1,0.3569,0.99980001,0.99980001,0.99980001,0.874,0.9997,0.9997,0.9997,0.7787,0.9988,0.9988,0.9988,0.5484,0.9999,0.9999,0.9999,0.4772,0.9265,0.9265,0.9265,0.0285,0.8032,0.8032,0.8032,0.2652,0.7594,0.7594,0.7594,0.304,0.7602,0.7602,0.7602,0.0122,0,0,0,0.6433,0.99950004,0.99950004,0.99950004,0.9089,0.9992,0.9992,0.9992,0.282,0.9999,0.9999,0.9999,0.8391,0.8672,0.8672,0.8672,0.5445,0.9059,0.9059,0.9059,0.5155,0.8359,0.8359,0.8359,0.65,0.7118,0.7118,0.7118,0.3078,0.7976,0.7976,0.7976,0.0064,0.7102,0.7102,0.7102,0.0006,0.6153,0.6153,0.6153,0.99950004,0.6433,0.99950004,0.99950004,0.9992,0.9089,0.9992,0.9992,0.9999,0.282,0.9999,0.9999,0.8672,0.8391,0.8672,0.8672,0.9059,0.5445,0.9059,0.9059,0.8359,0.5155,0.8359,0.8359,0.7118,0.65,0.7118,0.7118,0.7976,0.3078,0.7976,0.7976,0.7102,0.0064,0.7102,0.7102,0.6153,0.0006,0.6153,0.6153,0,0.99950004,0.99950004,0.6433,0.99950004,0.9992,0.9992,0.9089,0.9992,0.9999,0.9999,0.282,0.9999,0.8672,0.8672,0.8391,0.8672,0.9059,0.9059,0.5445,0.9059,0.8359,0.8359,0.5155,0.8359,0.7118,0.7118,0.65,0.7118,0.7976,0.7976,0.3078,0.7976,0.7102,0.7102,0.0064,0.7102,0.6153,0.6153,0.0006,0.6153,0,0,0.99950004,0.99950004,0.99950004,0.6433,0.9992,0.9992,0.9992,0.9089,0.9999,0.9999,0.9999,0.282,0.8672,0.8672,0.8672,0.8391,0.9059,0.9059,0.9059,0.5445,0.8359,0.8359,0.8359,0.5155,0.7118,0.7118,0.7118,0.65,0.7976,0.7976,0.7976,0.3078,0.7102,0.7102,0.7102,0.0064,0.6153,0.6153,0.6153,0.0006,0,0,0,0.8468,0.9988,0.9988,0.9988,1,0.9999,0.9999,0.9999,0.9944,0.9977,0.9977,0.9977,0.0993,0.96080391,0.96080391,0.96080391,0.2694,0.8414,0.8414,0.8414,0.0609,0.8803,0.8803,0.8803,0.4812,0.65366536,0.65366536,0.65366536,0.0285,0.726,0.726,0.726,0.0062,0.6895,0.6895,0.6895,0.0007,0.4104,0.4104,0.4104,0.0005,0.0106,0.0106,0.0106,0.9988,0.8468,0.9988,0.9988,0.9999,1,0.9999,0.9999,0.9977,0.9944,0.9977,0.9977,0.96080391,0.0993,0.96080391,0.96080391,0.8414,0.2694,0.8414,0.8414,0.8803,0.0609,0.8803,0.8803,0.65366536,0.4812,0.65366536,0.65366536,0.726,0.0285,0.726,0.726,0.6895,0.0062,0.6895,0.6895,0.4104,0.0007,0.4104,0.4104,0.0106,0.0005,0.0106,0.0106,0,0.9988,0.9988,0.8468,0.9988,0.9999,0.9999,1,0.9999,0.9977,0.9977,0.9944,0.9977,0.96080391,0.96080391,0.0993,0.96080391,0.8414,0.8414,0.2694,0.8414,0.8803,0.8803,0.0609,0.8803,0.65366536,0.65366536,0.4812,0.65366536,0.726,0.726,0.0285,0.726,0.6895,0.6895,0.0062,0.6895,0.4104,0.4104,0.0007,0.4104,0.0106,0.0106,0.0005,0.0106,0,0,0.9988,0.9988,0.9988,0.8468,0.9999,0.9999,0.9999,1,0.9977,0.9977,0.9977,0.9944,0.96080391,0.96080391,0.96080391,0.0993,0.8414,0.8414,0.8414,0.2694,0.8803,0.8803,0.8803,0.0609,0.65366536,0.65366536,0.65366536,0.4812,0.726,0.726,0.726,0.0285,0.6895,0.6895,0.6895,0.0062,0.4104,0.4104,0.4104,0.0007,0.0106,0.0106,0.0106,0.0005,0,0,0,0.9549,0.9999,0.9999,0.9999,0.8027,0.9794,0.9794,0.9794,0.1533,0.9825,0.9825,0.9825,0.0125,0.8492,0.8492,0.8492,0.1376,0.9999,0.9999,0.9999,0.0221,0.7317,0.7317,0.7317,0.0041,0.5568,0.5568,0.5568,0.0008,0.2675,0.2675,0.2675,0.0009,0.0773,0.0773,0.0773,0.0001,0.0018,0.0018,0.0018,0.0002,0.0001,0.0001,0.0001,0.0001,0,0,0,0.9999,0.9549,0.9999,0.9999,0.9794,0.8027,0.9794,0.9794,0.9825,0.1533,0.9825,0.9825,0.8492,0.0125,0.8492,0.8492,0.9999,0.1376,0.9999,0.9999,0.7317,0.0221,0.7317,0.7317,0.5568,0.0041,0.5568,0.5568,0.2675,0.0008,0.2675,0.2675,0.0773,0.0009,0.0773,0.0773,0.0018,0.0001,0.0018,0.0018,0.0001,0.0002,0.0001,0.0001,0,0.0001,0,0,0,0.9999,0.9999,0.9549,0.9999,0.9794,0.9794,0.8027,0.9794,0.9825,0.9825,0.1533,0.9825,0.8492,0.8492,0.0125,0.8492,0.9999,0.9999,0.1376,0.9999,0.7317,0.7317,0.0221,0.7317,0.5568,0.5568,0.0041,0.5568,0.2675,0.2675,0.0008,0.2675,0.0773,0.0773,0.0009,0.0773,0.0018,0.0018,0.0001,0.0018,0.0001,0.0001,0.0002,0.0001,0,0,0.0001,0,0,0,0.9999,0.9999,0.9999,0.9549,0.9794,0.9794,0.9794,0.8027,0.9825,0.9825,0.9825,0.1533,0.8492,0.8492,0.8492,0.0125,0.9999,0.9999,0.9999,0.1376,0.7317,0.7317,0.7317,0.0221,0.5568,0.5568,0.5568,0.0041,0.2675,0.2675,0.2675,0.0008,0.0773,0.0773,0.0773,0.0009,0.0018,0.0018,0.0018,0.0001,0.0001,0.0001,0.0001,0.0002,0,0,0,0.0001,0,0,0]}}","limp_5":"{\"format\":\"PyramidRanges43/1\",\"savedAt\":\"2026-12-25T07:30:00.000Z\",\"key\":\"r43_limp_iso350\",\"note\":\"Pyramids Default Ranges\",\"range43\":{\"v\":1,\"id\":\"a74f12f146b04f5918089fc20f7f9f3dda604cd1f5b940ae20dd4d1122fa993c\",\"start\":\"limp_iso350\",\"sizes\":[5],\"stackBB\":100,\"pot\":1000,\"stack\":9500,\"origin\":\"imported\",\"sourceName\":\"Pyramids Default Ranges\",\"name\":\"Pyramids Default Ranges\",\"ip\":[0.5141,0.5141,0.5141,0.5141,0.5141,0.5141,0.00028254,0,0,0,0,0.00028254,0,0,0.4907,0,0,0.00028254,0,0.4907,0.4907,0,0,0,0.00028254,0.4907,0.4907,0.4907,0.111699388944,0,0,0,0.39960462,0,0,0,0,0.111699388944,0,0,0,0.39960462,0,0,0.3968,0,0,0.111699388944,0,0,0,0.39960462,0,0.3968,0.3968,0,0,0,0.111699388944,0,0,0,0.39960462,0.3968,0.3968,0.3968,0.24325134,0,0,0,0.3499232,0,0,0,0.35959641,0,0,0,0,0.24325134,0,0,0,0.3499232,0,0,0,0.35959641,0,0,0.4477,0,0,0.24325134,0,0,0,0.3499232,0,0,0,0.35959641,0,0.4477,0.4477,0,0,0,0.24325134,0,0,0,0.3499232,0,0,0,0.35959641,0.4477,0.4477,0.4477,0,0,0,0,0.437459261454,0,0,0,0.4194067,0,0,0,0.23904804,0.05829622,0.05829622,0.05829622,0,0,0,0,0,0.437459261454,0,0,0,0.4194067,0,0,0.05829622,0.23904804,0.05829622,0.05829622,0.3698856,0,0,0,0,0,0,0.437459261454,0,0,0,0.4194067,0,0.05829622,0.05829622,0.23904804,0.05829622,0.3698856,0.3698856,0,0,0,0,0,0,0,0.437459261454,0,0,0,0.4194067,0.05829622,0.05829622,0.05829622,0.23904804,0.3698856,0.3698856,0.3698856,0,0,0,0,4e-8,0,0,0,0.55138227,0,0,0,0.55101409306,0,0,0,0.21761376,0.06232566,0.06232566,0.06232566,0,0,0,0,0,4e-8,0,0,0,0.55138227,0,0,0,0.55101409306,0,0,0.06232566,0.21761376,0.06232566,0.06232566,0.3804,0,0,0,0,0,0,4e-8,0,0,0,0.55138227,0,0,0,0.55101409306,0,0.06232566,0.06232566,0.21761376,0.06232566,0.3804,0.3804,0,0,0,0,0,0,0,4e-8,0,0,0,0.55138227,0,0,0,0.55101409306,0.06232566,0.06232566,0.06232566,0.21761376,0.3804,0.3804,0.3804,0,0,0,0,0,0,0,0,0.0043,0,0,0,0.5701444,0,0,0,0.5722,0,0,0,0.03844184,0.25821896,0.25821896,0.25821896,0,0,0,0,0,0,0,0,0,0.0043,0,0,0,0.5701444,0,0,0,0.5722,0,0,0.25821896,0.03844184,0.25821896,0.25821896,0.28063744,0,0,0,0,0,0,0,0,0,0,0.0043,0,0,0,0.5701444,0,0,0,0.5722,0,0.25821896,0.25821896,0.03844184,0.25821896,0.28063744,0.28063744,0,0,0,0,0,0,0,0,0,0,0,0.0043,0,0,0,0.5701444,0,0,0,0.5722,0.25821896,0.25821896,0.25821896,0.03844184,0.28063744,0.28063744,0.28063744,0,0,0,0,6.4e-7,0,0,0,0,0,0,0,0.39266073,0,0,0,0.4107,0,0,0,0.6348,0,0,0,0.00130235,0.3619464,0.3619464,0.3619464,0,0,0,0,0,6.4e-7,0,0,0,0,0,0,0,0.39266073,0,0,0,0.4107,0,0,0,0.6348,0,0,0.3619464,0.00130235,0.3619464,0.3619464,0.11954643,0,0,0,0,0,0,6.4e-7,0,0,0,0,0,0,0,0.39266073,0,0,0,0.4107,0,0,0,0.6348,0,0.3619464,0.3619464,0.00130235,0.3619464,0.11954643,0.11954643,0,0,0,0,0,0,0,6.4e-7,0,0,0,0,0,0,0,0.39266073,0,0,0,0.4107,0,0,0,0.6348,0.3619464,0.3619464,0.3619464,0.00130235,0.11954643,0.11954643,0.11954643,0.00009712,0,0,0,0,0,0,0,0.000122267772,0,0,0,0.00013008,0,0,0,0.85556655,0,0,0,0.6218,0,0,0,0.3276,0.10371429,0.10371429,0.10371429,0.0001,0.39686847,0.39686847,0.39686847,0,0.00009712,0,0,0,0,0,0,0,0.000122267772,0,0,0,0.00013008,0,0,0,0.85556655,0,0,0,0.6218,0,0,0.10371429,0.3276,0.10371429,0.10371429,0.39686847,0.0001,0.39686847,0.39686847,0.00066024,0,0,0.00009712,0,0,0,0,0,0,0,0.000122267772,0,0,0,0.00013008,0,0,0,0.85556655,0,0,0,0.6218,0,0.10371429,0.10371429,0.3276,0.10371429,0.39686847,0.39686847,0.0001,0.39686847,0.00066024,0.00066024,0,0,0,0.00009712,0,0,0,0,0,0,0,0.000122267772,0,0,0,0.00013008,0,0,0,0.85556655,0,0,0,0.6218,0.10371429,0.10371429,0.10371429,0.3276,0.39686847,0.39686847,0.39686847,0.0001,0.00066024,0.00066024,0.00066024,0.00009005,0,0,0,0.06669333,0,0,0,0.4760346,0,0,0,0.38877095972,0,0,0,0.65949534318,0,0,0,0.7354,0,0,0,0.5981,0,0,0,0.015,0.27634932,0.27634932,0.27634932,0.0006,0.46548497,0.46548497,0.46548497,0,0.00009005,0,0,0,0.06669333,0,0,0,0.4760346,0,0,0,0.38877095972,0,0,0,0.65949534318,0,0,0,0.7354,0,0,0,0.5981,0,0,0.27634932,0.015,0.27634932,0.27634932,0.46548497,0.0006,0.46548497,0.46548497,0.00004624,0,0,0.00009005,0,0,0,0.06669333,0,0,0,0.4760346,0,0,0,0.38877095972,0,0,0,0.65949534318,0,0,0,0.7354,0,0,0,0.5981,0,0.27634932,0.27634932,0.015,0.27634932,0.46548497,0.46548497,0.0006,0.46548497,0.00004624,0.00004624,0,0,0,0.00009005,0,0,0,0.06669333,0,0,0,0.4760346,0,0,0,0.38877095972,0,0,0,0.65949534318,0,0,0,0.7354,0,0,0,0.5981,0.27634932,0.27634932,0.27634932,0.015,0.46548497,0.46548497,0.46548497,0.0006,0.00004624,0.00004624,0.00004624,0.57759042,0,0,0,0.73866016,0,0,0,0.5191452,0,0,0,0.49723893,0,0,0,0.639814,0,0,0,0.5764,0,0,0,0.6285,0,0,0,0.4318,0.0257655,0.0257655,0.0257655,0.0003,0.46790226,0.46790226,0.46790226,0.0006,0.40408274,0.40408274,0.40408274,0,0.57759042,0,0,0,0.73866016,0,0,0,0.5191452,0,0,0,0.49723893,0,0,0,0.639814,0,0,0,0.5764,0,0,0,0.6285,0,0,0.0257655,0.4318,0.0257655,0.0257655,0.46790226,0.0003,0.46790226,0.46790226,0.40408274,0.0006,0.40408274,0.40408274,0,0,0,0.57759042,0,0,0,0.73866016,0,0,0,0.5191452,0,0,0,0.49723893,0,0,0,0.639814,0,0,0,0.5764,0,0,0,0.6285,0,0.0257655,0.0257655,0.4318,0.0257655,0.46790226,0.46790226,0.0003,0.46790226,0.40408274,0.40408274,0.0006,0.40408274,0,0,0,0,0,0.57759042,0,0,0,0.73866016,0,0,0,0.5191452,0,0,0,0.49723893,0,0,0,0.639814,0,0,0,0.5764,0,0,0,0.6285,0.0257655,0.0257655,0.0257655,0.4318,0.46790226,0.46790226,0.46790226,0.0003,0.40408274,0.40408274,0.40408274,0.0006,0,0,0,0.7802322,0,0,0,0.8565435172,0,0,0,0.67003767,0,0,0,0.5279359,0,0,0,0.3786,0,0,0,0.3969,0,0,0,0.4453,0,0,0,0.01,0.1869296,0.1869296,0.1869296,0.0001,0.37966448,0.37966448,0.37966448,0.0004,0.30247808,0.30247808,0.30247808,0.0007,0.27793549,0.27793549,0.27793549,0,0.7802322,0,0,0,0.8565435172,0,0,0,0.67003767,0,0,0,0.5279359,0,0,0,0.3786,0,0,0,0.3969,0,0,0,0.4453,0,0,0.1869296,0.01,0.1869296,0.1869296,0.37966448,0.0001,0.37966448,0.37966448,0.30247808,0.0004,0.30247808,0.30247808,0.27793549,0.0007,0.27793549,0.27793549,0,0,0,0.7802322,0,0,0,0.8565435172,0,0,0,0.67003767,0,0,0,0.5279359,0,0,0,0.3786,0,0,0,0.3969,0,0,0,0.4453,0,0.1869296,0.1869296,0.01,0.1869296,0.37966448,0.37966448,0.0001,0.37966448,0.30247808,0.30247808,0.0004,0.30247808,0.27793549,0.27793549,0.0007,0.27793549,0,0,0,0,0,0.7802322,0,0,0,0.8565435172,0,0,0,0.67003767,0,0,0,0.5279359,0,0,0,0.3786,0,0,0,0.3969,0,0,0,0.4453,0.1869296,0.1869296,0.1869296,0.01,0.37966448,0.37966448,0.37966448,0.0001,0.30247808,0.30247808,0.30247808,0.0004,0.27793549,0.27793549,0.27793549,0.0007,0,0,0,0.8969,0,0,0,0.5903,0,0,0,0.1215,0.2217435,0.2217435,0.2217435,0.007,0.37144354,0.37144354,0.37144354,0.4732,0,0,0,0.1299,0.0654636,0.0654636,0.0654636,0.0004,0.30842238,0.30842238,0.30842238,0.0022,0.39092031,0.39092031,0.39092031,0.0033,0.3868765,0.3868765,0.3868765,0.0006,0.31512563,0.31512563,0.31512563,0.00000375,0.05014854,0.05014854,0.05014854,0,0,0,0,0,0.8969,0,0,0,0.5903,0,0,0.2217435,0.1215,0.2217435,0.2217435,0.37144354,0.007,0.37144354,0.37144354,0,0.4732,0,0,0.0654636,0.1299,0.0654636,0.0654636,0.30842238,0.0004,0.30842238,0.30842238,0.39092031,0.0022,0.39092031,0.39092031,0.3868765,0.0033,0.3868765,0.3868765,0.31512563,0.0006,0.31512563,0.31512563,0.05014854,0.00000375,0.05014854,0.05014854,0,0,0,0,0.00002604,0,0,0.8969,0,0,0,0.5903,0,0.2217435,0.2217435,0.1215,0.2217435,0.37144354,0.37144354,0.007,0.37144354,0,0,0.4732,0,0.0654636,0.0654636,0.1299,0.0654636,0.30842238,0.30842238,0.0004,0.30842238,0.39092031,0.39092031,0.0022,0.39092031,0.3868765,0.3868765,0.0033,0.3868765,0.31512563,0.31512563,0.0006,0.31512563,0.05014854,0.05014854,0.00000375,0.05014854,0,0,0,0,0.00002604,0.00002604,0,0,0,0.8969,0,0,0,0.5903,0.2217435,0.2217435,0.2217435,0.1215,0.37144354,0.37144354,0.37144354,0.007,0,0,0,0.4732,0.0654636,0.0654636,0.0654636,0.1299,0.30842238,0.30842238,0.30842238,0.0004,0.39092031,0.39092031,0.39092031,0.0022,0.3868765,0.3868765,0.3868765,0.0033,0.31512563,0.31512563,0.31512563,0.0006,0.05014854,0.05014854,0.05014854,0.00000375,0,0,0,0,0.00002604,0.00002604,0.00002604],\"oop\":[0.3577,0.3577,0.3577,0.3577,0.3577,0.3577,0.989,0.0012,0.0012,0.0012,0.0012,0.989,0.0012,0.0012,0.4226,0.0012,0.0012,0.989,0.0012,0.4226,0.4226,0.0012,0.0012,0.0012,0.989,0.4226,0.4226,0.4226,0.8128,0.03049695,0.03049695,0.03049695,0.9939,0.1224,0.1224,0.1224,0.03049695,0.8128,0.03049695,0.03049695,0.1224,0.9939,0.1224,0.1224,0.4832,0.03049695,0.03049695,0.8128,0.03049695,0.1224,0.1224,0.9939,0.1224,0.4832,0.4832,0.03049695,0.03049695,0.03049695,0.8128,0.1224,0.1224,0.1224,0.9939,0.4832,0.4832,0.4832,0.6889,0.07879212,0.07879212,0.07879212,0.9857,0.0806,0.0806,0.0806,0.9096,0.2112,0.2112,0.2112,0.07879212,0.6889,0.07879212,0.07879212,0.0806,0.9857,0.0806,0.0806,0.2112,0.9096,0.2112,0.2112,0.6683,0.07879212,0.07879212,0.6889,0.07879212,0.0806,0.0806,0.9857,0.0806,0.2112,0.2112,0.9096,0.2112,0.6683,0.6683,0.07879212,0.07879212,0.07879212,0.6889,0.0806,0.0806,0.0806,0.9857,0.2112,0.2112,0.2112,0.9096,0.6683,0.6683,0.6683,0.3203,0,0,0,0.9544,0.0339,0.0339,0.0339,0.7169,0.379,0.379,0.379,0.9991,0.2688,0.2688,0.2688,0,0.3203,0,0,0.0339,0.9544,0.0339,0.0339,0.379,0.7169,0.379,0.379,0.2688,0.9991,0.2688,0.2688,0.8522,0,0,0.3203,0,0.0339,0.0339,0.9544,0.0339,0.379,0.379,0.7169,0.379,0.2688,0.2688,0.9991,0.2688,0.8522,0.8522,0,0,0,0.3203,0.0339,0.0339,0.0339,0.9544,0.379,0.379,0.379,0.7169,0.2688,0.2688,0.2688,0.9991,0.8522,0.8522,0.8522,0.0001,0,0,0,0.7118,0,0,0,0.9969,0.0875,0.0875,0.0875,0.514,0.141,0.141,0.141,0.9238,0.2877,0.2877,0.2877,0,0.0001,0,0,0,0.7118,0,0,0.0875,0.9969,0.0875,0.0875,0.141,0.514,0.141,0.141,0.2877,0.9238,0.2877,0.2877,0.9795,0,0,0.0001,0,0,0,0.7118,0,0.0875,0.0875,0.9969,0.0875,0.141,0.141,0.514,0.141,0.2877,0.2877,0.9238,0.2877,0.9795,0.9795,0,0,0,0.0001,0,0,0,0.7118,0.0875,0.0875,0.0875,0.9969,0.141,0.141,0.141,0.514,0.2877,0.2877,0.2877,0.9238,0.9795,0.9795,0.9795,0.3139,0,0,0,0.1684,0,0,0,0.4139,0,0,0,0.9898,0.1708,0.1708,0.1708,0.957,0.1665,0.1665,0.1665,0.6313,0.2855,0.2855,0.2855,0,0.3139,0,0,0,0.1684,0,0,0,0.4139,0,0,0.1708,0.9898,0.1708,0.1708,0.1665,0.957,0.1665,0.1665,0.2855,0.6313,0.2855,0.2855,0.9948,0,0,0.3139,0,0,0,0.1684,0,0,0,0.4139,0,0.1708,0.1708,0.9898,0.1708,0.1665,0.1665,0.957,0.1665,0.2855,0.2855,0.6313,0.2855,0.9948,0.9948,0,0,0,0.3139,0,0,0,0.1684,0,0,0,0.4139,0.1708,0.1708,0.1708,0.9898,0.1665,0.1665,0.1665,0.957,0.2855,0.2855,0.2855,0.6313,0.9948,0.9948,0.9948,0.74172582,0,0,0,0.2664,0,0,0,0.0462,0.0001,0.0001,0.0001,0.7617,0.04009599,0.04009599,0.04009599,0.6333,0.1362,0.1362,0.1362,0.7451,0.1887,0.1887,0.1887,0.5732,0.3106,0.3106,0.3106,0,0.74172582,0,0,0,0.2664,0,0,0.0001,0.0462,0.0001,0.0001,0.04009599,0.7617,0.04009599,0.04009599,0.1362,0.6333,0.1362,0.1362,0.1887,0.7451,0.1887,0.1887,0.3106,0.5732,0.3106,0.3106,0.9973,0,0,0.74172582,0,0,0,0.2664,0,0.0001,0.0001,0.0462,0.0001,0.04009599,0.04009599,0.7617,0.04009599,0.1362,0.1362,0.6333,0.1362,0.1887,0.1887,0.7451,0.1887,0.3106,0.3106,0.5732,0.3106,0.9973,0.9973,0,0,0,0.74172582,0,0,0,0.2664,0.0001,0.0001,0.0001,0.0462,0.04009599,0.04009599,0.04009599,0.7617,0.1362,0.1362,0.1362,0.6333,0.1887,0.1887,0.1887,0.7451,0.3106,0.3106,0.3106,0.5732,0.9973,0.9973,0.9973,0.3873,0,0,0,0.0936,0,0,0,0.7077,0,0,0,0.0548,0,0,0,0.6297,0.0192,0.0192,0.0192,0.6985,0.2578,0.2578,0.2578,0.8911,0.2289,0.2289,0.2289,0.9247,0.25677432,0.25677432,0.25677432,0,0.3873,0,0,0,0.0936,0,0,0,0.7077,0,0,0,0.0548,0,0,0.0192,0.6297,0.0192,0.0192,0.2578,0.6985,0.2578,0.2578,0.2289,0.8911,0.2289,0.2289,0.25677432,0.9247,0.25677432,0.25677432,0.9992,0,0,0.3873,0,0,0,0.0936,0,0,0,0.7077,0,0,0,0.0548,0,0.0192,0.0192,0.6297,0.0192,0.2578,0.2578,0.6985,0.2578,0.2289,0.2289,0.8911,0.2289,0.25677432,0.25677432,0.9247,0.25677432,0.9992,0.9992,0,0,0,0.3873,0,0,0,0.0936,0,0,0,0.7077,0,0,0,0.0548,0.0192,0.0192,0.0192,0.6297,0.2578,0.2578,0.2578,0.6985,0.2289,0.2289,0.2289,0.8911,0.25677432,0.25677432,0.25677432,0.9247,0.9992,0.9992,0.9992,0.6431,0,0,0,0.126,0,0,0,0.2213,0.0003,0.0003,0.0003,0.4516,0.0012,0.0012,0.0012,0.5228,0.0001,0.0001,0.0001,0.9715,0.0735,0.0735,0.0735,0.7348,0.1931,0.1931,0.1931,0.696,0.238,0.238,0.238,0.9878,0.2398,0.2398,0.2398,0,0.6431,0,0,0,0.126,0,0,0.0003,0.2213,0.0003,0.0003,0.0012,0.4516,0.0012,0.0012,0.0001,0.5228,0.0001,0.0001,0.0735,0.9715,0.0735,0.0735,0.1931,0.7348,0.1931,0.1931,0.238,0.696,0.238,0.238,0.2398,0.9878,0.2398,0.2398,1,0,0,0.6431,0,0,0,0.126,0,0.0003,0.0003,0.2213,0.0003,0.0012,0.0012,0.4516,0.0012,0.0001,0.0001,0.5228,0.0001,0.0735,0.0735,0.9715,0.0735,0.1931,0.1931,0.7348,0.1931,0.238,0.238,0.696,0.238,0.2398,0.2398,0.9878,0.2398,1,1,0,0,0,0.6431,0,0,0,0.126,0.0003,0.0003,0.0003,0.2213,0.0012,0.0012,0.0012,0.4516,0.0001,0.0001,0.0001,0.5228,0.0735,0.0735,0.0735,0.9715,0.1931,0.1931,0.1931,0.7348,0.238,0.238,0.238,0.696,0.2398,0.2398,0.2398,0.9878,1,1,1,0.3567,0.00029997,0.00029997,0.00029997,0.0911,0.0008,0.0008,0.0008,0.718,0.0001,0.0001,0.0001,0.1609,0.1328,0.1328,0.1328,0.4555,0.0941,0.0941,0.0941,0.4845,0.1641,0.1641,0.1641,0.35,0.2879,0.2879,0.2879,0.6922,0.2022,0.2022,0.2022,0.9936,0.2898,0.2898,0.2898,0.9994,0.3847,0.3847,0.3847,0.00029997,0.3567,0.00029997,0.00029997,0.0008,0.0911,0.0008,0.0008,0.0001,0.718,0.0001,0.0001,0.1328,0.1609,0.1328,0.1328,0.0941,0.4555,0.0941,0.0941,0.1641,0.4845,0.1641,0.1641,0.2879,0.35,0.2879,0.2879,0.2022,0.6922,0.2022,0.2022,0.2898,0.9936,0.2898,0.2898,0.3847,0.9994,0.3847,0.3847,1,0.00029997,0.00029997,0.3567,0.00029997,0.0008,0.0008,0.0911,0.0008,0.0001,0.0001,0.718,0.0001,0.1328,0.1328,0.1609,0.1328,0.0941,0.0941,0.4555,0.0941,0.1641,0.1641,0.4845,0.1641,0.2879,0.2879,0.35,0.2879,0.2022,0.2022,0.6922,0.2022,0.2898,0.2898,0.9936,0.2898,0.3847,0.3847,0.9994,0.3847,1,1,0.00029997,0.00029997,0.00029997,0.3567,0.0008,0.0008,0.0008,0.0911,0.0001,0.0001,0.0001,0.718,0.1328,0.1328,0.1328,0.1609,0.0941,0.0941,0.0941,0.4555,0.1641,0.1641,0.1641,0.4845,0.2879,0.2879,0.2879,0.35,0.2022,0.2022,0.2022,0.6922,0.2898,0.2898,0.2898,0.9936,0.3847,0.3847,0.3847,0.9994,1,1,1,0.1532,0.0012,0.0012,0.0012,0,0.0001,0.0001,0.0001,0.0056,0.0023,0.0023,0.0023,0.9007,0.0389961,0.0389961,0.0389961,0.7306,0.1586,0.1586,0.1586,0.9391,0.1197,0.1197,0.1197,0.5188,0.34613461,0.34613461,0.34613461,0.9715,0.2736,0.2736,0.2736,0.9938,0.3105,0.3105,0.3105,0.9993,0.5896,0.5896,0.5896,0.9995,0.9894,0.9894,0.9894,0.0012,0.1532,0.0012,0.0012,0.0001,0,0.0001,0.0001,0.0023,0.0056,0.0023,0.0023,0.0389961,0.9007,0.0389961,0.0389961,0.1586,0.7306,0.1586,0.1586,0.1197,0.9391,0.1197,0.1197,0.34613461,0.5188,0.34613461,0.34613461,0.2736,0.9715,0.2736,0.2736,0.3105,0.9938,0.3105,0.3105,0.5896,0.9993,0.5896,0.5896,0.9894,0.9995,0.9894,0.9894,1,0.0012,0.0012,0.1532,0.0012,0.0001,0.0001,0,0.0001,0.0023,0.0023,0.0056,0.0023,0.0389961,0.0389961,0.9007,0.0389961,0.1586,0.1586,0.7306,0.1586,0.1197,0.1197,0.9391,0.1197,0.34613461,0.34613461,0.5188,0.34613461,0.2736,0.2736,0.9715,0.2736,0.3105,0.3105,0.9938,0.3105,0.5896,0.5896,0.9993,0.5896,0.9894,0.9894,0.9995,0.9894,1,1,0.0012,0.0012,0.0012,0.1532,0.0001,0.0001,0.0001,0,0.0023,0.0023,0.0023,0.0056,0.0389961,0.0389961,0.0389961,0.9007,0.1586,0.1586,0.1586,0.7306,0.1197,0.1197,0.1197,0.9391,0.34613461,0.34613461,0.34613461,0.5188,0.2736,0.2736,0.2736,0.9715,0.3105,0.3105,0.3105,0.9938,0.5896,0.5896,0.5896,0.9993,0.9894,0.9894,0.9894,0.9995,1,1,1,0.0451,0.0001,0.0001,0.0001,0.1973,0.0206,0.0206,0.0206,0.8467,0.0175,0.0175,0.0175,0.9875,0.1508,0.1508,0.1508,0.8624,0.0001,0.0001,0.0001,0.9779,0.2683,0.2683,0.2683,0.9959,0.443,0.443,0.443,0.9992,0.7322,0.7322,0.7322,0.9991,0.9227,0.9227,0.9227,0.9999,0.9982,0.9982,0.9982,0.9998,0.9948,0.9948,0.9948,0.9999,0.9955,0.9955,0.9955,0.0001,0.0451,0.0001,0.0001,0.0206,0.1973,0.0206,0.0206,0.0175,0.8467,0.0175,0.0175,0.1508,0.9875,0.1508,0.1508,0.0001,0.8624,0.0001,0.0001,0.2683,0.9779,0.2683,0.2683,0.443,0.9959,0.443,0.443,0.7322,0.9992,0.7322,0.7322,0.9227,0.9991,0.9227,0.9227,0.9982,0.9999,0.9982,0.9982,0.9948,0.9998,0.9948,0.9948,0.9955,0.9999,0.9955,0.9955,1,0.0001,0.0001,0.0451,0.0001,0.0206,0.0206,0.1973,0.0206,0.0175,0.0175,0.8467,0.0175,0.1508,0.1508,0.9875,0.1508,0.0001,0.0001,0.8624,0.0001,0.2683,0.2683,0.9779,0.2683,0.443,0.443,0.9959,0.443,0.7322,0.7322,0.9992,0.7322,0.9227,0.9227,0.9991,0.9227,0.9982,0.9982,0.9999,0.9982,0.9948,0.9948,0.9998,0.9948,0.9955,0.9955,0.9999,0.9955,1,1,0.0001,0.0001,0.0001,0.0451,0.0206,0.0206,0.0206,0.1973,0.0175,0.0175,0.0175,0.8467,0.1508,0.1508,0.1508,0.9875,0.0001,0.0001,0.0001,0.8624,0.2683,0.2683,0.2683,0.9779,0.443,0.443,0.443,0.9959,0.7322,0.7322,0.7322,0.9992,0.9227,0.9227,0.9227,0.9991,0.9982,0.9982,0.9982,0.9999,0.9948,0.9948,0.9948,0.9998,0.9955,0.9955,0.9955,0.9999,1,1,1]}}","limp_5_15":"{\"format\":\"PyramidRanges43/1\",\"savedAt\":\"2026-12-25T07:30:00.000Z\",\"key\":\"r43_limp_3bp\",\"note\":\"Pyramids Default Ranges\",\"range43\":{\"v\":1,\"id\":\"3dc9071da7918214361b1e157fbd98e73df56ff8353d87d93a2e87342ad5718a\",\"start\":\"limp_3bp\",\"sizes\":[5,15],\"stackBB\":100,\"pot\":3000,\"stack\":8500,\"origin\":\"imported\",\"sourceName\":\"Pyramids Default Ranges\",\"name\":\"Pyramids Default Ranges\",\"ip\":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.000067073292,0,0,0,0.01329538,0,0,0,0,0.000067073292,0,0,0,0.01329538,0,0,0,0,0,0.000067073292,0,0,0,0.01329538,0,0,0,0,0,0,0.000067073292,0,0,0,0.01329538,0,0,0,0.00002433,0,0,0,0.0020768,0,0,0,0.02970359,0,0,0,0,0.00002433,0,0,0,0.0020768,0,0,0,0.02970359,0,0,0,0,0,0.00002433,0,0,0,0.0020768,0,0,0,0.02970359,0,0,0,0,0,0,0.00002433,0,0,0,0.0020768,0,0,0,0.02970359,0,0,0,0,0,0,0,0.004284918546,0,0,0,0.0010933,0,0,0,0.03155196,0,0,0,0,0,0,0,0,0.004284918546,0,0,0,0.0010933,0,0,0,0.03155196,0,0,0.0060144,0,0,0,0,0,0,0.004284918546,0,0,0,0.0010933,0,0,0,0.03155196,0,0.0060144,0.0060144,0,0,0,0,0,0,0,0.004284918546,0,0,0,0.0010933,0,0,0,0.03155196,0.0060144,0.0060144,0.0060144,0,0,0,0,0,0,0,0,0.00071773,0,0,0,0.00027567245,0,0,0,0.05798624,0.00002742,0.00002742,0.00002742,0,0,0,0,0,0,0,0,0,0.00071773,0,0,0,0.00027567245,0,0,0.00002742,0.05798624,0.00002742,0.00002742,0,0,0,0,0,0,0,0,0,0,0,0.00071773,0,0,0,0.00027567245,0,0.00002742,0.00002742,0.05798624,0.00002742,0,0,0,0,0,0,0,0,0,0,0,0,0,0.00071773,0,0,0,0.00027567245,0.00002742,0.00002742,0.00002742,0.05798624,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.0422556,0,0,0,0,0,0,0,0.07275816,0.00272276,0.00272276,0.00272276,0,0,0,0,0,0,0,0,0,0,0,0,0,0.0422556,0,0,0,0,0,0,0.00272276,0.07275816,0.00272276,0.00272276,0.02816256,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.0422556,0,0,0,0,0,0.00272276,0.00272276,0.07275816,0.00272276,0.02816256,0.02816256,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.0422556,0,0,0,0,0.00272276,0.00272276,0.00272276,0.07275816,0.02816256,0.02816256,0.02816256,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.00840403,0.00840403,0.00840403,0.00219765,0.00116288,0.00116288,0.00116288,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.00840403,0,0.00840403,0.00840403,0.00116288,0.00219765,0.00116288,0.00116288,0.03715357,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.00840403,0.00840403,0,0.00840403,0.00116288,0.00116288,0.00219765,0.00116288,0.03715357,0.03715357,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.00840403,0.00840403,0.00840403,0,0.00116288,0.00116288,0.00116288,0.00219765,0.03715357,0.03715357,0.03715357,0.00010058,0,0,0,0,0,0,0,0.000077572242,0,0,0,0.00026976,0,0,0,0.04893345,0,0,0,0,0,0,0,0,0.02997831,0.02997831,0.02997831,0,0.02323153,0.02323153,0.02323153,0,0.00010058,0,0,0,0,0,0,0,0.000077572242,0,0,0,0.00026976,0,0,0,0.04893345,0,0,0,0,0,0,0.02997831,0,0.02997831,0.02997831,0.02323153,0,0.02323153,0.02323153,0.11705112,0,0,0.00010058,0,0,0,0,0,0,0,0.000077572242,0,0,0,0.00026976,0,0,0,0.04893345,0,0,0,0,0,0.02997831,0.02997831,0,0.02997831,0.02323153,0.02323153,0,0.02323153,0.11705112,0.11705112,0,0,0,0.00010058,0,0,0,0,0,0,0,0.000077572242,0,0,0,0.00026976,0,0,0,0.04893345,0,0,0,0,0.02997831,0.02997831,0.02997831,0,0.02323153,0.02323153,0.02323153,0,0.11705112,0.11705112,0.11705112,0.00000992,0,0,0,0,0,0,0,0.0469654,0,0,0,0.029445374464,0,0,0,0.02356804365,0,0,0,0,0,0,0,0,0.0317883,0.0317883,0.0317883,0,0.03914001,0.03914001,0.03914001,0,0.02641503,0.02641503,0.02641503,0,0.00000992,0,0,0,0,0,0,0,0.0469654,0,0,0,0.029445374464,0,0,0,0.02356804365,0,0,0,0,0,0,0.0317883,0,0.0317883,0.0317883,0.03914001,0,0.03914001,0.03914001,0.02641503,0,0.02641503,0.02641503,0.11551908,0,0,0.00000992,0,0,0,0,0,0,0,0.0469654,0,0,0,0.029445374464,0,0,0,0.02356804365,0,0,0,0,0,0.0317883,0.0317883,0,0.0317883,0.03914001,0.03914001,0,0.03914001,0.02641503,0.02641503,0,0.02641503,0.11551908,0.11551908,0,0,0,0.00000992,0,0,0,0,0,0,0,0.0469654,0,0,0,0.029445374464,0,0,0,0.02356804365,0,0,0,0,0.0317883,0.0317883,0.0317883,0,0.03914001,0.03914001,0.03914001,0,0.02641503,0.02641503,0.02641503,0,0.11551908,0.11551908,0.11551908,0.00980958,0,0,0,0.02853984,0,0,0,0.0149548,0,0,0,0.01766107,0,0,0,0.004186,0,0,0,0,0,0,0,0,0.00702208,0.00702208,0.00702208,0,0.02751168,0.02751168,0.02751168,0,0.04079774,0.04079774,0.04079774,0,0.02661726,0.02661726,0.02661726,0,0.00980958,0,0,0,0.02853984,0,0,0,0.0149548,0,0,0,0.01766107,0,0,0,0.004186,0,0,0,0,0,0,0.00702208,0,0.00702208,0.00702208,0.02751168,0,0.02751168,0.02751168,0.04079774,0,0.04079774,0.04079774,0.02661726,0,0.02661726,0.02661726,0.140271941403,0,0,0.00980958,0,0,0,0.02853984,0,0,0,0.0149548,0,0,0,0.01766107,0,0,0,0.004186,0,0,0,0,0,0.00702208,0.00702208,0,0.00702208,0.02751168,0.02751168,0,0.02751168,0.04079774,0.04079774,0,0.04079774,0.02661726,0.02661726,0,0.02661726,0.140271941403,0.140271941403,0,0,0,0.00980958,0,0,0,0.02853984,0,0,0,0.0149548,0,0,0,0.01766107,0,0,0,0.004186,0,0,0,0,0.00702208,0.00702208,0.00702208,0,0.02751168,0.02751168,0.02751168,0,0.04079774,0.04079774,0.04079774,0,0.02661726,0.02661726,0.02661726,0,0.140271941403,0.140271941403,0.140271941403,0.0183678,0,0,0,0.00508411142,0,0,0,0.01486233,0,0,0,0.0002641,0.00000433,0.00000433,0.00000433,0,0.0019135,0.0019135,0.0019135,0,0.01267968,0.01267968,0.01267968,0,0.00317728,0.00317728,0.00317728,0,0.03660332,0.03660332,0.03660332,0,0.05453552,0.05453552,0.05453552,0,0.00392192,0.00392192,0.00392192,0,0.03636451,0.03636451,0.03636451,0,0.0183678,0,0,0,0.00508411142,0,0,0,0.01486233,0,0,0.00000433,0.0002641,0.00000433,0.00000433,0.0019135,0,0.0019135,0.0019135,0.01267968,0,0.01267968,0.01267968,0.00317728,0,0.00317728,0.00317728,0.03660332,0,0.03660332,0.03660332,0.05453552,0,0.05453552,0.05453552,0.00392192,0,0.00392192,0.00392192,0.03636451,0,0.03636451,0.03636451,0.0829,0,0,0.0183678,0,0,0,0.00508411142,0,0,0,0.01486233,0,0.00000433,0.00000433,0.0002641,0.00000433,0.0019135,0.0019135,0,0.0019135,0.01267968,0.01267968,0,0.01267968,0.00317728,0.00317728,0,0.00317728,0.03660332,0.03660332,0,0.03660332,0.05453552,0.05453552,0,0.05453552,0.00392192,0.00392192,0,0.00392192,0.03636451,0.03636451,0,0.03636451,0.0829,0.0829,0,0,0,0.0183678,0,0,0,0.00508411142,0,0,0,0.01486233,0.00000433,0.00000433,0.00000433,0.0002641,0.0019135,0.0019135,0.0019135,0,0.01267968,0.01267968,0.01267968,0,0.00317728,0.00317728,0.00317728,0,0.03660332,0.03660332,0.03660332,0,0.05453552,0.05453552,0.05453552,0,0.00392192,0.00392192,0.00392192,0,0.03636451,0.03636451,0.03636451,0,0.0829,0.0829,0.0829,0,0.00041202,0.00041202,0.00041202,0,0.0269244,0.0269244,0.0269244,0,0.0448026,0.0448026,0.0448026,0,0.04841447,0.04841447,0.04841447,0,0.02584368,0.02584368,0.02584368,0,0.0365262,0.0365262,0.0365262,0,0.00377762,0.00377762,0.00377762,0,0.03477969,0.03477969,0.03477969,0,0.0101235,0.0101235,0.0101235,0,0.02397437,0.02397437,0.02397437,0.00009625,0.06295146,0.06295146,0.06295146,0,0.17381676,0.17381676,0.17381676,0.00041202,0,0.00041202,0.00041202,0.0269244,0,0.0269244,0.0269244,0.0448026,0,0.0448026,0.0448026,0.04841447,0,0.04841447,0.04841447,0.02584368,0,0.02584368,0.02584368,0.0365262,0,0.0365262,0.0365262,0.00377762,0,0.00377762,0.00377762,0.03477969,0,0.03477969,0.03477969,0.0101235,0,0.0101235,0.0101235,0.02397437,0,0.02397437,0.02397437,0.06295146,0.00009625,0.06295146,0.06295146,0.17381676,0,0.17381676,0.17381676,0.13017396,0.00041202,0.00041202,0,0.00041202,0.0269244,0.0269244,0,0.0269244,0.0448026,0.0448026,0,0.0448026,0.04841447,0.04841447,0,0.04841447,0.02584368,0.02584368,0,0.02584368,0.0365262,0.0365262,0,0.0365262,0.00377762,0.00377762,0,0.00377762,0.03477969,0.03477969,0,0.03477969,0.0101235,0.0101235,0,0.0101235,0.02397437,0.02397437,0,0.02397437,0.06295146,0.06295146,0.00009625,0.06295146,0.17381676,0.17381676,0,0.17381676,0.13017396,0.13017396,0.00041202,0.00041202,0.00041202,0,0.0269244,0.0269244,0.0269244,0,0.0448026,0.0448026,0.0448026,0,0.04841447,0.04841447,0.04841447,0,0.02584368,0.02584368,0.02584368,0,0.0365262,0.0365262,0.0365262,0,0.00377762,0.00377762,0.00377762,0,0.03477969,0.03477969,0.03477969,0,0.0101235,0.0101235,0.0101235,0,0.02397437,0.02397437,0.02397437,0,0.06295146,0.06295146,0.06295146,0.00009625,0.17381676,0.17381676,0.17381676,0,0.13017396,0.13017396,0.13017396],\"oop\":[0.00847749,0.00847749,0.00847749,0.00847749,0.00847749,0.00847749,0,0,0,0,0,0,0,0,0.220788316624,0,0,0,0,0.220788316624,0.220788316624,0,0,0,0,0.220788316624,0.220788316624,0.220788316624,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.38235616,0,0,0,0,0,0,0,0,0.38235616,0.38235616,0,0,0,0,0,0,0,0,0.38235616,0.38235616,0.38235616,0,0,0,0,0,0,0,0,0.85211328,0,0,0,0,0,0,0,0,0,0,0,0,0.85211328,0,0,0.50951192,0,0,0,0,0,0,0,0,0,0,0.85211328,0,0.50951192,0.50951192,0,0,0,0,0,0,0,0,0,0,0,0.85211328,0.50951192,0.50951192,0.50951192,0,0,0,0,0,0,0,0,0.00745576,0,0,0,0.8652206,0,0,0,0,0,0,0,0,0,0,0,0,0.00745576,0,0,0,0.8652206,0,0,0.67587982,0,0,0,0,0,0,0,0,0,0,0.00745576,0,0,0,0.8652206,0,0.67587982,0.67587982,0,0,0,0,0,0,0,0,0,0,0,0.00745576,0,0,0,0.8652206,0.67587982,0.67587982,0.67587982,0,0,0,0,0,0,0,0,0,0,0,0,0.0010794,0,0,0,0.89257556,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.0010794,0,0,0,0.89257556,0,0,0.6893721,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.0010794,0,0,0,0.89257556,0,0.6893721,0.6893721,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.0010794,0,0,0,0.89257556,0.6893721,0.6893721,0.6893721,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.0200013,0,0,0,0.61842148,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.0200013,0,0,0,0.61842148,0,0,0.7500792,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.0200013,0,0,0,0.61842148,0,0.7500792,0.7500792,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.0200013,0,0,0,0.61842148,0.7500792,0.7500792,0.7500792,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.26292684,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.26292684,0,0,0.78098563,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.26292684,0,0.78098563,0.78098563,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.26292684,0.78098563,0.78098563,0.78098563,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.08117921,0,0,0,0.73106782,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.08117921,0,0,0,0.73106782,0,0,0.20321696034,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.08117921,0,0,0,0.73106782,0,0.20321696034,0.20321696034,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.08117921,0,0,0,0.73106782,0.20321696034,0.20321696034,0.20321696034,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.0003886,0,0,0,0.28502892,0,0,0,0.58254064824,0,0,0,0.98552806,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.0003886,0,0,0,0.28502892,0,0,0,0.58254064824,0,0,0,0.98552806,0,0,0.00120012,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.0003886,0,0,0,0.28502892,0,0,0,0.58254064824,0,0,0,0.98552806,0,0.00120012,0.00120012,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.0003886,0,0,0,0.28502892,0,0,0,0.58254064824,0,0,0,0.98552806,0.00120012,0.00120012,0.00120012,0,0,0,0,0,0,0,0,0.0000718,0,0,0,0,0,0,0,0,0,0,0,0.0005814,0,0,0,0.0025547445,0,0,0,0.48225574,0,0,0,0.9921096,0,0,0,0.98920612,0.0130798,0.0130798,0.0130798,0,0,0,0,0,0,0,0,0,0.0000718,0,0,0,0,0,0,0,0,0,0,0,0.0005814,0,0,0,0.0025547445,0,0,0,0.48225574,0,0,0,0.9921096,0,0,0.0130798,0.98920612,0.0130798,0.0130798,0,0,0,0,0,0,0,0,0,0,0,0.0000718,0,0,0,0,0,0,0,0,0,0,0,0.0005814,0,0,0,0.0025547445,0,0,0,0.48225574,0,0,0,0.9921096,0,0.0130798,0.0130798,0.98920612,0.0130798,0,0,0,0,0,0,0,0,0,0,0,0,0,0.0000718,0,0,0,0,0,0,0,0,0,0,0,0.0005814,0,0,0,0.0025547445,0,0,0,0.48225574,0,0,0,0.9921096,0.0130798,0.0130798,0.0130798,0.98920612,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.07620158,0,0,0,0.00009391,0,0,0,0.217917798,0,0,0,0.6507107,0,0,0,0.98207316,0,0,0,0.99480315,0.04150784,0.04150784,0.04150784,0.933533,0.55910994,0.55910994,0.55910994,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.07620158,0,0,0,0.00009391,0,0,0,0.217917798,0,0,0,0.6507107,0,0,0,0.98207316,0,0,0.04150784,0.99480315,0.04150784,0.04150784,0.55910994,0.933533,0.55910994,0.55910994,0.0001,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.07620158,0,0,0,0.00009391,0,0,0,0.217917798,0,0,0,0.6507107,0,0,0,0.98207316,0,0.04150784,0.04150784,0.99480315,0.04150784,0.55910994,0.55910994,0.933533,0.55910994,0.0001,0.0001,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.07620158,0,0,0,0.00009391,0,0,0,0.217917798,0,0,0,0.6507107,0,0,0,0.98207316,0.04150784,0.04150784,0.04150784,0.99480315,0.55910994,0.55910994,0.55910994,0.933533,0.0001,0.0001,0.0001,0.00000451,0,0,0,0.10612767,0,0,0,0.31802052,0,0,0,0.65965,0,0,0,0.15359344,0,0,0,0.52816379,0,0,0,0.90367966,0,0,0,0.99000828909,0,0,0,0.99670216,0,0,0,0.99980001,0.33918836,0.33918836,0.33918836,0.45420914,0.44208912,0.44208912,0.44208912,0,0,0,0,0,0.00000451,0,0,0,0.10612767,0,0,0,0.31802052,0,0,0,0.65965,0,0,0,0.15359344,0,0,0,0.52816379,0,0,0,0.90367966,0,0,0,0.99000828909,0,0,0,0.99670216,0,0,0.33918836,0.99980001,0.33918836,0.33918836,0.44208912,0.45420914,0.44208912,0.44208912,0,0,0,0,0.1187,0,0,0.00000451,0,0,0,0.10612767,0,0,0,0.31802052,0,0,0,0.65965,0,0,0,0.15359344,0,0,0,0.52816379,0,0,0,0.90367966,0,0,0,0.99000828909,0,0,0,0.99670216,0,0.33918836,0.33918836,0.99980001,0.33918836,0.44208912,0.44208912,0.45420914,0.44208912,0,0,0,0,0.1187,0.1187,0,0,0,0.00000451,0,0,0,0.10612767,0,0,0,0.31802052,0,0,0,0.65965,0,0,0,0.15359344,0,0,0,0.52816379,0,0,0,0.90367966,0,0,0,0.99000828909,0,0,0,0.99670216,0.33918836,0.33918836,0.33918836,0.99980001,0.44208912,0.44208912,0.44208912,0.45420914,0,0,0,0,0.1187,0.1187,0.1187]}}","limp_5_15_30":"{\"format\":\"PyramidRanges43/1\",\"savedAt\":\"2026-12-25T07:30:00.000Z\",\"key\":\"r43_limp_4bp\",\"note\":\"Pyramids Default Ranges\",\"range43\":{\"v\":1,\"id\":\"70505aa8630748661ffcfbdfb83fbc89d63d6666a874bdaeca60f6bc749b84ae\",\"start\":\"limp_4bp\",\"sizes\":[5,15,30],\"stackBB\":100,\"pot\":6000,\"stack\":7000,\"origin\":\"imported\",\"sourceName\":\"Pyramids Default Ranges\",\"name\":\"Pyramids Default Ranges\",\"ip\":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.00009275,0,0,0,0.01329867,0,0,0,0,0.00009275,0,0,0,0.01329867,0,0,0,0,0,0.00009275,0,0,0,0.01329867,0,0,0,0,0,0,0.00009275,0,0,0,0.01329867,0,0,0,0,0,0,0,0.0021,0,0,0,0.0297,0,0,0,0,0,0,0,0,0.0021,0,0,0,0.0297,0,0,0,0,0,0,0,0,0,0.0021,0,0,0,0.0297,0,0,0,0,0,0,0,0,0,0,0.0021,0,0,0,0.0297,0,0,0,0,0,0,0,0.00429914,0,0,0,0.0011,0,0,0,0.0316,0,0,0,0,0,0,0,0,0.00429914,0,0,0,0.0011,0,0,0,0.0316,0,0,0.006,0,0,0,0,0,0,0.00429914,0,0,0,0.0011,0,0,0,0.0316,0,0.006,0.006,0,0,0,0,0,0,0,0.00429914,0,0,0,0.0011,0,0,0,0.0316,0.006,0.006,0.006,0,0,0,0,0,0,0,0,0.00069986,0,0,0,0.00029997,0,0,0,0.058,0,0,0,0,0,0,0,0,0,0,0,0,0.00069986,0,0,0,0.00029997,0,0,0,0.058,0,0,0,0,0,0,0,0,0,0,0,0,0,0.00069986,0,0,0,0.00029997,0,0,0,0.058,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.00069986,0,0,0,0.00029997,0,0,0,0.058,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.04229154,0,0,0,0,0,0,0,0.0727,0.0002268,0.0002268,0.0002268,0,0,0,0,0,0,0,0,0,0,0,0,0,0.04229154,0,0,0,0,0,0,0.0002268,0.0727,0.0002268,0.0002268,0.01910268,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.04229154,0,0,0,0,0,0.0002268,0.0002268,0.0727,0.0002268,0.01910268,0.01910268,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.04229154,0,0,0,0,0.0002268,0.0002268,0.0002268,0.0727,0.01910268,0.01910268,0.01910268,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.0022,0.00015168,0.00015168,0.00015168,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.00015168,0.0022,0.00015168,0.00015168,0.01589735,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.00015168,0.00015168,0.0022,0.00015168,0.01589735,0.01589735,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.00015168,0.00015168,0.00015168,0.0022,0.01589735,0.01589735,0.01589735,0,0,0,0,0,0,0,0,1.4e-7,0,0,0,1.8e-7,0,0,0,0.00465528,0,0,0,0,0,0,0,0,0,0,0,0,0.00387672,0.00387672,0.00387672,0,0,0,0,0,0,0,0,0,1.4e-7,0,0,0,1.8e-7,0,0,0,0.00465528,0,0,0,0,0,0,0,0,0,0,0.00387672,0,0.00387672,0.00387672,0.02093748,0,0,0,0,0,0,0,0,0,0,1.4e-7,0,0,0,1.8e-7,0,0,0,0.00465528,0,0,0,0,0,0,0,0,0,0.00387672,0.00387672,0,0.00387672,0.02093748,0.02093748,0,0,0,0,0,0,0,0,0,0,0,1.4e-7,0,0,0,1.8e-7,0,0,0,0.00465528,0,0,0,0,0,0,0,0,0.00387672,0.00387672,0.00387672,0,0.02093748,0.02093748,0.02093748,0,0,0,0,0,0,0,0,0.0000047,0,0,0,0.00014455,0,0,0,0.00050032,0,0,0,0,0,0,0,0,0,0,0,0,0.00000782,0.00000782,0.00000782,0,0.00263208,0.00263208,0.00263208,0,0,0,0,0,0,0,0,0,0.0000047,0,0,0,0.00014455,0,0,0,0.00050032,0,0,0,0,0,0,0,0,0,0,0.00000782,0,0.00000782,0.00000782,0.00263208,0,0.00263208,0.00263208,0.0048972,0,0,0,0,0,0,0,0,0,0,0.0000047,0,0,0,0.00014455,0,0,0,0.00050032,0,0,0,0,0,0,0,0,0,0.00000782,0.00000782,0,0.00000782,0.00263208,0.00263208,0,0.00263208,0.0048972,0.0048972,0,0,0,0,0,0,0,0,0,0,0,0.0000047,0,0,0,0.00014455,0,0,0,0.00050032,0,0,0,0,0,0,0,0,0.00000782,0.00000782,0.00000782,0,0.00263208,0.00263208,0.00263208,0,0.0048972,0.0048972,0.0048972,0.00978726,0,0,0,0.02847435,0,0,0,0.014973,0,0,0,0.0177,0,0,0,0.0042,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.01420656,0.01420656,0.01420656,0,0.0011571,0.0011571,0.0011571,0,0.00978726,0,0,0,0.02847435,0,0,0,0.014973,0,0,0,0.0177,0,0,0,0.0042,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.01420656,0,0.01420656,0.01420656,0.0011571,0,0.0011571,0.0011571,0.00078512,0,0,0.00978726,0,0,0,0.02847435,0,0,0,0.014973,0,0,0,0.0177,0,0,0,0.0042,0,0,0,0,0,0,0,0,0,0,0,0,0,0.01420656,0.01420656,0,0.01420656,0.0011571,0.0011571,0,0.0011571,0.00078512,0.00078512,0,0,0,0.00978726,0,0,0,0.02847435,0,0,0,0.014973,0,0,0,0.0177,0,0,0,0.0042,0,0,0,0,0,0,0,0,0,0,0,0,0.01420656,0.01420656,0.01420656,0,0.0011571,0.0011571,0.0011571,0,0.00078512,0.00078512,0.00078512,0.0184,0,0,0,0.0051,0,0,0,0.0149,0,0,0,0.0003,0,0,0,0,1.9e-7,1.9e-7,1.9e-7,0,0.00000127,0.00000127,0.00000127,0,0,0,0,0,0.00001464,0.00001464,0.00001464,0,0.0248629,0.0248629,0.0248629,0,0.00389805,0.00389805,0.00389805,0,0.02716532,0.02716532,0.02716532,0,0.0184,0,0,0,0.0051,0,0,0,0.0149,0,0,0,0.0003,0,0,1.9e-7,0,1.9e-7,1.9e-7,0.00000127,0,0.00000127,0.00000127,0,0,0,0,0.00001464,0,0.00001464,0.00001464,0.0248629,0,0.0248629,0.0248629,0.00389805,0,0.00389805,0.00389805,0.02716532,0,0.02716532,0.02716532,0.02937976,0,0,0.0184,0,0,0,0.0051,0,0,0,0.0149,0,0,0,0.0003,0,1.9e-7,1.9e-7,0,1.9e-7,0.00000127,0.00000127,0,0.00000127,0,0,0,0,0.00001464,0.00001464,0,0.00001464,0.0248629,0.0248629,0,0.0248629,0.00389805,0.00389805,0,0.00389805,0.02716532,0.02716532,0,0.02716532,0.02937976,0.02937976,0,0,0,0.0184,0,0,0,0.0051,0,0,0,0.0149,0,0,0,0.0003,1.9e-7,1.9e-7,1.9e-7,0,0.00000127,0.00000127,0.00000127,0,0,0,0,0,0.00001464,0.00001464,0.00001464,0,0.0248629,0.0248629,0.0248629,0,0.00389805,0.00389805,0.00389805,0,0.02716532,0.02716532,0.02716532,0,0.02937976,0.02937976,0.02937976,0,4e-8,4e-8,4e-8,0,0.0000054,0.0000054,0.0000054,0,0.00021952,0.00021952,0.00021952,0,0.0027588,0.0027588,0.0027588,0,0,0,0,0,0.00002555,0.00002555,0.00002555,0,0.00008322,0.00008322,0.00008322,0,0.01885464,0.01885464,0.01885464,0,0.01009899,0.01009899,0.01009899,0,0.024,0.024,0.024,0.0001,0.0587727,0.0587727,0.0587727,0,0.01206172,0.01206172,0.01206172,4e-8,0,4e-8,4e-8,0.0000054,0,0.0000054,0.0000054,0.00021952,0,0.00021952,0.00021952,0.0027588,0,0.0027588,0.0027588,0,0,0,0,0.00002555,0,0.00002555,0.00002555,0.00008322,0,0.00008322,0.00008322,0.01885464,0,0.01885464,0.01885464,0.01009899,0,0.01009899,0.01009899,0.024,0,0.024,0.024,0.0587727,0.0001,0.0587727,0.0587727,0.01206172,0,0.01206172,0.01206172,0.1302,4e-8,4e-8,0,4e-8,0.0000054,0.0000054,0,0.0000054,0.00021952,0.00021952,0,0.00021952,0.0027588,0.0027588,0,0.0027588,0,0,0,0,0.00002555,0.00002555,0,0.00002555,0.00008322,0.00008322,0,0.00008322,0.01885464,0.01885464,0,0.01885464,0.01009899,0.01009899,0,0.01009899,0.024,0.024,0,0.024,0.0587727,0.0587727,0.0001,0.0587727,0.01206172,0.01206172,0,0.01206172,0.1302,0.1302,4e-8,4e-8,4e-8,0,0.0000054,0.0000054,0.0000054,0,0.00021952,0.00021952,0.00021952,0,0.0027588,0.0027588,0.0027588,0,0,0,0,0,0.00002555,0.00002555,0.00002555,0,0.00008322,0.00008322,0.00008322,0,0.01885464,0.01885464,0.01885464,0,0.01009899,0.01009899,0.01009899,0,0.024,0.024,0.024,0,0.0587727,0.0587727,0.0587727,0.0001,0.01206172,0.01206172,0.01206172,0,0.1302,0.1302,0.1302],\"oop\":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.00009096,0,0,0,0,0,0,0,0,0,0,0,0,0.00009096,0,0,0.05987968,0,0,0,0,0,0,0,0,0,0,0.00009096,0,0.05987968,0.05987968,0,0,0,0,0,0,0,0,0,0,0,0.00009096,0.05987968,0.05987968,0.05987968,0,0,0,0,0,0,0,0,0,0,0,0,0.00009991,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.00009991,0,0,0.14930544,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.00009991,0,0.14930544,0.14930544,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.00009991,0.14930544,0.14930544,0.14930544,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.00018476,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.00018476,0,0,0.22577475,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.00018476,0,0.22577475,0.22577475,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.00018476,0.22577475,0.22577475,0.22577475,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.00037878,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.00037878,0,0,0.12226092,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.00037878,0,0.12226092,0.12226092,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.00037878,0.12226092,0.12226092,0.12226092,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.0008598,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.0008598,0,0,0.03231252,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.0008598,0,0.03231252,0.03231252,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.0008598,0.03231252,0.03231252,0.03231252,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.14783349,0,0,0,0.17920686,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.14783349,0,0,0,0.17920686,0,0,0.35637900567,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.14783349,0,0,0,0.17920686,0,0.35637900567,0.35637900567,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.14783349,0,0,0,0.17920686,0.35637900567,0.35637900567,0.35637900567,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.00014696,0,0,0,0.00132253224,0,0,0,0.00029634,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.00014696,0,0,0,0.00132253224,0,0,0,0.00029634,0,0,0.99479947,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.00014696,0,0,0,0.00132253224,0,0,0,0.00029634,0,0.99479947,0.99479947,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.00014696,0,0,0,0.00132253224,0,0,0,0.00029634,0.99479947,0.99479947,0.99479947,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.0001749825,0,0,0,0.02602672,0,0,0,0.00129168,0,0,0,0.00009994,0.00007694,0.00007694,0.00007694,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.0001749825,0,0,0,0.02602672,0,0,0,0.00129168,0,0,0.00007694,0.00009994,0.00007694,0.00007694,0.9999,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.0001749825,0,0,0,0.02602672,0,0,0,0.00129168,0,0.00007694,0.00007694,0.00009994,0.00007694,0.9999,0.9999,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.0001749825,0,0,0,0.02602672,0,0,0,0.00129168,0.00007694,0.00007694,0.00007694,0.00009994,0.9999,0.9999,0.9999,0,0,0,0,0,0,0,0,0.0000028,0,0,0,0.00774602,0,0,0,0.21194706,0,0,0,0.50767746,0,0,0,0.03087168805,0,0,0,0.24899545,0,0,0,0.01023614,0.00835245,0.00835245,0.00835245,0.00309783,0.053064,0.053064,0.053064,0.02088955,0.41079888,0.41079888,0.41079888,0,0,0,0,0,0,0,0,0,0.0000028,0,0,0,0.00774602,0,0,0,0.21194706,0,0,0,0.50767746,0,0,0,0.03087168805,0,0,0,0.24899545,0,0,0.00835245,0.01023614,0.00835245,0.00835245,0.053064,0.00309783,0.053064,0.053064,0.41079888,0.02088955,0.41079888,0.41079888,0.9999,0,0,0,0,0,0,0,0,0,0,0.0000028,0,0,0,0.00774602,0,0,0,0.21194706,0,0,0,0.50767746,0,0,0,0.03087168805,0,0,0,0.24899545,0,0.00835245,0.00835245,0.01023614,0.00835245,0.053064,0.053064,0.00309783,0.053064,0.41079888,0.41079888,0.02088955,0.41079888,0.9999,0.9999,0,0,0,0,0,0,0,0,0,0,0,0.0000028,0,0,0,0.00774602,0,0,0,0.21194706,0,0,0,0.50767746,0,0,0,0.03087168805,0,0,0,0.24899545,0.00835245,0.00835245,0.00835245,0.01023614,0.053064,0.053064,0.053064,0.00309783,0.41079888,0.41079888,0.41079888,0.02088955,0.9999,0.9999,0.9999,0.03196237,0,0,0,0.07272478,0,0,0,0.24105549,0,0,0,0.06645875,0,0,0,0.30416848,0,0,0,0.3980053,0,0,0,0.08843592,0,0,0,0.00009991001,0,0,0,0.00229793,0.18204871,0.18204871,0.18204871,0.00009999,0.57226806,0.57226806,0.57226806,0.54559086,0.24014472,0.24014472,0.24014472,0.99950004,0.5073068,0.5073068,0.5073068,0,0.03196237,0,0,0,0.07272478,0,0,0,0.24105549,0,0,0,0.06645875,0,0,0,0.30416848,0,0,0,0.3980053,0,0,0,0.08843592,0,0,0,0.00009991001,0,0,0.18204871,0.00229793,0.18204871,0.18204871,0.57226806,0.00009999,0.57226806,0.57226806,0.24014472,0.54559086,0.24014472,0.24014472,0.5073068,0.99950004,0.5073068,0.5073068,0.8813,0,0,0.03196237,0,0,0,0.07272478,0,0,0,0.24105549,0,0,0,0.06645875,0,0,0,0.30416848,0,0,0,0.3980053,0,0,0,0.08843592,0,0,0,0.00009991001,0,0.18204871,0.18204871,0.00229793,0.18204871,0.57226806,0.57226806,0.00009999,0.57226806,0.24014472,0.24014472,0.54559086,0.24014472,0.5073068,0.5073068,0.99950004,0.5073068,0.8813,0.8813,0,0,0,0.03196237,0,0,0,0.07272478,0,0,0,0.24105549,0,0,0,0.06645875,0,0,0,0.30416848,0,0,0,0.3980053,0,0,0,0.08843592,0,0,0,0.00009991001,0.18204871,0.18204871,0.18204871,0.00229793,0.57226806,0.57226806,0.57226806,0.00009999,0.24014472,0.24014472,0.24014472,0.54559086,0.5073068,0.5073068,0.5073068,0.99950004,0.8813,0.8813,0.8813]}}"};