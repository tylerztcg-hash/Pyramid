/* Live28 native queue and failed-job review. Attachment reads plans only after bridge startup. */
(() => {
  'use strict';
  window.attachQueue30 = function attachQueue30({api,config,online,list,isBusy,setBusy,status,onQueueActive,onQueueDecision,estimatePlan42,memoryText42}) {
    const get=id=>document.getElementById(id);
    const stamp=get('stamp28'), saved=get('saved28');
    if (!stamp || !saved || get('queue29')) return;
    const make=(tag,text='',id='')=>{
      const el=document.createElement(tag);
      if (id) el.id=id;
      el.textContent=text;
      return el;
    };
    const button=(label,id,click)=>{
      const el=make('button',label,id);
      el.type='button'; el.onclick=click; return el;
    };
    const section=id=>{
      const el=make('section','',id);
      el.className='setup local29'; (get(id==='queue29'?'queueDrawer':'savedDrawer')||stamp.parentNode).append(el); return el;
    };
    const row=(...els)=>{
      const el=make('div');
      el.className='line29'; el.append(...els); return el;
    };
    const retryPanel=section('retryPanel29'), panel=section('queue29');
    const reviewRetry=button('Review failed retry','reviewRetry29',inspectFailure);
    get('open28').after(reviewRetry);
    retryPanel.hidden=true;
    const add=button('Add current plan','add29',addPlan);
    const reload=button('Reload plans','reloadQueue30',()=>loadQueue(true));
    const clear=button('Clear queue','clear29',clearPlans);
    const run=button('Estimate memory & review','run29',runPlans);
    const pause=button('Pause queue','pause29',pausePlans);
    const counts=make('strong','','count29'), items=make('div','','items29');
    new MutationObserver(()=>{get('queueCount').textContent=counts.textContent==='Empty'?'':counts.textContent}).observe(counts,{childList:true,characterData:true,subtree:true});
    const notice=make('div','','queueStatus29');
    notice.setAttribute('role','status');
    const recovery=make('div','','queueRecovery44');
    recovery.setAttribute('role','alert');
    recovery.dataset.state='error';
    panel.append(make('style',`
      .local29 .line29{display:flex;align-items:center;flex-wrap:wrap;gap:8px 12px}
      .local29 .line29 h2{margin:0 auto 0 0}
      .local29 small{display:block;margin-top:6px}
      .local29 article{padding:12px 0 0;margin-top:12px;border-top:1px solid #2a3a50;overflow-wrap:anywhere}
      .local29 article strong{margin-right:auto}
      .local29 details{margin-top:6px;font-size:13px}
      .local29 pre{color:#c2d1e2;font-size:12px;background:#091420;max-height:220px;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;padding:10px}
      .local29 .jobState29{font-size:12px;text-transform:uppercase;letter-spacing:1px;color:#abd0ff}
      .local29 [data-state="ready"],.local29 [data-state="ok"]{color:#95efc5}
      .local29 [data-state="failed"],.local29 [data-state="error"],.local29 [data-state="below"],.local29 [data-state="awaiting"],.local29 [data-state="unconfirmed"],.local29 [data-state="blocked"]{color:#ffb69c}
      .local29 .remove29{font-size:12px;padding:4px 8px}
      .local29 #queueStatus29:not(:empty){margin-top:8px;overflow-wrap:anywhere}
      .local29 #run29{background:#b8f576;color:#0f1b14;border-color:#b8f576}
      .local29 #confirmRetry29{color:#ffd89b;border-color:#9b7642}
      .local29 [hidden],#retryPanel29[hidden],#reviewRetry29[hidden]{display:none}
      .local29 .actions29{margin-top:12px}
    `),row(make('h2','Solve Queue'),counts,add,reload,clear,run,pause),
    make('small','Pyramids saves plans on this PC. Review checks for exact results and disk space before starting any new solve. Pause prevents new submissions. Stop also pauses the queue. Reloading never starts work.'),
    make('small','Up to 65,536 cumulative lines per tree, 256 characters per line. Queue limit: 50 plans or 32 MiB including a 1% save reserve.'),
    recovery,notice,items);

    let q, snap={items:[],busy:false,paused:true}, operation='', pending=null, confirmRetry=null;
    let nodes=[], attempted=false;
    const errorText=e=>String(e?.message || e);
    function say(text,state='') {
      notice.textContent=text; notice.dataset.state=state;
      status(text,state);
    }
    const locked=()=>!!operation || isBusy() || snap.busy;
    function dismiss() {
      pending=null;confirmRetry=null;
      retryPanel.replaceChildren(); retryPanel.hidden=true;
    }
    function sync() {
      const busy=locked(), connected=!!online(), has=snap.items.length>0;
      add.disabled=!q || busy || !connected || !!snap.readOnly;
      reload.disabled=busy || !connected;
      clear.disabled=!q || busy || !connected || !has || !!snap.readOnly;
      run.disabled=!q || busy || !connected || !has || !!snap.uncertainWrite;
      pause.hidden=operation!=='run';
      pause.disabled=operation!=='run' || !snap.busy || snap.paused;
      for (const n of nodes) n.remove.disabled=!q || busy || !connected || !!snap.readOnly;
      if (!attempted) counts.textContent=connected?'Waiting for bridge…':'Bridge disconnected';
      if (pending && pending.id!==saved.value) dismiss();
      // Selection text only controls visibility. Fresh status is required before approval.
      const label=saved.selectedOptions?.[0]?.textContent || '';
      reviewRetry.hidden=!saved.value || /^Legacy · /i.test(label) || !/ · failed · /i.test(label);
      reviewRetry.disabled=busy || !connected || !saved.value;
      if (confirmRetry) confirmRetry.disabled=busy || !connected;
    }
    async function guarded(kind,task) {
      if (locked()) return;
      if (!online()) { say('Connect to Pyramids first.','error'); return; }
      operation=kind;
      try {
        setBusy(true); sync(); await task();
      } catch(e) { say(errorText(e),'error'); }
      finally { operation=''; setBusy(false); sync(); }
    }
    const isHU=c=>/^r43_(srp|3bp|4bp|limp_check|limp_iso350|limp_3bp|limp_4bp)$/.test(c?.key);
    const modelFor=c=>{
      if (isHU(c)) return window.Ranges43.modelFromConfig(c);
      const m=(window.input28 || []).find(m=>m.key===c.key);
      return m?.ipSeat?m:null;
    };
    const percent=x=>Number((x*100).toPrecision(12))+'%';
    const title=(c,m=modelFor(c))=>{
      if (isHU(c)) return 'HU · '+m.label+' · '+c.board+' · Source: '+m.source;
      return (m?'Six-max estimate · '+m.label:'Archived · Not for study · '+c.key)+' · '+c.board;
    };
    function limits(c) {
      return percent(c.rakeFraction)+' rake, '+c.rakeCap/100+' bb cap · Target '+c.accuracyPct+
        '% of pot · '+c.algorithm+' · '+c.threads+' threads · '+c.maxMemoryMB+' MB memory · '+
        c.reserveMB+' MB reserve · '+c.maxSeconds+' s limit · '+c.lines.length+' tree lines';
    }
    function ranges(m,fills) {
      if (!m?.handOrder || !m.ip || !m.oop) return 'Range preview unavailable for this model.';
      const order='AKQJT98765432';
      return ['ip','oop'].map(side=>{
        const entries=m.handOrder.map((h,i)=>{
          const pair=[h[0],h[2]].sort((a,b)=>order.indexOf(a)-order.indexOf(b)).join('');
          const suffix=pair[0]===pair[1]?'':h[1]===h[3]?'s':'o';
          const weight=m[side][i] ?? fills?.[side+'_'+pair+suffix] ?? 'missing';
          return h+':'+weight;
        });
        return (m[side+'Seat'] || (side==='ip'?'BTN':'BB'))+' · Before board removal\n'+entries.join(' ');
      }).join('\n\n');
    }
    function describe(item,number) {
      const {config:c,id}=item, m=modelFor(c);
      const el=make('article'), state=make('span'), message=make('small');
      state.className='jobState29';
      const heading=row(make('strong',(number?number+'. ':'')+title(c,m)),state);
      const details=make('details');
      details.append(make('summary','Review exact inputs, betting lines and ranges'));
      details.ontoggle=()=>{
        if (!details.open || details.childElementCount>1) return;
        const {lines,...settings}=c;
        const source=isHU(c)?m.source:m?.source?.replace(/100\s*bb\b/gi,'99.84 bb (unconfirmed starting stack)');
        details.append(make('pre',[id,source,JSON.stringify(settings,null,2)].filter(Boolean).join('\n\n')),
          make('small',lines.length.toLocaleString('en-US')+' cumulative betting lines · chips invested, in saved order'),
          make('pre',lines.join('\n')),make('pre',ranges(m,c.fills)));
      };
      el.append(heading);
      if (!isHU(c)) el.append(make('small','Chart-estimated ranges with gaps. The 99.84 bb starting stack is unconfirmed. No preset sizes.'));
      if (m) el.append(make('small',m.pot/100+' bb pot · '+m.stack/100+' bb behind · '+m.key+window.sizing42.tag(m,c.lines)));
      el.append(make('small',limits(c)));
      const fills=Object.entries(c.fills || {});
      if (fills.length) el.append(make('small','Manual reach: '+fills.map(([k,v])=>k+' '+percent(v)).join(', ')));
      el.append(details,message);
      const update=x=>{
        state.dataset.state=x.state;
        state.textContent=({below:'Below target',awaiting:'Decision needed · RAM still in use',new:'New solve',ready:'Ready',blocked:'Not submitted',unconfirmed:'Status unconfirmed'})[x.state] || x.state;
        message.textContent=x.message || '';message.hidden=!message.textContent;
      };
      update(item);
      return {id,el,heading,update};
    }
    function render(next) {
      snap=next;
      recovery.textContent=snap.warning || '';
      const jobs=snap.items, ready=jobs.filter(x=>x.state==='ready').length;
      counts.textContent=jobs.length ? ready+'/'+jobs.length+' ready · '+jobs.reduce((sum,x)=>sum+x.config.maxSeconds,0)+' s total limits' : 'Empty';
      if (nodes.length!==jobs.length || nodes.some((n,i)=>n.id!==jobs[i].id)) {
        nodes=jobs.map((job,i)=>{
          const n=describe(job,i+1);
          n.remove=button('Remove','',()=>edit(()=>q.remove(i),'Plan removed. Saved solves are unchanged.'));
          n.remove.className='remove29';
          n.remove.setAttribute('aria-label','Remove plan '+(i+1)+' · '+title(job.config));
          n.heading.append(n.remove); return n;
        });
        items.replaceChildren(...nodes.map(n=>n.el));
      } else nodes.forEach((n,i)=>n.update(jobs[i]));
      sync();
    }
    function edit(action,msg) {
      if (!q || locked()) return;
      return guarded('edit',async()=>{
        say('Saving Solve Queue…');
        await action();
        say(msg,'ok');
      });
    }
    function clearPlans() {
      if (locked() || !snap.items.length) return;
      if (window.confirm('Remove every plan from this queue? Saved solves and running workers are not affected.'))
        return edit(()=>q.clear(),'Queue cleared. Saved solves are unchanged.');
    }
    function addPlan() {
      if (!q) return;
      return guarded('add',async()=>{
        const c=config();
        say('Validating '+title(c)+'…');
        await q.add(c);
        say('Added '+title(c)+' to Solve Queue. No solve started.','ok');
      });
    }
    function pausePlans() {
      if (operation==='run' && snap.busy && !snap.paused) {
        q.pause();
        say('Pausing after the current request. Any submitted solve may continue.');
      }
    }
    window.pauseSolveQueue=()=>{
      if (operation==='run' && snap.busy) {
        q.pause({followCurrent:true});
        say('Solve Queue paused. Waiting for the current solve to finish stopping.');
      }
    };
    async function refresh(id) {
      try { await list(id); return ''; }
      catch(e) { return ' Saved list refresh failed: '+errorText(e); }
    }
    function runPlans() {
      if (!q || locked() || !online() || !snap.items.length) return;
      return guarded('run',async()=>{
        dismiss(); say('Checking exact results, disk space and tree memory. No new solve started.');
        let failure='',cancelled=false;
        const review=plans=>{
          const fresh=plans.filter(p=>p.info.state==='new');
          const exact=plans.filter(p=>p.info.state==='ready');
          const running=plans.filter(p=>p.info.state==='running');
          const warning=fresh.filter(p=>p.info.lowDisk);
          const summary=[
            'Pyramids | Solve Queue',
            plans.some(p=>!isHU(p.config))?'Six-max ranges are estimates. Starting stack 99.84 bb unconfirmed.':'',
            warning.length?'Low disk space for '+warning.length+' new solve(s). '+warning[0].info.freeMB+
              ' MB free; up to '+Math.max(...warning.map(p=>p.info.requiredMB))+' MB recommended per solve. Saving may fail.':'',
            exact.length+' exact results in Saved Solves will be skipped.',
            running.length?'Follow the running solve without restarting it.':'',
            'Start '+fresh.length+' new solve(s) on this PC? Combined time limits: '+
              fresh.reduce((sum,p)=>sum+p.config.maxSeconds,0)+' s.',
            ...plans.map((p,i)=>(i+1)+'. '+title(p.config)+' | '+p.config.lines.length+' lines | '+
              (p.info.state==='ready'?'exact, skip':p.info.state==='new'?memoryText42(p.info.memory,p.config):p.info.state)),
            'The queue pauses on a stop or missed target. No automatic retries.'
          ].filter(Boolean).join('\n');
          cancelled=!window.confirm(summary);
          if (!cancelled) say('Running approved plans one at a time.');
          return !cancelled;
        };
        try { await q.run({review,estimateApproved:true}); } catch(e) { failure=errorText(e); }
        if (cancelled) { say('Cancelled. No new solve started.'); return; }
        const final=q.snapshot().items;
        const blocked=final.find(x=>['unconfirmed','blocked','failed','stopped','discarded','below','awaiting'].includes(x.state));
        const paused=final.find(x=>x.state==='paused');
        const done=final.every(x=>x.state==='ready');
        const warn=blocked?.state==='blocked'?'':await refresh((blocked || paused || final.at(-1))?.id);
        const msg=['blocked','unconfirmed'].includes(blocked?.state)?'Solve Queue paused. '+title(blocked.config)+': '+blocked.message:
          failure?'Solve Queue paused: '+failure:done?'All queued results are ready in Saved Solves.':
          blocked?'Solve Queue paused. '+title(blocked.config)+': '+({
            awaiting:'Target missed. Choose what to do with this solve.',
            below:'Saved below target, not ready. Remove the plan to continue.',
            failed:'Failed. Review the attempt in Saved Solves.',
            stopped:'Stopped. Review in Saved Solves before restarting.',
            discarded:'Discarded. Review in Saved Solves before restarting.'
          })[blocked.state]:'Solve Queue paused. Submitted work may continue. Review again to proceed.';
        say(msg+warn, failure || warn || blocked?'error':done?'ok':'');
      });
    }
    function inspectFailure() {
      const id=saved.value;
      if (!id) return;
      return guarded('inspect',async()=>{
        dismiss();say('Checking the selected saved attempt…');
        const info=await api('status',{id});
        if (saved.value!==id || info?.id!==id) throw Error('Selection changed. Review the failed attempt again.');
        if (info.state!=='failed') throw Error('Only a failed attempt can be retried. Refresh saved solves.');
        if (info.legacy) throw Error('Legacy models are read only. Create a new plan instead.');
        const c=info.config, hex=/^[A-F0-9]{64}$/;
        if (!hex.test(info.hash) || !hex.test(info.retryToken) || !c || !Array.isArray(c.lines) ||
            c.key!==info.key || c.board!==info.board || !id.endsWith('_'+c.board))
          throw Error('Could not verify the original failed plan. Refresh saved solves.');
        const card=describe(info);
        pending=info;
        confirmRetry=button('Estimate memory & review retry','confirmRetry29',retry);
        const actions=row(confirmRetry,button('Cancel','cancelRetry29',()=>{dismiss();say('Retry cancelled.');}));
        actions.className+=' actions29';
        retryPanel.append(make('h2','Review failed solve'),make('small','A retry archives the failed attempt and requests a fresh solve using its original settings, not the form above.'),
          card.el,make('small','Plan hash: '+info.hash),actions);
        retryPanel.hidden=false;
        say('Review the failed plan before retrying. Nothing has been submitted.');
      });
    }
    function retry() {
      if (!pending || locked() || !online() || pending.id!==saved.value) return;
      const {id,hash,retryToken,config:c}=pending;
      return guarded('retry',async()=>{
        const pre=await api('preflight',{config:c});
        if (pending?.id!==id || saved.value!==id || pre.id!==id || pre.state!=='failed' ||
            pre.existing!==true || typeof pre.lowDisk!=='boolean' ||
            !window.createLocalQueue30.sameConfig(pre.config,c) ||
            !Number.isFinite(pre.freeMB) || pre.freeMB<0 || !Number.isFinite(pre.requiredMB) || pre.requiredMB<0 ||
            (pre.retryToken!==undefined && pre.retryToken!==retryToken) ||
            (pre.hash!==undefined && pre.hash!==hash))
          throw Error('Attempt changed. Refresh Saved Solves and review it again.');
        if (pre.legacy || pre.hash!==hash || pre.retryToken!==retryToken || pre.freeMB<=512)
          throw Error('Retry unavailable. Check saved settings and free disk space.');
        say('Estimating memory for the original plan. No solve started.');
        const memory=await estimatePlan42(c,pre);
        if (pending?.id!==id || saved.value!==id) throw Error('Selection changed. Review the attempt again.');
        const disk=pre.lowDisk?'Low disk space: '+pre.freeMB+' MB free; '+pre.requiredMB+' MB recommended. Saving may fail.\n':'';
        if (!window.confirm(memory.text+'\n'+disk+'Archive this failed attempt and start a new local solve with the original settings?\n'+
            title(c)+'\n'+limits(c)+'\n'+id)) {say('Retry cancelled. Nothing started.');return;}
        dismiss();say('Requesting a fresh attempt…');
        let info;
        try {
          info=await api('retry',{id,hash,retryToken,estimateToken:memory.estimateToken,confirm:true});
          if (info?.id!==id || !['running','ready','failed'].includes(info.state))
            throw Error('Unexpected retry response. Check saved solves before trying again.');
        } finally {
          const warn=await refresh(id);
          if (warn && info?.id===id) say('Retry status: '+info.state+'.'+warn,'error');
          if (info?.id===id && !warn) say('Retry: '+info.state+'. '+(info.state==='failed'?
            (info.message || 'Check the saved attempt.'):'Use Reopen to follow the result.'),info.state==='failed'?'error':'ok');
        }
      });
    }
    // The host attaches before /session. Read once after its initial list request;
    // never replace an invalid native draft with an empty queue or browser cache.
    async function loadQueue(manual=false) {
      if (locked() || !online() || (!manual && attempted)) return;
      attempted=true;
      return guarded('load',async()=>{
        q=null;
        snap={items:[],busy:false,paused:true}; nodes=[];items.replaceChildren();
        counts.textContent='Loading…';notice.textContent='';notice.dataset.state='';recovery.textContent='';
        try {
          q=await window.createLocalQueue30({api,onChange:render,pollMs:1500,onQueueActive,onQueueDecision});
          render(q.snapshot());
          if (manual || snap.items.length) {
            notice.textContent=snap.items.length?
              'Plans loaded for review. Approve the queue again to run it.':'No saved plans.';
          }
        } catch(e) {
          q=null;counts.textContent='Unavailable';notice.dataset.state='error';
          notice.textContent='Queue unavailable: '+errorText(e)+' Check the bridge, then choose Reload plans.';
        }
      });
    }
    saved.addEventListener('change',()=>{dismiss();sync();});
    if (typeof MutationObserver!=='undefined') {
      const observer=new MutationObserver(changes=>{
        if (changes.some(x=>x.target===saved && x.type==='childList')) dismiss();
        sync();
        if (!attempted) loadQueue();
      });
      observer.observe(saved,{attributes:true,attributeFilter:['disabled'],childList:true});
      const connection=get('connection28');
      if (connection) observer.observe(connection,{childList:true});
    }
    sync();
    return loadQueue();
  };
  // Keep existing bootstrap and element IDs usable with a script-only upgrade.
  window.attachQueue29=window.attachQueue30;
})();
