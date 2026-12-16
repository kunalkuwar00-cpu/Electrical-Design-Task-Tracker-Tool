/* v36.3 — Unplanned hours with no project / no activity behind them.
   Cause: deleting a project, a main task or a sub milestone left its entry in the "unplanned log" (db.unplanned).
   Team Capacity then showed those hours under a ghost project called "Unplanned" with no activity to open.
   Fix: (1) after a delete, entries that point at a deleted project / deleted sub milestone are moved to
   db.unplannedArchive (never destroyed); (2) an Admin's browser tidies the old ones once per load;
   (3) edptUnplannedReport() prints what is counted, for checking in the browser console. */
(function(){
  'use strict';
  function D(){ try{ return (typeof db!=='undefined')?db:null; }catch(e){ return null; } }
  function projects(){ const d=D(); return (d&&d.projects)||[]; }
  function subIdSet(){
    const s=new Set();
    projects().forEach(p=>(p.tasks||[]).forEach(t=>(t.subs||[]).forEach(x=>s.add(x.id))));
    return s;
  }
  function reason(e,pids,sids){
    if(e.projectId && !pids.has(e.projectId)) return 'project deleted';
    if(e.subId && !sids.has(e.subId)) return 'activity deleted';
    return '';
  }
  function orphans(){
    const d=D(); if(!d||!Array.isArray(d.unplanned)) return [];
    const pids=new Set(projects().map(p=>p.id)), sids=subIdSet();
    return d.unplanned.map(e=>({e,why:reason(e,pids,sids)})).filter(x=>x.why);
  }
  function prune(quiet){
    const o=orphans(); if(!o.length) return 0;
    const ids=new Set(o.map(x=>x.e.id)), now=Date.now();
    db.unplannedArchive=db.unplannedArchive||[];
    o.forEach(x=>db.unplannedArchive.push(Object.assign({},x.e,{archivedAt:now,archivedWhy:x.why})));
    db.unplanned=db.unplanned.filter(e=>!ids.has(e.id));
    try{ if(window.RP&&RP.invalidate) RP.invalidate(); }catch(e){}
    try{ save(false); }catch(e){}
    try{ if(typeof refreshTaskViews==='function') refreshTaskViews(); }catch(e){}
    try{ if(window.RP&&RP.render&&document.getElementById('capacity')&&!document.getElementById('capacity').classList.contains('hidden')) RP.render(); }catch(e){}
    if(!quiet){ try{ toast(o.length+' unplanned entr'+(o.length===1?'y':'ies')+' of deleted work removed from capacity'); }catch(e){} }
    return o.length;
  }
  function after(name){
    const f=window[name]; if(typeof f!=='function'||f.__edptOrph) return;
    const w=function(){ const r=f.apply(this,arguments); try{ setTimeout(()=>prune(true),0); }catch(e){} return r; };
    w.__edptOrph=true; window[name]=w;
  }
  ['deleteProjectById','deleteProject','deleteMainTask','deleteSubtask'].forEach(after);

  /* old leftovers: only an Admin's browser tidies them, so a normal user never gets a "no permission" save error */
  function isAdmin(){ try{ return typeof twAdmin==='function' && !!twAdmin(); }catch(e){ return false; } }
  let tries=0;
  (function auto(){
    if(++tries>40) return;
    if(D()&&Array.isArray(D().unplanned)&&typeof TW!=='undefined'&&TW.me){
      if(isAdmin()&&orphans().length){ prune(false); }
      return;
    }
    setTimeout(auto,1500);
  })();

  /* console check: what exactly is counted as Unplanned */
  window.edptUnplannedReport=function(){
    const pids=new Set(projects().map(p=>p.id)), sids=subIdSet();
    const rows=(db.unplanned||[]).map(e=>({person:e.person,date:e.date,hours:e.hours,note:e.note,
      project:(projects().find(p=>p.id===e.projectId)||{}).code||(e.projectId?'(deleted)':'(none)'),
      hasActivity:e.subId?sids.has(e.subId):'(log only)',problem:reason(e,pids,sids)||'-'}));
    console.table(rows);
    const total=rows.reduce((n,r)=>n+Number(r.hours||0),0), bad=rows.filter(r=>r.problem!=='-').reduce((n,r)=>n+Number(r.hours||0),0);
    console.log('Unplanned log entries:',rows.length,'· hours:',total,'· hours with no project/activity:',bad,'· archived:',(db.unplannedArchive||[]).length);
    return rows;
  };
  window.edptPruneUnplanned=function(){ return prune(false); };
})();
