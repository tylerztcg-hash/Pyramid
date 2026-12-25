function lookupBoard(pot,raw,hand,pos){
 const cards=t=>t.match(/../g)||[],clean=s=>s.replace(/\s/g,'').toUpperCase().replace(/[CDHS]/g,c=>c.toLowerCase())
 const f=clean(raw),h=clean(hand),p=pos.trim().toUpperCase().replace('BTN','SB')
 if(!/^(?:[AKQJT2-9][cdhs]){3}$/.test(f)||new Set(cards(f)).size!==3)return {error:'Enter three different cards, e.g. As7d2c.'}
 if(!['BB','SB'].includes(p)||parse(hand)==='?')return {error:'Check the hand and position first.'}
 if(h.length===4&&cards(h).some(c=>cards(f).includes(c)))return {error:'Hand and flop share a card.'}
 const id=cards(f).sort().join(''),found=window.WIZ.boards[pot][id]
 if(!found)return {error:'No saved strategy for this flop. No substitute shown.'}
 const query=[pot,h?(p==='SB'?'BTN':p):'',h.length===4?h:parse(hand),f].filter(Boolean).join(' ')
 return {found,query}
}
function findBoard(){
 const {error,found,query}=lookupBoard($('pot').value,$('flop').value,$('hand').value,$('pos').value)
 const link=$('go')
 link.hidden=!!error;link.removeAttribute('href')
 if(!error)link.href='Library.html#'+encodeURIComponent(query)
 $('status').textContent=error||(found.same?'Saved flop: ':'Equivalent suits. Hand and board mapped together to ')+found.f+'. Reference charts, not HU27 ranges.'
}
for(const el of ['hand','pos','flop','pot'])$(el).addEventListener('input',()=>{
 $('go').hidden=true;$('go').removeAttribute('href');$('status').textContent='75 saved flops per pot. This lookup does not run Pio.'
})
$('find').onclick=findBoard
$('flop').onkeydown=e=>{if(e.key==='Enter')findBoard()}
