/* Browser: await createLocalQueue30({api, onChange}). CommonJS: require('./localQueue30.js').
 * Await add(config), remove(index) and clear(). Render snapshot().items. Use
 * run({estimateApproved:true,review: async plans => ...}) only after an explicit
 * estimate request. The separate review decides whether to solve. pause() prevents
 * further dispatch; it cannot cancel an already submitted backend job.
 * Persistence contains configs + validated identities only, never approval,
 * progress or result authority. Reload requires approval and fresh checks.
 */
(function () {
  'use strict';
  const copy = value => JSON.parse(JSON.stringify(value));
  const check = (condition, message) => { if (!condition) throw new Error(message); };
  const fields = new Set(['key','board','lines','algorithm','rakeFraction','rakeCap',
    'accuracyPct','threads','maxMemoryMB','reserveMB','maxSeconds','fills','range43']);
  // The native POST caps include the action, revision and JSON delimiters.
  const MiB=1024*1024, maxDraft=Math.floor(32*MiB*0.99), maxPlan=20*MiB;
  const maxLines=65536, maxChars=256;
  const reserveFloor=4096, maxSlice=5400;
  // The saved plan, not the editor's current selection, supplies both ranges.
  const huStart=/^r43_(srp|3bp|4bp|limp_check|limp_iso350|limp_3bp|limp_4bp)$/;
  function verifyQueueModel(c) {
    if (huStart.test(c?.key)) {
      const r=c.range43;
      check(r && r.v===1 && !Array.isArray(r) && !Object.hasOwn(c,'fills') &&
            Object.keys(r).filter(k=>k!=='name' && k!=='edited').sort().join(',')==='id,ip,oop,origin,pot,sizes,sourceName,stack,stackBB,start,v' &&
            ['ip','oop'].every(k=>Array.isArray(r[k]) && r[k].length===1326 &&
              Array.from(r[k]).every(w=>Number.isFinite(w) && w>=0 && w<=1)),
            'Incomplete heads-up range specification.');
      const factory=globalThis.window?.Ranges43 || globalThis.Ranges43;
      check(typeof factory?.modelFromConfig==='function','Heads-up range verification is unavailable.');
      const m=factory.modelFromConfig(c);
      check(m && m.key===c.key && m.pot===r.pot && m.stack===r.stack && m.label && m.source,
            'Heads-up label, source or model does not match the saved ranges.');
      return;
    }
    check(/^(sr|3b)_(LJ|HJ|CO|BTN|SB|BB)v(LJ|HJ|CO|BTN|SB|BB)$/.test(c?.key),
          'Unsupported or archived plan. No solve started.');
    check(!Object.hasOwn(c,'range43'),'Six-max inputs cannot carry heads-up ranges.');
    const models=globalThis.window?.input28;
    if (models) check(models.some(m=>m.key===c.key && m.ipSeat && m.oopSeat),
                      'This six-max input is unavailable. Reload the current model list.');
  }
  function launchPolicy(c) {
    check(Number.isSafeInteger(c.maxSeconds) && c.maxSeconds>0 && c.maxSeconds<=maxSlice,
          'New solves allow up to 90 minutes per attempt. Rebuild this plan.');
    check(Number.isSafeInteger(c.reserveMB) && c.reserveMB>=reserveFloor && c.reserveMB<=65536 &&
          Number.isSafeInteger(c.maxMemoryMB) && c.maxMemoryMB>=256 && c.maxMemoryMB<=1048576,
          'Rebuild this plan with a current memory limit and at least 4096 MB reserved.');
  }
  function budget(c,freeMB) {
    check(Number.isSafeInteger(freeMB) && freeMB>=0,'Cannot verify available physical memory.');
    return Math.max(0,Math.min(c.maxMemoryMB,freeMB-c.reserveMB));
  }
  function requireFit(estimateMB,budgetMB) {
    check(budgetMB>=256 && estimateMB<=budgetMB,
          'Estimated tree: '+estimateMB+' MB. Available budget: '+budgetMB+
          ' MB. Free memory or reduce tree sizes, then review again. No solve started for this plan.');
  }
  function planHash(result) {
    check(typeof result?.id==='string' && typeof result.hash==='string' && /^[A-F0-9]{64}$/.test(result.hash) &&
          (!result.id.startsWith('LIVE') || result.id==='LIVE28_'+result.hash.slice(0,24)+'_'+result.board),
          'Unverified range or plan identity. Reload and review this plan.');
    return result.hash;
  }
  const byteCount=data=>new TextEncoder().encode(JSON.stringify(data)).length;
  // Lines are validated ASCII digits/spaces, so no string escaping or UTF-8
  // expansion. Count the contents of [] without allocating a second giant JSON.
  const lineBytes=lines=>lines.reduce((total,line)=>total+line.length+3,-1);
  function draftBytes(revision,items) {
    const headers=items.map(({id,config})=>({id,config:{...config,lines:[]}}));
    return byteCount({action:'saveQueue',revision,items:headers})+
      items.reduce((n,row)=>n+lineBytes(row.config.lines),0);
  }
  function cloneConfig(c) {
    const config={...c,lines:c.lines.slice()};
    if (c.fills) config.fills={...c.fills};
    if (c.range43) config.range43=copy(c.range43);
    return config;
  }
  function sameConfig(a,b) {
    if (!a || !b || !Array.isArray(a.lines) || !Array.isArray(b.lines) ||
        a.lines.length!==b.lines.length) return false;
    for (let i=0;i<a.lines.length;i++) if (a.lines[i]!==b.lines[i]) return false;
    return canonical({...a,lines:[]})===canonical({...b,lines:[]});
  }
  const sameDraft=(a,b)=>a.length===b.length && a.every((x,i)=>x.id===b[i].id && sameConfig(x.config,b[i].config));
  function canonical(v) {
    if (Array.isArray(v)) return '[' + v.map(canonical).join(',') + ']';
    if (v && typeof v === 'object')
      return '{' + Object.keys(v).sort().map(k => JSON.stringify(k)+':'+canonical(v[k])).join(',') + '}';
    check(v === null || ['boolean','string'].includes(typeof v) || Number.isFinite(v),
          'Expected JSON data and finite numbers.');
    return JSON.stringify(v);
  }
  function configCopy(c) {
    check(c && typeof c === 'object' && !Array.isArray(c) &&
          Object.keys(c).every(k=>fields.has(k)) &&
          (c.fills === undefined || (c.fills && typeof c.fills === 'object' &&
           !Array.isArray(c.fills) && Object.values(c.fills).every(x=>Number.isFinite(x) && x>=0 && x<=1))) &&
          typeof c.key === 'string' && c.key.length &&
          typeof c.board === 'string' && /^(?:[2-9TJQKA][cdhs]){3}$/.test(c.board) &&
          new Set(c.board.match(/../g)).size === 3 &&
          typeof c.algorithm === 'string' && c.algorithm &&
          ['rakeFraction','rakeCap','accuracyPct','threads','maxMemoryMB','reserveMB','maxSeconds']
            .every(k => Number.isFinite(c[k])), 'Incomplete live configuration.');
    check(Array.isArray(c.lines) && c.lines.length && c.lines.length<=maxLines,
          'Each tree requires 1 to 65,536 cumulative betting lines. Nothing was truncated.');
    const seen=new Set();
    for (let i=0;i<c.lines.length;i++) {
      const line=c.lines[i];
      check(typeof line==='string' && line.length<=maxChars &&
            /^(?:0|[1-9][0-9]{0,8})(?: (?:0|[1-9][0-9]{0,8}))*$/.test(line),
            'Invalid cumulative line '+(i+1)+'. Use whole chip totals and spaces, up to 256 characters.');
      check(!seen.has(line),'Duplicate cumulative line '+(i+1)+'. No lines were removed.');
      seen.add(line);
    }
    const header={...c,lines:[]};
    check(byteCount({action:'solve',config:header,estimateToken:'0'.repeat(32)})+lineBytes(c.lines)<=maxPlan,
          'Plan exceeds the 20 MiB request limit. Nothing was truncated.');
    const data=copy(header);
    data.lines=c.lines.slice();
    check(sameConfig(c,data), 'Config cannot be stored losslessly.');
    return data;
  }
  function identity(result, config, expected) {
    check(result && typeof result.id === 'string' && result.id.length &&
          (!expected || expected === result.id) &&
          (!result.id.startsWith('LIVE') || result.id.endsWith('_'+config.board)) &&
          (result.board === undefined || result.board === config.board) &&
          (result.key === undefined || result.key === config.key) &&
          (result.config === undefined || sameConfig(result.config,config)),
          'Job identity or inputs changed. Review the exact configuration again.');
    return result.id;
  }
  const draft = items => items.map(({id,config})=>({id,config:cloneConfig(config)}));
  function unpack(response,recover=false) {
    check(response && (Object.keys(response).sort().join(',') === 'items,revision' ||
          (recover && Object.keys(response).sort().join(',')==='items,revision,warning43' &&
           typeof response.warning43==='string')) &&
          typeof response.revision === 'string' && /^[A-F0-9]{64}$/.test(response.revision) &&
          Array.isArray(response.items) && response.items.length <= 50,
          'Invalid native queue response. Reload and review.');
    const items=[], excluded=[];
    for (const [index,row] of response.items.entries()) {
      try {
        check(row && Object.keys(row).sort().join(',') === 'config,id', 'Unexpected queue item fields.');
        verifyQueueModel(row.config);
        const config=configCopy(row.config), id=identity(row,config);
        check(!items.some(x=>x.id===id || sameConfig(x.config,config)),'Duplicate queue job.');
        items.push({config,id,state:'queued',message:''});
      } catch(e) {
        // Recovery is for reads only. Never accept an incomplete write receipt
        // or let an edit overwrite rows the bridge has not safely isolated.
        if (!recover) throw e;
        excluded.push(index+1);
      }
    }
    const warning=excluded.length?
      'Excluded invalid, duplicate or unsupported queue rows: '+excluded.join(', ')+'. Original draft unchanged. Editing is locked until a verified reload.':
      response.warning43 || '';
    return {items,revision:response.revision,warning,readOnly:excluded.length>0};
  }
  async function createLocalQueue30({
    api, key = 'pyramid.localQueue30.v1',
    onChange = () => {}, onQueueActive = () => {}, onQueueDecision = () => {}, pollMs = 1500,
    sleep = ms => new Promise(resolve => setTimeout(resolve, ms)),
    locks = globalThis.navigator?.locks
  }) {
    check(typeof api === 'function' && typeof onChange === 'function',
          'A native bridge API is required.');
    check(Number.isFinite(pollMs) && pollMs >= 0, 'Invalid polling interval.');
    const read = async () => unpack(await api('readQueue',{}),true);
    let {items,revision,warning,readOnly} = await read();
    let busy = false, paused = true, draining = false, uncertainWrite=false;
    const snapshot = () => ({items:items.map(x=>({...x,config:cloneConfig(x.config)})),busy,paused,warning,readOnly,uncertainWrite});
    const emit = () => onChange(snapshot());
    const idle = () => check(!busy,'Queue is busy.');
    async function current() {
      const other = await read();
      check(other.revision === revision && other.readOnly===readOnly && sameDraft(other.items,items),
            'Native queue changed. Reload and review before continuing.');
    }
    async function edit(build) {
      idle();
      check(!readOnly,warning);
      busy = true;
      try {
        emit();
        const next = await build();
        check(draftBytes(revision,next)<=maxDraft,
              'Queue exceeds 32 MiB including a 1% save reserve. Remove a plan or use a smaller batch. Nothing was saved or truncated.');
        const body = {revision,items:draft(next)};
        // Compare-and-swap at the bridge. No retry with a new revision after conflict.
        let saved;
        try {
          saved=unpack(await api('saveQueue',body));
          check(saved.revision !== revision && sameDraft(saved.items,next),
                'Native queue write could not be verified.');
        } catch(e) {
          readOnly=uncertainWrite=true;
          warning='Queue save unconfirmed. Reload plans before editing or running. '+String(e?.message || e);
          throw Error(warning);
        }
        revision = saved.revision;
        warning='';
        items = next;
      } finally { busy = false; emit(); }
      return snapshot();
    }
    async function validate(config, expected) {
      const result = await api('validate',{config:cloneConfig(config)});
      check(result?.state === 'validated',result?.message || 'Job validation failed.');
      const id=identity(result,config,expected);
      return {id,hash:planHash(result)};
    }
    async function add(input) {
      idle();
      verifyQueueModel(input);
      check(items.length < 50,'Queue limit is 50 jobs.');
      const config = configCopy(input);
      launchPolicy(config);
      return edit(async () => {
        const {id} = await validate(config);
        check(!items.some(x=>x.id===id || sameConfig(x.config,config)),
              'This exact job is already queued.');
        return [...items,{config,id,state:'queued',message:''}];
      });
    }
    async function remove(index) {
      idle();
      check(Number.isInteger(index) && index >= 0 && index < items.length,'Unknown queue item.');
      return edit(()=>items.filter((_,i)=>i!==index));
    }
    function clear() { return edit(()=>[]); }
    function pause({followCurrent=false}={}) {
      if (followCurrent && busy) draining=true;
      if (!paused) { paused = true; emit(); }
      return snapshot();
    }
    function inspect(info,job,preflight=false) {
      identity(info,job.config,job.id);
      const state=info.state;
      check(info.config!==undefined, 'Missing exact betting lines. No result verified. Review Saved Solves.');
      check(['ready','running','awaiting','below','stopped','discarded','failed'].includes(state) ||
            (preflight && state==='new'), 'Unknown solve status. Check Saved Solves.');
      if (preflight) {
        check(info.existing===(state!=='new'), 'Cannot verify whether this solve already exists.');
        check(typeof info.lowDisk==='boolean' && Number.isFinite(info.freeMB) && info.freeMB>=0 &&
              Number.isFinite(info.requiredMB) && info.requiredMB>=0,
              'Disk check unavailable. No solve submitted.');
        if (state==='new') {
          check(!info.legacy,'Old presets are read-only. Rebuild this plan.');
          check(info.freeMB>512,'Disk space is at or below the 512 MB reserve. Free space before solving.');
        }
      }
      if (state==='ready') {
        const pct=info.stats?.exploitPct;
        check(!info.belowTarget && !info.stats?.belowTarget && info.stats?.accuracyReached!==false &&
              (pct===undefined || (Number.isFinite(pct) && pct>=0 && pct<=job.config.accuracyPct)),
              'Target not verified. Review Saved Solves.');
      }
      job.state=state;
      job.message=typeof info.message==='string' ? info.message : '';
      if (state==='ready') job.message='Exact result in Saved Solves. '+job.message;
      emit();
    }
    function halt(job,info) {
      if (['new','running','ready'].includes(job.state)) return false;
      pause();
      if (job.state==='failed') throw Error(job.message || 'Failed solve. Review Saved Solves.');
      if (['awaiting','stopped','discarded'].includes(job.state)) onQueueDecision(copy(info));
      return true;
    }
    async function preflight(job,expectedHash) {
      const info=await api('preflight',{config:cloneConfig(job.config)});
      check(planHash(info)===expectedHash,'Range or tree changed. Rebuild the plan.');
      inspect(info,job,true);
      return info;
    }
    async function estimate(job,plan,tokens) {
      const c=job.config;
      job.state='estimating'; job.message='Estimating tree memory. No solve started.'; emit();
      if (paused) return;
      const x=await api('estimate42',{config:cloneConfig(c)});
      identity(x,c,job.id);
      check(x.hash===plan.info.hash && Number.isSafeInteger(x.estimateMB) && x.estimateMB>0 &&
            x.reserveMB===c.reserveMB && x.budgetMB===budget(c,x.freeMB) &&
            x.oversized===(x.estimateMB>x.budgetMB),
            'Tree estimate does not match this plan or its memory budget.');
      requireFit(x.estimateMB,x.budgetMB);
      check(typeof x.estimateToken==='string' && /^[a-f0-9]{32}$/.test(x.estimateToken) &&
            ![...tokens.values()].includes(x.estimateToken),'Missing or duplicate tree estimate. Review again.');
      tokens.set(job.id,x.estimateToken);
      plan.info.memory={estimateMB:x.estimateMB,freeMB:x.freeMB,reserveMB:x.reserveMB,
                        budgetMB:x.budgetMB,oversized:x.oversized};
      job.state='new';
      job.message='Estimated '+x.estimateMB+' MB of '+x.budgetMB+' MB available. '+x.reserveMB+' MB reserved.';
      emit();
    }
    async function execute(review,estimateApproved) {
      let job, following=false, inFlight=false;
      try {
        if (paused) return;
        await current();
        const plans=[];
        for (const item of items) {
          if (paused) return;
          job = item;
          verifyQueueModel(job.config);
          job.state = 'validating'; emit();
          if (paused) return;
          const checked=await validate(job.config,job.id);
          if (paused) return;
          const info=await preflight(job,checked.hash);
          if (halt(job,info)) return;
          const {config:ignored,...summary}=info;
          plans.push({config:job.config,info:summary});
        }
        if (paused || plans.every(p=>p.info.state==='ready')) return;
        job=null;
        // Tokens live only inside this approval cycle. Never expose them to
        // render callbacks, review callbacks, queue files or browser storage.
        const tokens=new Map();
        const fresh=plans.filter(p=>p.info.state==='new');
        if (fresh.length) {
          check(!plans.some(p=>p.info.state==='running'),
                'A solve is already running. Follow it in Saved Solves and review the queue after it ends.');
          check(estimateApproved===true,'Explicit estimate approval required. No solve started.');
          for (const p of fresh) {
            launchPolicy(p.config);
            verifyQueueModel(p.config);
          }
          for (const [i,plan] of plans.entries()) {
            if (paused) return;
            if (plan.info.state!=='new') continue;
            job=items[i];
            await estimate(job,plan,tokens);
          }
          job=null;
          if (paused || await review(plans.map(p=>({config:cloneConfig(p.config),info:copy(p.info)})))!==true) {
            pause(); return;
          }
        }
        for (const [i,item] of items.entries()) {
          if (paused) return;
          job = item;
          const approved=plans[i].info;
          if (approved.state==='ready') continue;
          job.state = 'checking'; emit();
          if (paused) return;
          await current();
          if (paused) return;
          let info=await preflight(job,approved.hash);
          if (halt(job,info) || paused) return;
          if (info.state==='ready') continue;
          if (info.state==='new') {
            check(approved.state==='new','Existing solve disappeared. Review the queue again.');
            check(!info.lowDisk || approved.lowDisk,'Disk space is now low. Review the queue again.');
            verifyQueueModel(job.config);
            if (paused) return;
            const ram=await api('resources42',{});
            if (paused) return;
            const available=budget(job.config,ram.freeMB);
            check(ram.maxMemoryMB===(ram.freeMB<reserveFloor+256?0:Math.min(1048576,ram.freeMB-reserveFloor)),
                  'Memory reservation changed. Review again.');
            requireFit(approved.memory.estimateMB,available);
            const estimateToken=tokens.get(job.id);
            check(estimateToken,'No valid tree estimate. Review again.');
            tokens.delete(job.id);
            inFlight=true;
            info=await api('solve',{config:cloneConfig(job.config),estimateToken});
            inspect(info,job);
          }
          for (;;) {
            if (halt(job,info)) return;
            if (job.state === 'ready') break;
            inFlight=true;
            if (paused && !draining) return;
            if (!draining && (!following || info.controlToken)) {
              following=true;
              onQueueActive(copy(info));
            }
            await sleep(pollMs);
            if (paused && !draining) return;
            info = await api('status',{id:job.id});
            if (info?.state!=='running' && following) { following=false; onQueueActive(null); }
            inspect(info,job);
          }
          inFlight=false;
        }
      } catch (err) {
        if (job && job.state!=='failed') {
          job.state=inFlight?'unconfirmed':'blocked';
          job.message=(inFlight?'Status unconfirmed. Refresh Saved Solves before retrying. ':
            'Plan blocked before submission. ')+String(err?.message || err);
        }
        throw err;
      } finally { if (following) onQueueActive(null); }
    }
    async function run(options) {
      idle();
      check(!uncertainWrite,warning);
      check(typeof options?.review==='function','Explicit approval required for this queue.');
      const {review,estimateApproved}=options;
      check(items.length,'Empty queue.');
      busy = true; paused = false; draining=false;
      try {
        for (const item of items) { item.state='queued'; item.message=''; }
        emit();
        if (locks?.request) {
          await locks.request(key,{ifAvailable:true},lock=>{
            check(lock,'Another tab is running this queue.');
            return execute(review,estimateApproved);
          });
        } else await execute(review,estimateApproved);
      } finally {
        paused = true; busy = false; draining=false;
        for (const item of items) {
          if (['validating','checking','estimating','running'].includes(item.state)) item.state='paused';
        }
        emit();
      }
      return snapshot();
    }
    return Object.freeze({snapshot,add,remove,clear,pause,run});
  }
  createLocalQueue30.sameConfig=sameConfig;
  if (typeof window !== 'undefined') window.createLocalQueue30 = createLocalQueue30;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = createLocalQueue30;
    module.exports.createLocalQueue30 = createLocalQueue30;
  }
  // Offline only: node localQueue30.js --self-test. No browser, filesystem,
  // network, real bridge, solver or persistent storage is used by these tests.
  if (typeof window === 'undefined' && typeof require === 'function' &&
      typeof module !== 'undefined' && require.main === module && process.argv[2] === '--self-test') {
    selfTest().catch(e=>{ console.error(e); process.exitCode = 1; });
  }
  async function selfTest() {
    const assert = require('node:assert/strict');
    const keys={A:'sr_LJvHJ',B:'sr_LJvCO',X:'sr_LJvBTN'};
    const fakeId=c=>Object.keys(keys).find(k=>keys[k]===c.key);
    const cfg = key=>({key:keys[key],board:'As7d2c',lines:['0 0 0 0 10 20'],algorithm:'auto',
      threads:1,maxMemoryMB:2048,reserveMB:4096,maxSeconds:5400,rakeFraction:0,
      rakeCap:0,accuracyPct:1,fills:{ip_AA:0.25}});
    const hash=id=>id.repeat(64);
    const token=id=>id.toLowerCase().repeat(32);
    const estimate=(id,mode='')=>({id,hash:mode==='changedHash'?'C'.repeat(64):hash(id),
      estimateMB:mode==='oversized'?2050:1100,freeMB:8192,reserveMB:4096,budgetMB:2048,
      oversized:mode==='oversized',estimateToken:mode==='badToken'?'invalid':token(id)});
    let saved = {revision:'0'.repeat(64),items:[]}, writes=0, mode='', trace=[];
    const commits = () => { saved.revision=(++writes).toString(16).toUpperCase().padStart(64,'0'); };
    const api = async (action,data)=>{
      trace.push(action);
      if (action==='readQueue') return copy(saved);
      if (action==='saveQueue') {
        assert.deepEqual(Object.keys(data).sort(),['items','revision']);
        if (data.revision!==saved.revision) throw Error('409 stale revision');
        for (const row of data.items) assert.deepEqual(Object.keys(row).sort(),['config','id']);
        if (mode==='badAck') return copy(saved);
        saved.items=copy(data.items); commits(); return copy(saved);
      }
      if (action==='resources42') return mode==='lessRam'?{freeMB:5000,maxMemoryMB:904}:{freeMB:8192,maxMemoryMB:4096};
      const id=data.id || fakeId(data.config);
      if (action==='validate') return {id:mode==='stale'?'old':id,state:'validated',hash:hash(id)};
      if (action==='estimate42') return estimate(id,mode);
      if (action==='preflight') {
        const state=mode==='exact'?'ready':id==='A' && mode.startsWith('saved:')?mode.slice(6):'new';
        const lowDisk=mode==='low' || (mode==='lateLow' && trace.filter(x=>x==='preflight').length>2);
        return {id,hash:hash(id),state,existing:state!=='new',lowDisk,freeMB:mode==='diskFloor'?512:lowDisk?1000:10000,requiredMB:4608,config:cloneConfig(data.config)};
      }
      if (action==='solve') {
        assert.equal(data.estimateToken,token(id));
        return {id,state:id==='A'?'running':'ready',config:copy(data.config)};
      }
      assert.equal(action,'status');
      if (mode==='edit') commits();
      return {id:mode==='mismatch'?'wrong':id,state:mode.startsWith('end:')?mode.slice(4):mode==='failure'?'failed':'ready',
              config:cloneConfig(saved.items.find(item=>item.id===id).config),belowTarget:mode==='falseReady'};
    };
    const open = onChange=>createLocalQueue30({api,onChange,locks:null,sleep:async()=>{}});
    const run = q=>q.run({estimateApproved:true,review:plans=>{
      assert.ok(plans.every(p=>p.info.state!=='new' || p.info.memory.estimateMB===1100));
      assert.ok(!JSON.stringify(plans.map(p=>p.info)).includes('estimateToken'));
      return true;
    }});
    let a=await open();
    const stale=await open();
    await assert.rejects(a.add({...cfg('X'),approved:true}));
    await a.add(cfg('A'));
    await assert.rejects(stale.add(cfg('B')),/409/);
    assert.equal(stale.snapshot().items.length,0);
    await assert.rejects(a.add(cfg('A')),/already/);
    mode='badAck'; await assert.rejects(a.clear(),/verified/); mode='';
    assert.equal(a.snapshot().items.length,1);
    await assert.rejects(run(a),/save unconfirmed/);
    a=await open();
    await a.add(cfg('B'));
    trace=[];
    let q=await open();
    await assert.rejects(q.run(),/approval/);
    assert.deepEqual(trace,['readQueue']);
    assert.deepEqual(q.snapshot().items.map(i=>i.config),[cfg('A'),cfg('B')]);
    const before=copy(saved);
    const result=await run(q);
    assert.deepEqual(result.items.map(i=>i.state),['ready','ready']);
    assert.deepEqual(trace,['readQueue','readQueue','validate','preflight','validate','preflight',
      'estimate42','estimate42','readQueue','preflight','resources42','solve','status','readQueue','preflight','resources42','solve']);
    assert.deepEqual(saved,before);
    for (mode of ['mismatch','failure','stale','edit','falseReady']) {
      q=await open(); trace=[];
      await assert.rejects(run(q));
      assert.equal(trace.filter(x=>x==='solve').length,mode==='stale'?0:1);
      assert.equal(q.snapshot().busy,false);
    }
    for (const state of ['awaiting','below','discarded','stopped']) {
      for (const prefix of ['end:','saved:']) {
        mode=prefix+state; trace=[];
        q=await open();
        const result=await run(q);
        assert.equal(result.paused,true);
        assert.equal(result.items[0].state,state);
        assert.equal(trace.filter(x=>x==='solve').length,prefix==='end:'?1:0);
      }
    }
    mode='exact'; trace=[]; q=await open();
    await q.run({review:()=>assert.fail('Already saved')});
    assert.ok(!trace.includes('solve'));
    mode='saved:running'; trace=[]; q=await open();
    await assert.rejects(run(q),/already running/);
    assert.ok(!trace.includes('solve') && !trace.includes('estimate42'));
    mode=''; trace=[]; q=await open();
    await assert.rejects(q.run({review:()=>true}),/estimate approval/);
    assert.ok(!trace.includes('estimate42'));
    for (mode of ['changedHash','oversized','badToken','lessRam','diskFloor']) {
      trace=[]; q=await open(); await assert.rejects(run(q));
      assert.ok(!trace.includes('solve'));
    }
    for (const old of [{maxSeconds:5401},{reserveMB:3072}]) {
      Object.assign(saved.items[0].config,old);
      mode=''; trace=[]; q=await open();
      await assert.rejects(run(q),/90 minutes|4096 MB/);
      assert.ok(!trace.includes('estimate42') && !trace.includes('solve'));
      mode='exact'; trace=[]; q=await open();
      assert.equal((await run(q)).items[0].state,'ready');
      assert.ok(!trace.includes('estimate42') && !trace.includes('solve'));
      saved.items[0].config=cfg('A');
    }
    mode='low'; trace=[]; q=await open();
    let prompts=0;
    await q.run({estimateApproved:true,review:plans=>{ prompts++; assert.ok(plans[0].info.lowDisk); return false; }});
    assert.equal(prompts,1); assert.ok(!trace.includes('solve'));
    mode='lateLow'; trace=[]; q=await open();
    await assert.rejects(run(q),/Disk space/); assert.ok(!trace.includes('solve'));
    mode='end:stopped'; trace=[];
    const callbacks=[];
    q=await createLocalQueue30({api,locks:null,sleep:async()=>{},onQueueActive:info=>{
      callbacks.push(info?.state || 'clear');
      if (info) q.pause({followCurrent:true});
    },onQueueDecision:info=>callbacks.push(info.state)});
    const activeRun=run(q);
    await assert.rejects(run(q),/busy/);
    await activeRun;
    assert.deepEqual(callbacks,['running','clear','stopped']);
    assert.equal(trace.filter(x=>x==='solve').length,1);
    mode=''; trace=[];
    q=await open(s=>{if (s.items[0]?.state==='running') q.pause();});
    await run(q);
    assert.equal(trace.filter(x=>x==='solve').length,1);
    assert.ok(!trace.includes('status'));
    q=await open();
    assert.ok(q.snapshot().items.every(i=>i.state==='queued'));
    await q.remove(0); assert.equal(saved.items[0].id,'B');
    await q.clear(); assert.deepEqual(saved.items,[]);
    assert.notEqual(saved.revision,'0'.repeat(64));
    saved.approved=true;
    await assert.rejects(open(),/Invalid native/);
    // Full-size boundary case, no disk or network. One large plan fits while
    // two such plans exceed the native queue budget; no partial save allowed.
    const suffix=Array.from({length:25},(_,i)=>' '+(100000000+i)).join('');
    const big={...cfg('A'),lines:Array.from({length:maxLines},(_,i)=>(100000+i)+suffix)};
    assert.equal(big.lines[0].length,maxChars);
    assert.equal(draftBytes('F'.repeat(64),[{id:'A',config:big}]),
      Buffer.byteLength(JSON.stringify({action:'saveQueue',revision:'F'.repeat(64),items:[{id:'A',config:big}]})));
    let stored={revision:'0'.repeat(64),items:[]}, commitsLarge=0, phase='exact', dispatched=[];
    const largeApi=async(action,d)=>{
      if (action==='readQueue') return stored;
      if (action==='saveQueue') {
        stored={revision:String(++commitsLarge).repeat(64),items:d.items};
        return stored;
      }
      if (action==='resources42') return {freeMB:8192,maxMemoryMB:4096};
      const id=d.id || fakeId(d.config);
      const config=cloneConfig(d.config || stored.items.find(x=>x.id===id).config);
      if (action==='validate') return {id,state:'validated',hash:hash(id)};
      if (action==='estimate42') return estimate(id);
      if (action==='preflight') {
        if (phase==='tail') config.lines[config.lines.length-1]='1234';
        if (phase==='short') config.lines.pop();
        if (phase==='order') config.lines.reverse();
        const existing=phase!=='stop';
        return {id,hash:hash(id),state:existing?'ready':'new',existing,config:phase==='missing'?undefined:config,
          lowDisk:false,freeMB:9000,requiredMB:4608};
      }
      if (action==='solve') {
        dispatched.push(id);
        assert.deepEqual(config.lines,big.lines);
        return {id,state:'running',config};
      }
      assert.equal(action,'status');
      return {id,state:'stopped',config};
    };
    const bigQ=await createLocalQueue30({api:largeApi,locks:null,sleep:async()=>{},
      onQueueActive:x=>{if (x) bigQ.pause({followCurrent:true});}});
    await assert.rejects(bigQ.add({...big,lines:[...big.lines,'1']}),/65,536/);
    await assert.rejects(bigQ.add({...big,lines:[' '+big.lines[0]]}),/256/);
    await assert.rejects(bigQ.add({...big,lines:['1','1']}),/Duplicate/);
    await bigQ.add(big);
    await assert.rejects(bigQ.add({...big,key:keys.B}),/32 MiB/);
    assert.equal(commitsLarge,1);
    assert.deepEqual(stored.items[0].config.lines,big.lines);
    for (phase of ['tail','order','short','missing']) {
      await assert.rejects(run(bigQ),/identity|Missing exact/);
      assert.notEqual(bigQ.snapshot().items[0].state,'ready');
    }
    phase='exact';
    assert.equal((await run(bigQ)).items[0].state,'ready');
    assert.deepEqual(dispatched,[]);
    await bigQ.add(cfg('B'));
    phase='stop';
    const afterStop=await run(bigQ);
    assert.equal(afterStop.items[0].state,'stopped');
    assert.equal(afterStop.paused,true);
    assert.deepEqual(dispatched,['A']);
    console.log('PASS restart, conflicts, verified saves, estimates, 90-minute limit, reserve, legacy reviews, exact lines, disk warnings, authorization, two-job stop, missed targets, duplicate prevention, edits, clear, 65536 x 256 lines and draft budget');
  }
})();
