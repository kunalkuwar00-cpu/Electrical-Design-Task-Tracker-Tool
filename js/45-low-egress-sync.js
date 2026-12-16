/* v36.4 — Low-egress sync (keeps the same behaviour, sends far fewer bytes out of Supabase).
   What it changes (browser side only; no table, RLS, login or save-function change):
   1. Realtime: instead of "send every browser the WHOLE tracker row (~150 KB) on every save", browsers now listen to a
      tiny "saved, version N" Broadcast hint sent by the person who saved. A slow version check (a few bytes) is the safety net.
   2. Hidden tabs do not download anything; they check once when the person comes back to the tab.
   3. The people list (edpt_profiles, active people) is read once and reused for 10 minutes instead of twice on every refresh.
   4. edptEgressReport() in the browser console shows what this browser has fetched.                                         */
(function(){
  'use strict';
  const POLL_MS=60*1000, IDLE_MS=5*60*1000, TTL=10*60*1000;
  const STAT={stateLoads:0,stateBytes:0,profHit:0,profMiss:0,hintsSent:0,hintsGot:0,hiddenDeferred:0,polls:0};

  /* ---------------------------------------------------------------- 3. people list cache */
  const COLS=['user_id','full_name','login_id','role','is_active','designation','department','reports_to_login_id'];
  let CACHE=null, INFL=null;
  const clearProfiles=()=>{ CACHE=null; INFL=null; };
  window.edptClearProfileCache=clearProfiles;
  function activeRows(real){
    if(CACHE&&Date.now()-CACHE.t<TTL){ STAT.profHit++; return Promise.resolve(CACHE.rows); }
    if(INFL) return INFL;
    STAT.profMiss++;
    INFL=Promise.resolve(real('edpt_profiles').select(COLS.join(',')).eq('is_active',true)).then(r=>{
      INFL=null; if(r&&!r.error&&Array.isArray(r.data)){ CACHE={t:Date.now(),rows:r.data}; return r.data; } return r;
    },e=>{ INFL=null; throw e; });
    return INFL;
  }
  if(typeof EDPT_SB!=='undefined'&&EDPT_SB&&typeof EDPT_SB.from==='function'&&!EDPT_SB.__lowEgress){
    const real=EDPT_SB.from.bind(EDPT_SB);
    EDPT_SB.from=function(table){
      if(table!=='edpt_profiles') return real(table);
      const ops=[];
      const run=async()=>{
        /* only the exact shape "select(some columns).eq('is_active', true)" is served from the cache */
        const sel=ops.filter(o=>o[0]==='select'), eqs=ops.filter(o=>o[0]==='eq');
        const simple=ops.length===2&&sel.length===1&&eqs.length===1&&eqs[0][1][0]==='is_active'&&eqs[0][1][1]===true
          &&String(sel[0][1][0]||'').split(',').map(x=>x.trim()).every(c=>COLS.includes(c));
        if(simple){
          const cols=String(sel[0][1][0]).split(',').map(x=>x.trim());
          const rows=await activeRows(real);
          if(rows&&!Array.isArray(rows)) return rows;           /* an error result is passed on as it is */
          return {data:rows.map(r=>{ const o={}; cols.forEach(c=>o[c]=r[c]); return o; }),error:null};
        }
        let b=real(table); ops.forEach(o=>{ b=b[o[0]].apply(b,o[1]); }); return b;   /* everything else: untouched */
      };
      const px=new Proxy({},{get(_,k){
        if(k==='then') return (res,rej)=>run().then(res,rej);
        return (...a)=>{ ops.push([k,a]); return px; };
      }});
      return px;
    };
    EDPT_SB.__lowEgress=true;
  }
  /* a person who clicks Refresh, or signs in again, always gets the people list fresh */
  ['edptRefreshSharedWorkspace','edptRefreshPeople','edptFinishLogin'].forEach(n=>{
    const f=window[n]; if(typeof f!=='function') return;
    window[n]=function(){ clearProfiles(); return f.apply(this,arguments); };
  });

  /* ---------------------------------------------------------------- state download counter (for the report) */
  const ld0=window.edptLoadCloudState;
  if(typeof ld0==='function') window.edptLoadCloudState=async function(){
    const r=await ld0.apply(this,arguments);
    try{ STAT.stateLoads++; STAT.stateBytes+=JSON.stringify(db).length; }catch(e){}
    return r;
  };

  /* ---------------------------------------------------------------- 1+2. tiny "saved" hints instead of whole-row realtime */
  let CH=null, HINT=null, PENDING=false, lastActive=Date.now(), lastCheck=Date.now();
  function hint(v){
    if(!HINT) return;
    if(document.hidden){ PENDING=true; STAT.hiddenDeferred++; return; }
    lastCheck=Date.now(); HINT(v?{new:{version:v}}:undefined);
  }
  window.edptLowEgressSubscribe=function(burst){
    HINT=burst;
    try{ if(window.EDPT_STATE_CHANNEL) EDPT_SB.removeChannel(window.EDPT_STATE_CHANNEL); }catch(e){}
    try{
      CH=EDPT_SB.channel('edpt-saved-hint')
        .on('broadcast',{event:'saved'},m=>{ STAT.hintsGot++; hint(Number(m&&m.payload&&m.payload.v||0)); })
        .subscribe();
      window.EDPT_STATE_CHANNEL=CH;
    }catch(e){ console.warn('ADPT low-egress: hint channel not available, version check will be used',e); }
  };
  const cs0=window.edptCloudSave;
  if(typeof cs0==='function') window.edptCloudSave=async function(){
    const v0=Number(EDPT_CLOUD_VERSION||0);
    const r=await cs0.apply(this,arguments);
    try{ const v1=Number(EDPT_CLOUD_VERSION||0); if(v1>v0&&CH){ CH.send({type:'broadcast',event:'saved',payload:{v:v1}}); STAT.hintsSent++; } }catch(e){}
    return r;
  };
  /* safety net: one tiny version check a minute while the tab is visible and the person is active */
  setInterval(()=>{
    try{ if(!HINT||document.hidden||typeof TW==='undefined'||!TW.me) return;
      if(Date.now()-lastActive>IDLE_MS) return;
      STAT.polls++; lastCheck=Date.now(); HINT(); }catch(e){}
  },POLL_MS);
  ['mousemove','mousedown','keydown','touchstart','wheel','scroll'].forEach(ev=>window.addEventListener(ev,()=>{
    const now=Date.now(), wasIdle=now-lastActive>IDLE_MS; lastActive=now;
    if(wasIdle&&HINT&&!document.hidden&&typeof TW!=='undefined'&&TW.me){ lastCheck=now; HINT(); }
  },{passive:true,capture:true}));
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden||!HINT||typeof TW==='undefined'||!TW.me) return;
    if(PENDING||Date.now()-lastCheck>30000){ PENDING=false; lastCheck=Date.now(); HINT(); }
  });

  window.edptEgressReport=function(){
    const o=Object.assign({},STAT,{stateKBperDownload:STAT.stateLoads?Math.round(STAT.stateBytes/STAT.stateLoads/1024):0});
    console.table([o]); return o;
  };
})();
