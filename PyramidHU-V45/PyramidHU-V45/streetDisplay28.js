/* One Pio decision, no solver or network access. All monetary amounts in chips. */
(() => {
  'use strict';
  const ranks = 'AKQJT98765432', suits = 'shdc', glyph = '♠♥♦♣';
  const deck = [...suits].flatMap(s => [...ranks].map(r => r + s));
  const card = /^[2-9TJQKA][cdhs]$/;
  const actors = ['IP', 'OOP'];
  const finite = Number.isFinite;
  const positive = n => finite(n) && n > 0;
  const need = ok => { if (!ok) throw Error('Invalid street data'); };
  const compact = s => (Array.isArray(s) ? s.join('') : String(s || '')).replace(/\s/g, '');
  const pct = x => !finite(x) ? '—' : x > 0 && x < .0005 ? '<0.1%' :
    x > .9995 && x < .9999995 ? '>99.9%' : +(x * 100).toFixed(1) + '%';
  const value = x => !finite(x) ? '—' : x && Math.abs(x) < .005 ? x.toPrecision(2) : x.toFixed(2);
  const vec = raw => {
    const v = typeof raw === 'string' ? raw.trim().split(/\s+/) : raw;
    need(v && v.length === 1326);
    return Array.from(v, x => typeof x === 'number' || (typeof x === 'string' && x.trim()) ? +x : NaN);
  };
  function classify(a, b) {
    const x = a[0], y = b[0];
    if (x === y) return x + y;
    return (ranks.indexOf(x) < ranks.indexOf(y) ? x + y : y + x) + (a[1] === b[1] ? 's' : 'o');
  }
  function parse(raw) {
    const s = compact(raw).toUpperCase().replace(/10/g, 'T').replace(/[♠♥♦♣]/g, g => suits[glyph.indexOf(g)].toUpperCase());
    if (!s) return {hand:'', group:''};
    if (/^([2-9TJQKA])\1$/.test(s)) return {hand:s, group:s};
    if (/^[2-9TJQKA]{2}[SO]$/.test(s) && s[0] !== s[1]) {
      const group = classify(s[0]+'s', s[1]+(s[2]==='S' ? 's' : 'c'));
      return {hand:group, group};
    }
    if (/^(?:[2-9TJQKA][CDHS]){2}$/.test(s)) {
      const a = s[0]+s[1].toLowerCase(), b = s[2]+s[3].toLowerCase();
      if (a !== b) return {hand:a+b, group:classify(a,b), a,b};
    }
    return null;
  }
  function previous(id) {
    if (id === 'r:0') return '';
    const path = id.split(':');
    if (card.test(path.pop())) path.pop(); // Never request the intervening chance node.
    return path.join(':');
  }
  function model(payload) {
    const {node:n, handOrder:h} = payload;
    need(n && actors.includes(n.actor) && Array.isArray(h) && h.length===1326);
    const id = n.id, actor = n.actor, other = actor==='IP' ? 'OOP' : 'IP';
    const board = compact(n.board || payload.board);
    need(/^(?:[2-9TJQKA][cdhs]){3,5}$/.test(board));
    if (payload.board != null) need(compact(payload.board)===board.slice(0,6));
    const cards = board.match(/../g), blocked = new Set(cards);
    need(cards.length===blocked.size && /^r:0(?::(?:c|b\d+|[2-9TJQKA][cdhs]))*$/.test(id));
    const path = id.split(':').slice(2);
    need(path.filter(x => card.test(x)).join('')===board.slice(6));
    const seats = payload.seats || {};
    const seat = side => seats[side] || seats[side.toLowerCase()] || seats[actors.indexOf(side)] || (side==='IP' ? 'BTN' : 'BB');
    const name = side => seat(side)===side ? side : seat(side)+' · '+side;
    const reach = {IP:vec(n.ip), OOP:vec(n.oop)}, weights = vec(n.matchups), ev = vec(n.ev);
    const groups = new Map(), index = new Map(), dead = [];
    const all = h.map((hand,i) => {
      const a = hand.slice(0,2), b = hand.slice(2);
      need(card.test(a) && card.test(b) && a!==b && !index.has(hand));
      index.set(hand,i); index.set(b+a,i);
      const key = classify(a,b);
      if (!groups.has(key)) groups.set(key,[]);
      groups.get(key).push(i);
      dead[i] = blocked.has(a) || blocked.has(b);
      need(actors.every(side => finite(reach[side][i]) && reach[side][i]>=0 && reach[side][i]<=1.000001));
      need(finite(weights[i]) && weights[i]>=0);
      return i;
    });
    need(Array.isArray(n.actions) && n.actions.length && n.strategy.length===n.actions.length);
    const meta = n.children || [];
    const facing = /^b\d+$/.test(path.at(-1));
    // Pio bet IDs accumulate chips from the flop; display street-local amounts.
    let base=0, committed=0, prior=0, turn='OOP';
    for (const token of path) {
      if (card.test(token)) { base=prior=committed; turn='OOP'; continue; }
      if (token.startsWith('b')) {
        prior=committed; committed=+token.slice(1);
        need(Number.isSafeInteger(committed) && committed>prior);
      }
      turn=turn==='OOP'?'IP':'OOP';
    }
    need(actor===turn);
    const blind = positive(payload.chipsPerBB) ? payload.chipsPerBB : null;
    const startingPot = +String(meta[4] || '').trim().split(/\s+/)[2];
    if (positive(payload.flopPot)) need(startingPot===payload.flopPot);
    const pot = positive(startingPot) ? startingPot+committed+(facing?prior:committed) : null;
    const behind = {};
    if (positive(payload.flopStack)) {
      need(committed>=prior && committed<=payload.flopStack);
      behind[actor]=payload.flopStack-(facing?prior:committed);
      behind[other]=payload.flopStack-committed;
    }
    // Keep passive/fold hues reserved. Stack-sized wagers have a dedicated tone
    // regardless of action order and do not consume a non-jam size's color.
    const tones=['#37d698','#86e684','#33c4be','#ff7386','#f294cf','#f58962'];
    let raise = 0;
    const wagerTone = i => tones[i] || 'hsl('+(i%2?330:120)+' 68% '+(49+((i>>1)%30))+'%)';
    const actions = n.actions.map((a,j) => {
      const token = a.id.split(':').pop(), off=j*7;
      const type = String(meta[off+2] || '').trim();
      const count = /^(\d+) children?$/.exec(String(meta[off+5] || '').trim());
      const size = count ? +count[1] : -1;
      const fold = token==='f', passive = token==='c';
      const label = fold ? 'Fold' : passive ? (facing ? 'Call' : 'Check') :
        (facing ? 'Raise to ' : 'Bet ') + (+token.slice(1)-base);
      const allIn = !fold && !passive && positive(payload.flopStack) && +token.slice(1)===payload.flopStack;
      const color = fold ? '#579ffb' : passive ? '#f8cf58' : allIn ? '#c49aff' : wagerTone(raise++);
      const p = vec(n.strategy[j]), w = vec(a.matchups), v = vec(a.ev);
      need(a.id===id+':'+token && /^(?:b\d+|c|f)$/.test(token));
      need(p.every(t => finite(t) && t>=0 && t<=1.000001) && w.every(t => finite(t) && t>=0));
      const valid = meta.length===7*n.actions.length && meta[off+1]===a.id &&
        !/INCOMPLETE_TREE/.test(meta[off+6]) &&
        compact(meta[off+3])===board && (!n.childIds || n.childIds[j]===a.id);
      if (positive(payload.flopPot)) {
        need(valid && (!fold || facing));
        const amount=fold?prior:passive?committed:+token.slice(1);
        if (!fold && !passive) need(amount>committed && amount<=payload.flopStack);
        const chips=String(meta[off+4]).trim().split(/\s+/).map(Number);
        need(chips.length===3 && chips[2]===startingPot &&
          chips[actor==='OOP'?0:1]===amount && chips[actor==='OOP'?1:0]===committed);
      }
      let kind = 'unknown';
      if (valid && type==='END_NODE' && size===0) kind='end';
      if (valid && type===other+'_DEC' && size>0 && !fold) kind='next';
      if (valid && type==='SPLIT_NODE' && passive && cards.length<5 && size>0) kind='split';
      return {id:a.id, label, allIn, color, p, w, v, kind};
    });
    // Small-strategy exports are rounded. Require a consistent parent and
    // branch distribution without inventing EV for zero-weight combos.
    need(new Set(actions.map(a=>a.id)).size===actions.length);
    need(actions.some(a=>a.id===id+':c'));
    if (facing) need(actions.some(a=>a.id===id+':f'));
    // Count compatible opposing hands after removing board and both hole cards.
    // The exact opposing combo belongs to both card totals, so add it back once.
    const used=new Map();
    let totalOpp=0;
    for (const i of all) if (!dead[i]) {
      const w=reach[other][i];
      totalOpp+=w;
      for (const c of [h[i].slice(0,2),h[i].slice(2)]) used.set(c,(used.get(c)||0)+w);
    }
    for (const i of all) {
      const mass=weights[i];
      const available=dead[i]?0:totalOpp-used.get(h[i].slice(0,2))-used.get(h[i].slice(2))+reach[other][i];
      const expected=reach[actor][i]*Math.max(0,available);
      need(Math.abs(mass-expected)<=1e-8+0.0002*expected);
      if (payload.startRanges && id==='r:0' && !dead[i]) {
        for (const side of actors)
          need(Math.abs(reach[side][i]-payload.startRanges[side][i])<=0.00001);
      }
      if (!mass) { need(actions.every(a=>a.w[i]===0)); continue; }
      need(!dead[i] && reach[actor][i]>0 && finite(ev[i]));
      let freq=0, weighted=0;
      for (const a of actions) {
        freq+=a.p[i];
        need(Math.abs(a.w[i]/mass-a.p[i])<=0.0001);
        if (a.w[i]>0) {
          need(finite(a.v[i]));
          weighted+=a.w[i]*a.v[i];
        }
      }
      need(Math.abs(freq-1)<=0.001 && Math.abs(weighted/mass-ev[i])<=0.01);
    }
    function summarize(ids) {
      const live = ids.filter(i => !dead[i]);
      const sum = (list,fn) => list.reduce((a,i) => a+fn(i),0);
      const usable = live.filter(i => positive(weights[i]) && positive(reach[actor][i]));
      const total = sum(usable,i => weights[i]);
      const mean = (w,v) => {
        let mass=0, numerator=0;
        for (const i of usable) if (positive(w[i])) {
          if (!finite(v[i])) return null;
          mass+=w[i]; numerator+=w[i]*v[i];
        }
        return mass ? numerator/mass : null;
      };
      const result = {live:live.length, total, ev:mean(weights,ev),
        mix:actions.map(a => ({
          frequency:total ? sum(usable,i => weights[i]*a.p[i])/total : null,
          ev:mean(a.w,a.v)
        }))};
      for (const side of actors) result[side] = sum(live,i => reach[side][i]);
      return result;
    }
    function select(raw) {
      const q = parse(raw);
      if (!q || !q.hand) return q;
      q.ids = groups.get(q.group);
      q.exact = q.a ? index.get(q.hand) : -1;
      q.stats = summarize(q.a ? [q.exact] : q.ids);
      return q;
    }
    return {id,h,actor,other,name,cards,blocked,dead,groups,actions,select,summarize,whole:summarize(all),
      pot,blind,behind,toCall:facing?committed-prior:0};
  }

  // A hand is an inspection filter, never an input to the strategy calculation.
  // Position is '' (follow the action), IP or OOP. Null means invalid typed text.
  let listSerial=0;
  const shortName=(m,side)=>m.name(side).replace(/ · (IP|OOP)$/,'');
  function seatFor(m,text) {
    const normalize=s=>String(s).toUpperCase().replace(/\s/g,'');
    const key=normalize(text ?? '');
    if (!key || key==='AUTO' || key==='FOLLOWACTION') return '';
    const matches=actors.filter(side=>{
      const name=shortName(m,side);
      return [side,name,...name.split('/')].some(part=>normalize(part)===key);
    });
    return matches.length===1?matches[0]:null;
  }
  // Only street starts are linkable. A deal's parent is a chance node, not a decision.
  function pathFor(m) {
    const parts=m.id.split(':').slice(2);
    const streets=[{path:'r:0',name:'Flop',steps:[]}];
    let path='r:0', base=0, wager=0, side='OOP';
    for (const token of parts) {
      path+=':'+token;
      if (card.test(token)) {
        streets.push({path,name:streets.length===1?'Turn':'River',steps:[]});
        base=wager; side='OOP'; continue;
      }
      const facing=wager>base;
      let action=facing?'called':'checked';
      if (token.startsWith('b')) {
        wager=+token.slice(1);
        action=(facing?'raised to ':'bet ')+(wager-base);
      }
      streets.at(-1).steps.push(shortName(m,side)+' '+action);
      side=side==='OOP'?'IP':'OOP';
    }
    return streets;
  }

  const styles = `
  .sd28{--ink:#eff4fb;--muted:#a6b8ce;--line:#334356;--panel:#172231;--accent:#70e6cb;box-sizing:border-box;background:#0d151f;color:var(--ink);font:13px/1.4 system-ui,sans-serif;font-variant-numeric:tabular-nums;padding:12px;border:1px solid var(--line);border-radius:12px;margin:auto;max-width:1240px;container-type:inline-size;text-align:left;color-scheme:dark}
  .sd28 *{box-sizing:border-box}
  .sd28 button,.sd28 input{appearance:none;background:var(--panel);border:1px solid var(--line);border-radius:6px;margin:0;min-height:0;min-width:0;height:auto;padding:6px 10px;font:inherit;line-height:1.35;letter-spacing:normal;text-transform:none;color:inherit;box-shadow:none;cursor:pointer;white-space:normal}
  .sd28 button:disabled{cursor:default}
  .sd28 button:not(:disabled):hover,.sd28 button:focus-visible,.sd28 input:focus-visible,.sd28 button[aria-pressed=true]{outline:2px solid var(--accent);outline-offset:-2px;z-index:1}
  .sd28 input{width:142px;background:#0a111b;cursor:text;font-size:16px}
  .sd28 .row28{display:flex;align-items:center;gap:7px;flex-wrap:wrap}
  .sd28 .space28{justify-content:space-between}
  .sd28 .mt28{margin-top:9px}
  .sd28 .sub28{font-size:12px;color:var(--muted);overflow-wrap:anywhere}
  .sd28 .accent28{font-weight:700;color:var(--accent)}
  .sd28 .warn28{color:#ffd280}
  .sd28 .cards28{display:inline-flex;gap:3px;align-items:center}
  .sd28 .board28 span{font-size:19px;background:#233145;padding:3px 7px;border-radius:5px}
  .sd28 .cards28 span,.sd28 .deck28 button{font-weight:750}
  .sd28 .s28s{color:#f6f8ff}.sd28 .s28h{color:#ff898e}.sd28 .s28d{color:#79baff}.sd28 .s28c{color:#61e2ac}
  .sd28 .choices28{gap:5px}
  .sd28 .combo28{padding:5px 8px;font-size:14px}
  .sd28 .combo28:disabled,.sd28 .deck28 button:disabled{opacity:.35;text-decoration:line-through}
  .sd28 .actions28{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,235px),1fr));gap:8px}
  .sd28 .act28{text-align:left;border-top:3px solid var(--tone);padding:10px 12px}
  .sd28 .act28:disabled{opacity:1;background:#141f2d}
  .sd28 .stat28{display:grid;grid-template-columns:1fr auto minmax(82px,auto);align-items:baseline;gap:6px;text-align:right;margin-top:5px}
  .sd28 .stat28>:first-child{text-align:left}
  .sd28 .deck28,.sd28 .grid28{display:grid;grid-template-columns:repeat(13,minmax(0,1fr));gap:2px}
  .sd28 .deck28{max-width:680px;margin:7px auto}
  .sd28 .deck28 button{padding:6px 0;font-size:clamp(10px,3cqw,15px)}
  .sd28 .duo28{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
  .sd28 .grid28{margin-top:6px;container-type:inline-size}
  .sd28 .cell28{position:relative;overflow:hidden;border-radius:3px;border:none;background:#202d3d;text-align:center;padding:0;aspect-ratio:1.25;display:grid;place-items:center;color:#f5f8fc}
  .sd28 .cell28 .ink28{position:relative;font-size:clamp(9px,2.65cqw,14px);font-weight:650;text-shadow:0 1px 3px #061420,0 0 2px #061420}
  .sd28 .cell28 .fill28{position:absolute;inset:auto 0 0;opacity:.76}
  .sd28 .cell28.empty28{color:#8394a7;background:#16202d}
  .sd28 .cell28[aria-pressed=true]{outline-color:white}
  .sd28 .run28:not(:empty){padding:9px;margin-top:9px;background:#111e2b;border:1px solid var(--line);border-radius:8px}
  .sd28 .actor33{font-size:16px;padding:6px 10px;border-radius:7px;background:#143634;color:#96f6d4}
  .sd28 .trail33 button{border:none;padding:3px 7px;color:#c8daed;font-size:12px}
  .sd28 .inspect33{border-top:1px solid var(--line);padding-top:10px;gap:8px 12px}
  .sd28 .inspect33 label{display:flex;align-items:center;gap:7px;font-weight:600;min-width:0}
  .sd28 .inspect33 input{width:157px;font-weight:400}
  .sd28 .inspect33 .position33{width:145px}
  .sd28 input[aria-invalid=true]{border-color:#ffad79}
  .sd28 .inspect33 input::placeholder{color:#a6b8ce;font-size:13px}
  .sd28 .inspect33 .follow33{color:var(--accent)}
  .sd28 .summary33{gap:5px 10px}
  .sd28 .summary33:empty,.sd28 .choices28:empty,.sd28 [hidden]{display:none}
  .sd28 .summary33 .cards28{font-size:17px}
  .sd28 .title33{margin-top:13px}
  .sd28 .title33 strong,.sd28 .act28 strong{font-size:15px}
  .sd28 .stat28 span:last-child{color:#c3d3e6}
  .sd28 .stat28.hand33{border-top:1px solid #314358;padding-top:5px}
  .sd28 .stat28.hand33 .sub28{font-size:13px;color:var(--ink)}
  .sd28 .explainer33{margin-top:10px;font-size:12px;color:#b7cbdf}
  .sd28 .explainer33 summary{color:#c8daed;cursor:pointer}
  .sd28 .explainer33 p{margin:6px 0;color:inherit}
  .sd28 .duo28{margin-top:14px}
  .sd28 .panel28{min-width:0}
  .sd28 .cell28 .ink28{font-weight:700;text-shadow:0 1px 2px #071423,0 0 3px #071423}
  .sd28 .cell28 .fill28{opacity:.68}
  .sd28 .grid28{gap:2px}
  .sd28 .panel28 .row28{align-items:baseline}
  .sd28 .cell28.pinned33[aria-pressed=true]{outline:2px solid #b8f576}
  @container (max-width:690px){.sd28 .duo28{grid-template-columns:1fr}.sd28 .board28 span{font-size:16px}.sd28 .actions28{grid-template-columns:1fr}.sd28 .grid28{gap:1px}.sd28 .act28{padding:8px 10px}.sd28 .inspect33 label{flex-direction:column;align-items:start;gap:4px}.sd28 .inspect33{align-items:end;gap:7px}.sd28 .inspect33 input,.sd28 .inspect33 .position33{width:min(42cqw,150px)}}
  @container (max-width:370px){.sd28 .inspect33 label{flex:1 1 40%}.sd28 .inspect33 input,.sd28 .inspect33 .position33{width:100%}.sd28 .cell28 .ink28{font-size:9px}}
  `;
  function displayStreet28(container, payload, onNode, hand='') {
    const el = (tag,cls='',txt='') => {
      const e = document.createElement(tag);
      e.className=cls; e.textContent=txt; return e;
    };
    const box = cls => el('div',cls);
    const sub = text => el('span','sub28',text);
    const btn = (text,cb,cls='') => {
      const e=el('button',cls,text);
      e.type='button'; e.disabled=!cb;
      if (cb) e.onclick=cb;
      return e;
    };
    const root=box('sd28');
    root.append(el('style','',styles));
    container.replaceChildren(root);
    let m;
    try { m=model(payload); }
    catch { root.append(el('div','warn28','Street data unavailable. Check the board, hand order and decision vectors.')); return false; }
    const {id,h,actor,other,cards,whole,actions}=m;
    const street = ['Flop','Turn','River'][cards.length-3], next = cards.length===3?'turn':'river';
    const print = c => c[0]+glyph[suits.indexOf(c[1])];
    function paint(list,cls='') {
      const e=el('span','cards28 '+cls);
      for (const c of list) e.append(el('span','s28'+c[1],print(c)));
      return e;
    }
    let selected, openSplit=null, lastHand;
    let preference=seatFor(m,payload.handSeat), remembered=preference ?? '';
    const inspecting=()=>preference===null ? null : preference || actor;
    const actorName=shortName(m,actor);
    const move = path => {
      if (preference===null) { position.focus();return; }
      if (!selected) { input.focus();return; }
      onNode(path, selected.hand, preference);
    };
    const top=box('row28 space28'), left=box('row28'), parent=previous(id);
    left.append(btn('← Back',parent ? ()=>move(parent) : null),el('strong','',street),paint(cards,'board28'));
    const units=v=>String(v)+(m.blind?' ('+Number((v/m.blind).toFixed(2))+' bb)':'');
    if (m.pot) left.append(sub('Pot '+units(m.pot)+(m.toCall?' · '+units(m.toCall)+' to call':'')));
    top.append(left,el('strong','actor33',m.name(actor)+' to act'));
    root.append(top);
    const history=pathFor(m);
    if (parent) {
      const trail=box('row28 mt28 trail33');
      for (const step of history) if (step.path!==id) {
        const b=btn(step.name+' start',()=>move(step.path));
        b.title='Go back to the first decision on the '+step.name.toLowerCase();
        trail.append(b);
      }
      const recent=history.at(-1).steps.length?history.at(-1):history.at(-2);
      if (recent?.steps.length) trail.append(sub(recent.name+': '+recent.steps.join(' · ')));
      root.append(trail);
    }
    const inspect=box('row28 mt28 inspect33'), input=el('input'), summary=box('row28 mt28 summary33');
    input.placeholder='Jc9d, J9o, QJs, 88'; input.autocomplete='off'; input.spellcheck=false;
    input.setAttribute('aria-label','Inspect a hand or hand class');
    const position=el('input','position33'), suggestions=el('datalist');
    suggestions.id='positions33-'+(++listSerial);
    for (const side of actors) {
      const option=el('option');option.value=shortName(m,side);
      option.label=side==='IP'?'In position':'Out of position';
      suggestions.append(option);
    }
    position.placeholder='Auto: '+actorName;
    position.setAttribute('aria-label','Position');
    position.setAttribute('list',suggestions.id);
    position.autocomplete='off';position.spellcheck=false;
    position.value=preference===null?String(payload.handSeat):preference?shortName(m,preference):'';
    const handLabel=el('label','','Hand'), posLabel=el('label','','Position');
    handLabel.append(input);posLabel.append(position);
    const follow=btn('Follow action',()=>changeSeat(''),'follow33');
    inspect.append(handLabel,posLabel,suggestions,btn('Clear',()=>setHand('')),follow);
    const choices=box('row28 choices28 mt28'), actionRow=box('actions28 mt28'), run=box('run28');
    summary.setAttribute('aria-live','polite'); run.setAttribute('aria-live','polite');
    const tiny35=x=>x>0 && x<0.01;
    const combos35=x=>tiny35(x)?'<0.01':x.toFixed(2);
    const rare35=actors.filter(side=>tiny35(whole[side]));
    if (rare35.length) {
      const who35=rare35.map(side=>shortName(m,side)).join(' and ');
      const warning35=el('div','rare35 mt28','Very low reach: '+who35+' '+(rare35.length===1?'has':'each have')+' less than 0.01 weighted combos. Treat small EV differences cautiously.');
      warning35.style.color='#ffbf99';
      root.append(inspect,summary,choices,warning35);
    } else root.append(inspect,summary,choices);
    const actionTitle=box('row28 space28 title33');
    actionTitle.append(el('strong','',actorName+' decisions'),sub('Whole range EV '+value(whole.ev)+' chips'+
      (m.blind?' · '+m.blind+' chips = 1 bb':'')));
    root.append(actionTitle,actionRow,run);
    const note=el('details','explainer33');
    note.append(el('summary','','How to read the percentages and EV'),
      el('p','','The range is all hands the player can hold here. Each percentage shows how often the player takes that action, weighted by compatible opposing hands. A selected hand has its own row only when its player is acting.'),
      el('p','','Reach is the weight left for a hand after earlier decisions, not its chance of winning. For a group such as QJs, it is averaged across unblocked suits. Leave Position blank to follow whoever acts next.'),
      el('p','','EV means expected value in chips. It includes chips invested since the flop, so even folding can have a negative EV. Action EV averages only hands taking that action. A dash means no supported value, not zero.'),
      el('p','','OOP acts first on each street. IP acts second. Select an action to study its next decision; this does not change the solve.'));
    note.append(el('p','','Weighted combos add up the reach of each unblocked hand. Two hands at 50% reach count as one weighted combo. Less than 0.01 means the range is very small, not empty. The smallest positive fills are enlarged for visibility.'));
    for (const step of history) if (step.steps.length)
      note.append(el('p','',step.name+': '+step.steps.join(' · ')));
    note.append(sub('Decision ID: '+id));
    const duo=box('duo28 mt28');
    root.append(note,duo);
    const cells=[];
    function paintGrid(side) {
      const panel=box('panel28'), heading=box('row28 space28'), grid=box('grid28');
      const acting=side===actor;
      heading.append(el('strong',acting?'accent28':'',m.name(side)+(acting?' · Strategy':' · Reach only')),
        sub((finite(m.behind[side])?units(m.behind[side])+' behind · ':'')+combos35(whole[side])+' weighted combos'));
      panel.append(heading,grid); duo.append(panel);
      for (const [row,x] of [...ranks].entries()) for (const [col,y] of [...ranks].entries()) {
        const key=row===col?x+x:row<col?x+y+'s':y+x+'o';
        const stats=m.summarize(m.groups.get(key)), avg=stats.live?stats[side]/stats.live:0;
        const active=avg>0 && (!acting || stats.total>0);
        const e=btn('',()=>{
          if (inspecting()!==side) changeSeat(side,false,false);
          setHand(key);
        },'cell28'+(active?'':' empty28'));
        const lines=[key,m.name(side)+' reach '+(stats.live?pct(avg):'· blocked')];
        if (active) {
          const fill=el('span','fill28');
          fill.style.height=Math.min(100,Math.max(5,avg*100))+'%';
          if (acting) {
            let pos=0;
            const stops=stats.mix.map((s,j)=>{
              const start=pos; pos+=s.frequency*100;
              lines.push(actions[j].label+(actions[j].allIn?' · All-in':'')+' '+pct(s.frequency)+' · EV '+value(s.ev));
              return actions[j].color+' '+start+'% '+pos+'%';
            });
            fill.style.background=stops.length>1?'linear-gradient(to right,'+stops.join(',')+')':actions[0].color;
          } else fill.style.background='#686868';
          e.append(fill);
        }
        e.title=lines.join('\n'); e.setAttribute('aria-label',lines.join(', '));
        e.append(el('span','ink28',key)); cells.push({e,key,side,baseClass:e.className}); grid.append(e);
      }
    }
    actors.forEach(paintGrid);
    root.append(el('div','sub28 mt28','Select a square to inspect that player’s hand. Height shows reach. Colors on the acting player’s grid match the actions above. Suited hands are above the diagonal, offsuit hands below.'));
    function pickCard() {
      run.replaceChildren();
      const a = openSplit;
      if (!a) return;
      const row=box('row28 space28'), picker=box('deck28');
      row.append(el('strong','',a.label+' · Choose the '+next),btn('Cancel',()=>{ openSplit=null; pickCard(); }));
      for (const c of deck) {
        const dead=m.blocked.has(c) || selected?.a===c || selected?.b===c;
        const b=btn(print(c),dead?null:()=>move(a.id+':'+c),'s28'+c[1]);
        b.title=c+(dead?' · unavailable':''); picker.append(b);
      }
      run.append(row,picker);
    }
    function drawActions() {
      actionRow.replaceChildren();
      actions.forEach((a,j)=>{
        const status={next:'Continue →',split:'Pick '+next+' →',end:'Hand ends',unknown:'Unavailable'}[a.kind];
        const click = a.kind==='next' ? ()=>move(a.id) : a.kind==='split' ? ()=>{ openSplit=a; pickCard(); } : null;
        const e=btn('',click,'act28'), header=box('row28 space28');
        e.style.setProperty('--tone',a.color);
        const amount=/^(Bet |Raise to )(\d+)$/.exec(a.label);
        const label=el('strong','',amount?amount[1]+units(+amount[2])+(a.allIn?' · All-in':''):a.label); label.style.color=a.color;
        header.append(label,sub(status)); e.append(header);
        function stat(name,s,isHand=false) {
          const r=box(isHand?'stat28 hand33':'stat28');
          const ev=el('span','','EV '+value(s.ev));
          ev.title=finite(s.ev)?'Expected value: '+value(s.ev)+' chips'+
            (m.blind?' ('+value(s.ev/m.blind)+' bb)':''):'No supported EV for this action';
          r.append(sub(name),el('strong','',pct(s.frequency)),ev);
          e.append(r);
        }
        stat('Whole range',whole.mix[j]);
        if (inspecting()===actor && selected?.stats?.total>0) stat(selected.hand,selected.stats.mix[j],true);
        actionRow.append(e);
      });
    }
    function changeSeat(raw,typing=false,refresh=true) {
      preference=seatFor(m,raw);
      if (!typing && preference!==null) position.value=preference?shortName(m,preference):'';
      if (refresh) setHand(input.value,true);
      if (preference!==null && remembered!==preference) {
        remembered=preference;
        if (typeof payload.onSeatChange==='function') payload.onSeatChange(preference);
      }
    }
    function setHand(raw,typing=false) {
      selected=m.select(raw);
      if (!typing) input.value=selected?.hand ?? String(raw);
      summary.replaceChildren(); choices.replaceChildren();
      const stats=selected?.stats;
      const q=selected, side=inspecting();
      follow.hidden=preference==='';
      input.setAttribute('aria-invalid',String(!q));
      position.setAttribute('aria-invalid',String(!side));
      if (!side) summary.append(el('span','warn28','Choose '+shortName(m,'IP')+' or '+shortName(m,'OOP')+', or clear Position to follow the action.'));
      else if (!q) summary.append(el('span','warn28','Use two distinct cards, a pair or a suited/offsuit class.'));
      else if (stats) {
        summary.append(el('strong','',m.name(side)),q.a?paint([q.a,q.b]):el('strong','',q.group));
        if (!stats.live) summary.append(el('span','warn28','Blocked by board'));
        else {
          if (!stats[side]) summary.append(el('span','warn28','Outside '+m.name(side)+' range'));
          else summary.append(sub('Reach '+pct(stats[side]/stats.live)));
          if (side===actor && stats[side]) {
            if (!stats.total) summary.append(el('span','warn28','No compatible opposing hands'));
            else summary.append(el('strong','accent28','Hand EV '+value(stats.ev)+' chips'));
          }
        }
        if (side!==actor) summary.append(sub('Reach only. Actions and EV below are for '+actorName+'.'));
        if (q.exact!==-1) choices.append(btn(q.group+' · all',()=>setHand(q.group)));
        for (const i of q.ids) {
          const a=h[i].slice(0,2), b=h[i].slice(2), s=m.summarize([i]);
          const e=btn('',m.dead[i]?null:()=>setHand(h[i]),'combo28');
          e.setAttribute('aria-pressed',String(i===q.exact));
          e.title=h[i]+' · '+shortName(m,side)+' · '+(!s.live?'Blocked':!s[side]?'Outside range':
            'Reach '+pct(s[side])+(side===actor?' · EV '+value(s.ev):''));
          e.setAttribute('aria-label',e.title);
          e.append(paint([a,b])); choices.append(e);
        }
      } else if (side!==actor) {
        summary.append(sub('Enter a hand to see '+shortName(m,side)+' reach. '+actorName+' is acting.'));
      }
      for (const {e,key,side:cellSide,baseClass} of cells) {
        e.setAttribute('aria-pressed',String(q?.group===key));
        e.className=baseClass+(q?.group===key && cellSide===side?' pinned33':'');
      }
      drawActions(); pickCard();
      // Invalid partial input is not a selection. Do not persist it or echo initial state.
      if (q && q.hand!==lastHand) {
        const changed=lastHand!==undefined;
        lastHand=q.hand;
        if (changed && typeof payload.onHandChange==='function') payload.onHandChange(lastHand);
      }
    }
    position.oninput=()=>changeSeat(position.value,true);
    position.onchange=()=>{
      if (seatFor(m,position.value)!==preference) changeSeat(position.value,true);
      if (preference!==null) position.value=preference?shortName(m,preference):'';
    };
    position.onkeydown=e=>{
      if (e.key==='Enter' || e.key==='Escape') {
        e.preventDefault(); changeSeat(e.key==='Escape'?'':position.value);
      }
    };
    input.oninput=()=>setHand(input.value,true);
    input.onkeydown=e=>{
      if (e.key==='Enter' || e.key==='Escape') {
        e.preventDefault(); setHand(e.key==='Escape'?'':input.value);
      }
    };
    setHand(hand);
    if (lastHand===undefined) lastHand='';
    return true;
  }
  if (typeof window!=='undefined') window.displayStreet33=window.displayStreet28=displayStreet28;
  if (typeof module!=='undefined' && module.exports) module.exports={displayStreet28,model,parse,previous,seatFor,pathFor};
})();
