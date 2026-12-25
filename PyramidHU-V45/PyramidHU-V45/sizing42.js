;(()=>{
'use strict'
const T=window.chartTree42,root=document.getElementById('sizingControls42')
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n}
const btn=(s,click)=>{const n=el('button',s);n.type='button';n.onclick=click;return n}
const fmt=x=>x==='ai'?'All-in':x.endsWith('bb')?x.replace('bb',' bb'):x+'%'
const format=a=>T.sort(a).map(fmt).join(', ')||'None'
const kind=g=>T.kinds[g.depth]
const label=g=>T.streets[g.st]+' '+g.actor+' '+kind(g).toLowerCase()
let p,compiled,problem,dirty=new Map(),open=new Set()
function saved(m,lines){
 if(!m||!Array.isArray(lines)||!lines.length)return 'Betting lines unavailable'
 const bets=new Set(),raises=new Set()
 for(const line of lines){
  const a=line.split(' ').map(Number),i=a[0]===0?1:0
  if(!(a[i]>0))continue
  bets.add(a[i]);if(a[i+1]>a[i])raises.add(a[i+1])
 }
 const amounts=s=>[...s].sort((a,b)=>a-b).join(', ')
 const first=[...bets][0]
 return (bets.size===1?'One flop size · '+Number((100*first/m.pot).toFixed(4))+'% · ':'')+
  (bets.size?'Flop bet '+amounts(bets)+' chips':'No flop bet')+(raises.size?' · Raise to '+amounts(raises)+' chips':'')
}
function redraw(){
 compiled=null;problem=''
 try{compiled=T.compile(p)}catch(e){problem=e.message}
 const head=el('div',undefined,'sizeHeading42')
 head.append(el('strong','Bet and raise sizes'),el('small',summary()),btn('Reset sizes',()=>{const {model,board}=p;p=null;sync(model,board);api.onchange?.()}))
 root.replaceChildren(head)
 if(!p.covered)root.append(el('p','Six-max: enter bets and raises for both players on each street, or choose None. Re-raises are optional.'))
 else root.append(el('p','Standard heads-up preset for both players: flop 25%, 50%, 75%, 150% · turn 33%, 75%, 150% · river 33%, 67%, 150%, all-in. One 75% raise per street, no re-raise by default. Expand a street to edit.'))
 const note=el('details')
 note.append(el('summary','How these sizes work'),el('p','Bet = percentage of the pot. Raise = percentage of the pot after calling, added to the call. An exact bb amount is the total committed on that street. All-in uses the remaining stack.'))
 note.append(el('p','Edits apply to this player and street across all runouts. They carry over to another flop in the same matchup. Changing the matchup resets the sizes.'))
 root.append(note)
 for(let st=0;st<3;st++){
  const panel=el('details'),title=el('summary'),cols=el('div',undefined,'street42'),origins=new Set()
  panel.open=open.has(st)
  panel.ontoggle=()=>{if(panel.isConnected)panel.open?open.add(st):open.delete(st)}
  panel.append(title,cols)
  const totals=[]
  for(const actor of p.model.ipSeat?p.seats:[...p.seats].reverse()){
   const col=el('div',undefined,'side42');col.append(el('strong',actor))
   for(let depth=0;depth<3;depth++){
    const g=p.groups.get(T.key(st,actor,depth)),use=compiled?.usage.get(g.slot)
    const section=el('div',undefined,'slot42')
    const active=T.sort(g.manual??[...g.pool.filter(x=>!g.remove.includes(x)),...g.add])
    const edited=g.manual!==null||g.add.length||g.remove.length
    const names=use?[...use.keys()]:[]
    if(edited)names.push('Edited')
    if(!p.covered&&g.manual===null)names.push(depth<2?'Required':'Optional')
    if(!names.length)names.push(!active.length?'None':'Not reached')
    for(const n of names)if(n!=='Not reached')origins.add(n)
    const shown=!p.covered&&g.manual===null&&depth<2?'Enter sizes':!depth&&!active.length?'Check only':format(active)
    if(!depth)totals.push(actor+' '+shown)
    const edit=el('details'),caption=el('summary',kind(g)+' · '+shown)
    edit.append(caption)
    if(g.pool.length)edit.append(el('small','Preset: '+format(g.pool)))
    const input=el('input'),msg=el('small')
    input.placeholder='Pot % or exact bb'
    input.setAttribute('aria-label',label(g))
    input.value=dirty.get(g.slot)||''
    if(input.value)edit.open=true
    input.oninput=()=>{input.value.trim()?dirty.set(g.slot,input.value):dirty.delete(g.slot);api.onchange?.()}
    function change(op){
     try{
      const sizes=['none','reset'].includes(op)?[]:T.parse(input.value)
      if(!sizes.length&&['add','set','remove'].includes(op))throw Error('Enter a size first.')
      if(op==='reset'){g.manual=null;g.add=[];g.remove=[]}
      if(op==='none'||op==='set'){g.manual=sizes;g.add=[];g.remove=[]}
      if(op==='add'||op==='remove'){
       const add=op==='add',include=add?'add':'remove',exclude=add?'remove':'add'
       if(g.manual!==null||!p.covered)g.manual=add?T.sort([...(g.manual||[]),...sizes]):(g.manual||[]).filter(x=>!sizes.includes(x))
       else{
        g[include]=T.sort([...g[include],...sizes])
        g[exclude]=g[exclude].filter(x=>!sizes.includes(x))
       }
      }
      dirty.delete(g.slot);open.add(st);redraw();api.onchange?.()
     }catch(e){msg.textContent=e.message}
    }
    edit.append(input,el('small','Separate sizes with commas. Use % or exact bb, or type all-in.'),
      btn('Add',()=>change('add')),btn('Remove',()=>change('remove')),btn('Replace',()=>change('set')),
      btn('None',()=>change('none')),btn('Reset',()=>change('reset')),msg)
    section.append(edit,el('small',names.join(' · ')));col.append(section)
   }
   cols.append(col)
  }
  title.textContent=T.streets[st]+' · '+totals.join('  /  ')
  title.append(el('small',[...origins].join(' · ')))
  root.append(panel)
 }
 const issues=el('div');issues.id='sizeIssues42'
 if(problem)issues.append(el('p',problem))
 if(compiled?.warnings.size){
  if(p.model.pot===200&&[...p.groups.values()].some(g=>g.st===0&&!g.depth&&g.manual===null&&['25','50'].every(v=>g.pool.includes(v)&&!g.remove.includes(v))))issues.append(el('p','In a 2 bb pot, 25% is below the minimum. It becomes 1 bb, the same as 50%. The tree contains one 1 bb bet, not two choices.'))
  const detail=el('details')
  detail.open=true
  detail.append(el('summary','Stack caps, minimum raises and duplicate amounts · Review adjustments'))
  for(const [why,n] of compiled.warnings)detail.append(el('small',why+' ('+n+' occurrences)'))
  issues.append(detail)
 }
 root.append(issues)
}
function sync(m,b){
 if(p?.model.key===m.key&&p.model.pot===m.pot&&p.model.stack===m.stack){p.board=b;return}
 dirty.clear();p=T.plan(null,m,b);open=new Set(p.covered?[]:[0]);redraw()
}
function summary(){
 if(dirty.size)return 'Unapplied sizes'
 const custom=!p?.covered||[...p.groups.values()].some(g=>g.manual!==null||g.add.length||g.remove.length)
 return compiled?(custom?'Custom sizes':'Standard heads-up preset')+' · '+compiled.lines.length.toLocaleString('en-US')+' betting lines':'Review sizes'
}
function lines(m,b){
 sync(m,b)
 if(dirty.size)throw Error('Apply or clear the pending size before review.')
 if(!compiled)throw Error(problem||'Choose sizes before solving.')
 return compiled.lines.slice()
}
function tag(m,lines){
 if(!m||!lines?.length)return ''
 const label=saved(m,lines)
 return ' · '+(label.startsWith('One flop size')?label.split(' · ').slice(0,2).join(' · '):label.split(' · ')[0])
}
const api=window.sizing42={sync,summary,lines,saved,tag}
})()
