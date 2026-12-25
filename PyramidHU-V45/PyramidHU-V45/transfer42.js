;(()=>{
 'use strict'
 window.attachTransfer42=({api,list,isBusy,setBusy,getRecords})=>{
  const host=document.getElementById('transferBody42')
  if(!host)return
  function el(tag,text=''){
   const node=document.createElement(tag)
   node.textContent=text
   return node
  }
  const choices=el('div'),actions=el('div'),notice=el('p'),help=el('p')
  const save=el('button','Export selected'),load=el('button','Import solves'),toggle=el('button','Select all')
  save.type=load.type=toggle.type='button'
  save.id='export42';load.id='import42'
  choices.setAttribute('role','group')
  choices.setAttribute('aria-label','Saved solves to export')
  choices.style.cssText='max-height:220px;overflow:auto;margin:10px 0'
  actions.style.cssText='display:flex;flex-wrap:wrap;gap:8px'
  notice.setAttribute('role','status')
  notice.style.overflowWrap='anywhere'
  help.append(el('strong','Turn and river require PioSOLVER3-edge.exe 3.9.1, the exact same build that created the solve. '),
   'The solver is not included. Import only trusted files. Checksums detect damage, not who made the file. Existing saves are skipped.')
  actions.append(toggle,save,load)
  host.replaceChildren(el('p','Choose up to 100 solves for one .pysolve file. Full trees, decisions, settings and accuracy labels are included. Files can be several GB per solve.'),choices,actions,help,notice)
  let rows=[],prior,connected=false,locked=false,working=false
  function selected(){return rows.filter(x=>x.box.checked).map(x=>x.id)}
  function update(){
   const n=selected().length,disabled=working||locked||!connected
   save.textContent=n?'Export selected ('+n+')':'Export selected'
   save.disabled=disabled||!n||n>100
   load.disabled=disabled
   toggle.hidden=!rows.length||rows.length>100
   toggle.disabled=disabled
   toggle.textContent=rows.length&&n===rows.length?'Clear selection':'Select all'
   for(const {box} of rows)box.disabled=disabled||(!box.checked&&n>=100)
  }
  toggle.onclick=()=>{
   const mark=selected().length!==rows.length
   for(const {box} of rows)box.checked=mark
   update()
  }
  window.refreshTransfer42=(busy,online)=>{
   connected=online
   locked=busy
   const records=getRecords()
   if(records!==prior){
    const keep=new Set(selected())
    prior=records
    rows=[]
    choices.replaceChildren()
    for(const rec of records){
     if(!['ready','below'].includes(rec.state))continue
     const label=el('label'),box=el('input')
     box.type='checkbox';box.checked=keep.has(rec.id);box.onchange=update
     box.style.cssText='width:17px;height:17px;flex:none'
     const model=rec.config?.range43?window.Ranges43.modelFromConfig(rec.config):(rec.legacy?window.legacyInput41:window.input28)?.find(m=>m.key===rec.key)
     const title=model?.ipSeat?model.label:String(model?.label||rec.key).replace(/\bSB(?:\s*\/\s*BTN)?\b/g,'BTN')
     const quality=rec.state==='below'||rec.belowTarget||rec.stats?.accuracyReached===false?'Below target':'Target reached'
     const detail=rec.stats?.exploitPct!=null?' · '+rec.stats.exploitPct+'% of pot':''
     label.style.cssText='display:flex;align-items:center;gap:8px;padding:7px 2px;cursor:pointer'
     label.append(box,el('span',(model?.range43?'HU · '+model.source+' · ':model?.ipSeat?'Estimate · ':'Archived · Not for study · ')+title+' · '+rec.board+' · '+quality+detail+window.sizing42.tag(model,rec.config?.lines)+' · '+rec.id.slice(7,15)))
     choices.append(label)
     rows.push({box,id:rec.id})
    }
   }
   if(!rows.length)choices.textContent=connected?'No completed solves to export yet. You can still import a file.':'Connect the Windows bridge to transfer saved solves.'
   update()
  }
  async function run(saving){
   if(working||locked||!connected||isBusy())return
   const ids=selected()
   if(saving&&(!ids.length||ids.length>100))return
   working=true
   setBusy(true)
   update()
   notice.textContent='Look for the Windows file picker. Keep this page open while the bridge copies and verifies the full trees. Large files can take several minutes.'
   try{
    const r=await api(saving?'export42':'import42',saving?{ids}:{})
    if(r?.cancelled===true){notice.textContent='Transfer cancelled.';return}
    if(!r||![r.count,r.below,r.skipped].every(n=>Number.isInteger(n)&&n>=0&&n<=100)||r.below>r.count)throw Error('Transfer status unavailable. Refresh the saved list.')
    notice.textContent=(saving?'Exported ':'Imported ')+r.count+' solve'+(r.count===1?'':'s')+' ('+r.below+' below target).'+(r.skipped?' Kept '+r.skipped+' verified existing saves.':'')+(r.restored?' Restored '+r.restored+'. Prior folders retained under preserved- in Live28.':'')
    if(!saving){
     try{await list(document.getElementById('saved28')?.value)}
     catch{notice.textContent+=' Refresh the saved list to see the imported solves.'}
    }
   }catch(e){notice.textContent=e.message||'Transfer interrupted. Check the saved list.'}
   finally{working=false;setBusy(false);update()}
  }
  save.onclick=()=>run(true)
  load.onclick=()=>run(false)
  window.refreshTransfer42(isBusy(),false)
 }
})()
