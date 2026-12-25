// https://piosolver.com/docs/upi/commands/ : cumulative add_line amounts.
// No board lookups: the standard HU menu is independent of ranges and cards.
;(function(host){
'use strict'
const streets=['Flop','Turn','River'],kinds=['Bet','Raise','Re-raise']
const headsUp=new Set(['r43_srp','r43_3bp','r43_4bp','r43_limp_check','r43_limp_iso350','r43_limp_3bp','r43_limp_4bp','srp','3bp','4bp','limp_check','limp_iso350'])
const bets=[['25','50','75','150'],['33','75','150'],['33','67','150','ai']]
const compare=(a,b)=>a===b?0:a==='ai'?1:b==='ai'?-1:parseFloat(a)-parseFloat(b)||a.localeCompare(b)
const sort=s=>[...new Set(s)].sort(compare)
const key=(street,actor,depth)=>[street,actor,depth].join('/')
function parse(raw){
 const parts=raw.trim().toLowerCase().replace(/all[ -]?in/g,'ai').replace(/(\d)\s+bb/g,'$1bb').split(/[,\s/]+/).filter(Boolean)
 return sort(parts.map(s=>{
  if(s==='ai')return s
  if(!/^(?:0|[1-9]\d{0,6})(?:\.\d{1,4})?(?:%|bb)?$/.test(s))throw Error('Use pot percentages, exact bb or all-in.')
  const n=parseFloat(s)
  if(!(n>0)||s.endsWith('bb')&&!Number.isSafeInteger(Math.round(n*10000)/100))throw Error('Enter positive sizes. Exact bb amounts must be whole chips (0.01 bb).')
  return String(n)+(s.endsWith('bb')?'bb':'')
 }))
}
// Compatibility only: legacy callers may still pass a data object or index.
function index(){return new Map()}
function plan(_idx,m,b){
 const covered=headsUp.has(m.key)&&!m.ipSeat&&!m.oopSeat
 const seats=[m.oopSeat||'BB',m.ipSeat||'BTN'],groups=new Map()
 for(let st=0;st<3;st++)for(const actor of seats)for(let depth=0;depth<3;depth++){
  const slot=key(st,actor,depth)
  const pool=!covered||depth===2?[]:depth===1?['75']:[...bets[st]]
  groups.set(slot,{slot,st,actor,depth,pool,decisions:[],played:[],add:[],remove:[],manual:null})
 }
 return {model:m,board:b,seats,groups,exact:undefined,covered,minima:undefined}
}
function chips(value,amount){
 const [whole,part='']=value.split('.'),den=10**part.length*100
 const num=Number(whole+part)
 if(!Number.isSafeInteger(amount*num+den/2))throw Error('Size exceeds integer precision.')
 return Math.floor((amount*num+den/2)/den)
}
function compile(p){
 const {pot,stack}=p.model,out=new Set(),warnings=new Map(),usage=new Map()
 const warn=s=>warnings.set(s,(warnings.get(s)||0)+1)
 if(!p.covered&&[...p.groups.values()].some(g=>g.depth<2&&g.manual===null))
  throw Error('This matchup requires manual sizing. Enter sizes or explicitly choose no bet or raise for each player and street.')
 const menus=new Map()
 function choices(st,player,depth){
  const slot=key(st,p.seats[player],depth),g=p.groups.get(slot)
  if(!g)return []
  if(menus.has(slot))return menus.get(slot)
  const manual=g.manual!==null
  const selected=manual?sort(g.manual):sort(g.pool.filter(s=>!g.remove.includes(s)).concat(g.add))
  const sizes=selected.map(size=>({size,standard:!manual&&g.pool.includes(size)&&!g.add.includes(size)}))
  const used=new Map()
  for(const {size,standard} of sizes){
   const origin=standard?'Standard preset':'Entered sizes'
   if(!used.has(origin))used.set(origin,new Set())
   used.get(origin).add(size)
  }
  if(!used.size)used.set(manual?'Entered sizes':'Standard preset',new Set())
  usage.set(slot,used)
  menus.set(slot,sizes)
  return sizes
 }
 function emit(line){
  const s=line.join(' ')
  if(s.length>256)throw Error('Line exceeds the bridge limit of 256 characters. Remove a size to continue.')
  out.add(s)
  if(out.size>65536)throw Error('More than 65,536 betting lines. Choose sizes to remove. Nothing was dropped or started.')
 }
 function street(st,base,prefix){
  if(st<2)street(st+1,base,[...prefix,base,base])
  function action(player,high,delta,line,depth){
   const edges=new Set()
   for(const {size:s,standard} of choices(st,player,depth)){
    const fixed=s.endsWith('bb')
    // At a bet, high equals the street baseline. Facing a wager, matching
    // first gives pot+2*high; the raise percentage is additional to the call.
    let next=s==='ai'?stack:fixed?base+Math.round(parseFloat(s)*100):high+chips(s,pot+2*high)
    if(standard&&!depth&&next<stack&&next-high<100){
     warn(s+'% is below 1 bb on some lines; the preset uses the minimum bet')
     next=Math.min(stack,high+100)
    }
    if(next>stack){
     if(fixed){warn(s+' cannot fit in the remaining stack on some lines');continue}
     warn(s+'% reaches the stack and becomes all-in');next=stack
    }
    if(next<=high||next!==stack&&next-high<(depth?delta:100)){
     warn(s+(fixed?'':'%')+' is below the legal minimum on some lines');continue
    }
    if(edges.has(next))warn('Equivalent chip amounts share a single action')
    edges.add(next)
   }
   for(const next of [...edges].sort((a,b)=>a-b)){
    const before=out.size,wager=[...line,next]
    if(next!==stack){
     if(st<2)street(st+1,next,[...wager,next])
     if(depth<2)action(1-player,next,next-high,wager,depth+1)
    }
    if(before===out.size)emit(wager)
   }
  }
  action(1,base,0,[...prefix,base],0)
  action(0,base,0,prefix,0)
 }
 street(0,0,[])
 if(!out.size)throw Error('No legal wagers remain. Enter a bet size before solving.')
 return {lines:[...out],warnings,usage}
}
const lib={index,plan,compile,parse,sort,key,streets,kinds}
if(host)host.chartTree42=lib
if(typeof module!=='undefined')module.exports=lib
})(typeof window==='undefined'?null:window)
