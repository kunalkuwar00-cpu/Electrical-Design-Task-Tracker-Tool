/* ===== v36.7 — Presentation mode for the Project Dashboard + PDF for RCA & CAPA =====
   Adds only new buttons. Nothing existing is changed or removed.
   - "Presentation" button on the Project Dashboard: full-screen slides for a chosen financial-year quarter
     (Q1 Apr-Jun, Q2 Jul-Sep, Q3 Oct-Dec, Q4 Jan-Mar), arrow keys to move, "Download PDF" for the whole deck.
   - "PDF" button on every RCA & CAPA row, and "Download PDF (all)" for the register.
   PDF = the browser's own print window: choose "Save as PDF". No library, no data sent anywhere.
   Who sees the buttons: everyone who can open the Project Dashboard (Project Hub - View permission).
   To remove: delete the 46 line from index.html. */
(function(){
  'use strict';
  const E=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const N=v=>{ if(typeof v==='number') return isFinite(v)?v:0; const n=Number(String(v??'').replace(/[₹,\s]|Rs\.?/gi,'')); return isFinite(n)?n:0; };
  const inr=v=>'₹ '+Math.round(N(v)).toLocaleString('en-IN');
  const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  const today=()=>typeof twToday==='function'?twToday():iso(new Date());
  const fd=s=>{ if(!s) return '—'; try{ return typeof fmtDate==='function'?fmtDate(s):s; }catch(e){ return s; } };
  const key=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]/g,'');
  const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const D=()=>(typeof db!=='undefined'?db:null);
  const REG=()=>window.EDPT_QMS_REG||{};
  const canView=()=>{ try{ return typeof window.edptCan==='function'?window.edptCan('Project Hub','View'):!!(twU()&&twU().admin); }catch(e){ return false; } };
  const nameOf=id=>{ try{ return id&&D().users&&D().users[id]?twName(id):(id||'—'); }catch(e){ return id||'—'; } };

  /* ---------- financial-year quarters (India: Q1 Apr-Jun ... Q4 Jan-Mar) ---------- */
  const fyOf=d=>d.getMonth()>=3?d.getFullYear():d.getFullYear()-1;
  const fyLabel=y=>`FY ${y}-${String(y+1).slice(2)}`;
  function qBounds(fy,q){ const m0=3+(q-1)*3, a=new Date(fy,m0,1,12), b=new Date(fy,m0+3,0,12); return {a:iso(a),b:iso(b),label:`Q${q} ${fyLabel(fy)} (${MON[a.getMonth()]}–${MON[b.getMonth()]} ${b.getFullYear()})`,short:`Q${q} ${fyLabel(fy)}`}; }
  function periodOptions(){
    const now=new Date(), fy=fyOf(now), cq=Math.floor(((now.getMonth()+9)%12)/3)+1, o=[];
    for(let y=fy+1;y>=fy-3;y--) for(let q=4;q>=1;q--){ const b=qBounds(y,q); o.push({v:`q:${y}:${q}`,...b}); }
    for(let y=fy;y>=fy-2;y--) o.push({v:`fy:${y}`,a:`${y}-04-01`,b:`${y+1}-03-31`,label:`${fyLabel(y)} (Apr ${y} – Mar ${y+1})`,short:fyLabel(y)});
    o.push({v:'all',a:'0000-01-01',b:'9999-12-31',label:'Overall (all dates)',short:'Overall'});
    return {o,def:`q:${fy}:${cq}`};
  }
  const inP=(d,P)=>{ d=String(d||'').slice(0,10); return !!d&&d>=P.a&&d<=P.b; };

  /* ---------- data ---------- */
  function dashSel(){ try{ const v=JSON.parse(localStorage.getItem('edptDashSel')||'null'); return v&&typeof v==='object'?{seg:v.seg||'',off:Array.isArray(v.off)?v.off:[]}:{seg:'',off:[]}; }catch(e){ return {seg:'',off:[]}; } }
  function projects(){
    const s=dashSel();
    return ((D().projects)||[]).filter(p=>String(p.code||'').trim()).filter(p=>(!s.seg||String(p.segment||'').trim()===s.seg)&&!s.off.includes(p.id))
      .sort((a,b)=>String(a.code).localeCompare(String(b.code),undefined,{numeric:true}));
  }
  const projByCode=c=>{ const k=key(String(c||'').split(/\s+[—-]\s+/)[0]); return k?((D().projects)||[]).find(p=>key(p.code)===k):null; };
  const projOf=r=>(r.projectId&&((D().projects)||[]).find(p=>p.id===r.projectId))||projByCode(r.projectCode);
  const codeOf=r=>{ const p=projOf(r); return p?p.code:(r.projectCode||''); };
  const recDate=(k,r)=>String(r[(REG()[k]||{}).dateKey]||'').slice(0,10)||(r.at&&!isNaN(new Date(r.at))?iso(new Date(r.at)):'');
  const progOf=p=>{ try{ const it=typeof projectLeafItems==='function'?projectLeafItems(p):[]; return it.length?Math.round(it.reduce((a,x)=>a+(x.progress||0),0)/it.length):0; }catch(e){ return 0; } };
  const delayOf=p=>{ try{ return typeof projDelay==='function'?(Number(projDelay(p))||0):0; }catch(e){ return 0; } };
  const stageOf=p=>String(p.stage||'—');
  const peopleOf=v=>String(v||'').split(/[,;\n&]|\band\b/i).map(s=>s.trim()).filter(Boolean);
  const hoursOf=r=>{ const has=['s1h','s2h','s3h'].some(k=>r[k]!==''&&r[k]!=null); return has?N(r.s1h)+N(r.s2h)+N(r.s3h):N(r.totalH); };

  function collect(P){
    const reg=REG(), q=(D().qms)||{}, keep=new Set(projects().map(p=>p.id));
    const all=projects();
    const act=all.filter(p=>{ if(P.v==='all') return true; const a=p.start||'', b=p.end||''; if(!a&&!b) return true; return (!a||a<=P.b)&&(!b||b>=P.a); });
    const rec=k=>(Array.isArray(q[k])?q[k]:[]).filter(r=>{ const p=projOf(r); if(p&&!keep.has(p.id)) return false; return P.v==='all'||inP(recDate(k,r),P); });
    const R={}; ['cn','si','rca','copq','cs','gp'].forEach(k=>R[k]=rec(k));
    const rows=act.map(p=>({p,prog:progOf(p),delay:delayOf(p),stage:stageOf(p)}));
    const rcaAll=(Array.isArray(q.rca)?q.rca:[]).filter(r=>{ const p=projOf(r); return !p||keep.has(p.id); });
    return {act,rows,R,rcaAll,reg};
  }

  /* ---------- tiny SVG charts ---------- */
  function bars(items,o){ o=o||{};
    items=items.filter(x=>x.v>0).slice(0,o.max||8); if(!items.length) return '<p class="pd-muted">No data in this period.</p>';
    const mx=Math.max(...items.map(x=>x.v)), fmt=o.fmt||(v=>String(v));
    return `<div class="pd-bars">${items.map(x=>`<div class="pd-br"><span class="pd-bl" title="${E(x.l)}">${E(x.l)}</span><span class="pd-bt"><i style="width:${Math.max(3,Math.round(x.v/mx*100))}%;background:${x.c||'var(--pd-acc)'}"></i></span><b class="pd-bv">${E(fmt(x.v))}</b></div>`).join('')}</div>`; }

  /* ---------- SVG graphs (no library) ---------- */
  const PAL=['#2563eb','#e5484d','#7c3aed','#d97706','#1f9d61','#0891b2','#db2777','#65a30d'];
  const compact=v=>{ v=N(v); const a=Math.abs(v); return a>=1e7?(v/1e7).toFixed(1).replace(/\.0$/,'')+'Cr':a>=1e5?(v/1e5).toFixed(1).replace(/\.0$/,'')+'L':a>=1e3?(v/1e3).toFixed(1).replace(/\.0$/,'')+'k':String(Math.round(v*10)/10); };
  const cut=(t,n)=>{ t=String(t==null?'':t); return t.length>n?t.slice(0,n-1)+'…':t; };
  const legend=items=>`<div class="pd-lg">${items.map(x=>`<span><i style="background:${x.c}"></i>${E(x.n)}</span>`).join('')}</div>`;
  function donut(items,o){ o=o||{}; items=items.filter(x=>x.v>0); const tot=items.reduce((a,x)=>a+x.v,0);
    if(!tot) return '<p class="pd-muted">No data in this period.</p>';
    const r=62,sw=28,C=2*Math.PI*r; let acc=0;
    const arcs=items.map((x,i)=>{ const c=x.c||PAL[i%PAL.length], len=x.v/tot*C, d=`<circle cx="110" cy="110" r="${r}" fill="none" stroke="${c}" stroke-width="${sw}" stroke-dasharray="${len.toFixed(2)} ${(C-len).toFixed(2)}" stroke-dashoffset="${(-acc).toFixed(2)}" transform="rotate(-90 110 110)"/>`; acc+=len; return d; }).join('');
    const fmt=o.fmt||(v=>String(v));
    return `<div class="pd-donut"><svg viewBox="0 0 220 220" class="pd-svg"><circle cx="110" cy="110" r="${r}" fill="none" stroke="var(--pd-track)" stroke-width="${sw}"/>${arcs}<text x="110" y="${o.s?112:120}" text-anchor="middle" font-size="34" font-weight="600" fill="var(--pd-fg)">${E(o.c!=null?o.c:tot)}</text>${o.s?`<text x="110" y="134" text-anchor="middle" font-size="12" fill="var(--pd-mut)">${E(o.s)}</text>`:''}</svg>
      <ul class="pd-dl">${items.map((x,i)=>`<li><i style="background:${x.c||PAL[i%PAL.length]}"></i><span>${E(x.l)}</span><b>${E(fmt(x.v))}</b><em>${Math.round(x.v/tot*100)}%</em></li>`).join('')}</ul></div>`; }
  function cols(cats,series,o){ o=o||{};
    if(!cats.length||!series.some(s=>s.vals.some(v=>v>0))) return '<p class="pd-muted">No data in this period.</p>';
    const W=o.w||600,H=o.h||250,L=46,R=8,T=20,B=38,n=cats.length,stack=!!o.stack,fmt=o.fmt||compact;
    const tot=i=>series.reduce((a,s)=>a+(s.vals[i]||0),0);
    const raw=Math.max(1e-9,stack?Math.max(...cats.map((_,i)=>tot(i))):Math.max(...series.map(s=>Math.max(...s.vals))));
    const ints=!o.money; let step=raw/4; const mag=Math.pow(10,Math.floor(Math.log10(step))), f=step/mag; step=(f<=1?1:f<=2?2:f<=2.5?2.5:f<=5?5:10)*mag; if(ints) step=Math.max(1,Math.ceil(step));
    const nt=Math.max(1,Math.ceil(raw/step-1e-9)), top=step*nt;
    const ph=H-T-B,pw=W-L-R,gw=pw/n,Y=v=>T+ph-(v/top)*ph;
    let g='';
    for(let k=0;k<=nt;k++){ const v=step*k,y=Y(v); g+=`<line x1="${L}" x2="${W-R}" y1="${y}" y2="${y}" stroke="var(--pd-line)" stroke-width="1"/><text x="${L-6}" y="${y+4}" text-anchor="end" font-size="10.5" fill="var(--pd-mut)">${E(fmt(v))}</text>`; }
    const bw=stack?Math.min(46,gw*.62):Math.min(34,gw*.74/series.length);
    cats.forEach((c,i)=>{ const cx=L+gw*i+gw/2;
      if(stack){ let acc=0; series.forEach(s=>{ const v=s.vals[i]||0; if(v>0){ const y1=Y(acc+v),y0=Y(acc); g+=`<rect x="${cx-bw/2}" y="${y1}" width="${bw}" height="${Math.max(1,y0-y1)}" fill="${s.c}" rx="2"/>`; acc+=v; } }); if(acc>0) g+=`<text x="${cx}" y="${Y(acc)-5}" text-anchor="middle" font-size="10.5" font-weight="600" fill="var(--pd-fg)">${E(fmt(acc))}</text>`; }
      else series.forEach((s,j)=>{ const v=s.vals[i]||0, x=cx-bw*series.length/2+j*bw; if(v>0){ g+=`<rect x="${x+1}" y="${Y(v)}" width="${bw-2}" height="${Math.max(1,Y(0)-Y(v))}" fill="${s.c}" rx="2"/><text x="${x+bw/2}" y="${Y(v)-5}" text-anchor="middle" font-size="10.5" font-weight="600" fill="var(--pd-fg)">${E(fmt(v))}</text>`; } });
      g+=`<text x="${cx}" y="${H-B+16}" text-anchor="middle" font-size="10.5" fill="var(--pd-mut)">${E(cut(c,n>10?7:n>8?9:12))}</text>`; });
    g+=`<line x1="${L}" x2="${W-R}" y1="${Y(0)}" y2="${Y(0)}" stroke="var(--pd-mut)" stroke-width="1"/>`;
    return `<svg viewBox="0 0 ${W} ${H}" class="pd-svg">${g}</svg>${series.length>1?legend(series.map(s=>({n:s.n,c:s.c}))):''}`; }
  function hprog(rows){ if(!rows.length) return '<p class="pd-muted">No projects in this period.</p>';
    return `<div class="pd-bars">${rows.map(r=>{ const done=/^completed$/i.test(r.stage),hold=/hold/i.test(r.stage),c=done?'#6b7893':hold?'#94a3b8':r.delay>0?'#e5484d':'#1f9d61';
      return `<div class="pd-br pd-pg"><span class="pd-bl" title="${E(r.p.name||'')}"><b>${E(r.p.code)}</b></span><span class="pd-bt"><i style="width:${Math.max(2,r.prog)}%;background:${c}"></i></span><b class="pd-bv" style="color:${c}">${r.prog}%${r.delay>0&&!done&&!hold?` · +${r.delay}d`:''}</b></div>`; }).join('')}</div>`; }
  function monthsOf(P,R){
    let a=P.a,b=P.b;
    if(P.v==='all'||!a||!b){ const ds=[]; Object.keys(R).forEach(k=>R[k].forEach(r=>{ const d=recDate(k,r); if(d) ds.push(d); })); if(!ds.length) return []; ds.sort(); a=ds[0]; b=ds[ds.length-1]; }
    const out=[]; let y=+a.slice(0,4), m=+a.slice(5,7); const ey=+b.slice(0,4), em=+b.slice(5,7);
    while((y<ey||(y===ey&&m<=em))&&out.length<60){ out.push(y+'-'+String(m).padStart(2,'0')); m++; if(m>12){ m=1; y++; } }
    return out.slice(-12); }
  const mLabel=k=>MON[+k.slice(5,7)-1]+' '+k.slice(2,4);
  const tile=(l,v,s,c)=>`<div class="pd-tile"><span>${E(l)}</span><b style="${c?`color:${c}`:''}">${v}</b>${s?`<em>${s}</em>`:''}</div>`;
  const chip=(t,c)=>`<span class="pd-chip" style="color:${c};border-color:${c}">${E(t)}</span>`;

  /* ---------- slides ---------- */
  function slides(P){
    const {act,rows,R,rcaAll,reg}=collect(P), S=[];
    const done=rows.filter(r=>/^completed$/i.test(r.stage)).length, hold=rows.filter(r=>/hold/i.test(r.stage)).length;
    const live=rows.filter(r=>!/^completed$/i.test(r.stage)&&!/hold/i.test(r.stage));
    const late=live.filter(r=>r.delay>0), ontrack=live.length-late.length;
    const avg=live.length?Math.round(live.reduce((a,r)=>a+r.prog,0)/live.length):0;
    const sum=(k,f)=>R[k].reduce((n,r)=>n+f(r),0);
    const copqC=sum('copq',r=>reg.copq?N(reg.copq.money(r)):0), copqH=sum('copq',hoursOf);
    const csAct=R.cs.filter(r=>r.stype!=='Potential Saving').reduce((n,r)=>n+(reg.cs?N(reg.cs.money(r)):0),0);
    const csPot=R.cs.filter(r=>r.stype==='Potential Saving').reduce((n,r)=>n+(reg.cs?N(reg.cs.money(r)):0),0);
    const cnCost=sum('cn',r=>N(r.cost));
    const rcaClosed=R.rca.filter(r=>r.lifecycle==='Closed').length, rcaOpenAll=rcaAll.filter(r=>r.lifecycle!=='Closed');
    const siOpen=R.si.filter(r=>r.status!=='Closed').length;

    S.push({t:'title',h:`<div class="pd-title"><small>Electrical Design Department</small><h1>Project Dashboard Review</h1><h2>${E(P.label)}</h2><p>Prepared ${E(fd(today()))} · ${act.length} project${act.length===1?'':'s'} in scope</p></div>`});

    const stages={}; rows.forEach(r=>stages[r.stage]=(stages[r.stage]||0)+1);
    const stArr=Object.entries(stages).sort((x,y)=>y[1]-x[1]);
    const mini=(l,v,c)=>`<div class="pd-mini"><b style="${c?'color:'+c:''}">${v}</b><span>${E(l)}</span></div>`;
    S.push({t:'Portfolio at a glance',h:`<div class="pd-cols pd-top"><div><h3>Project health</h3>${donut([{l:'On track',v:ontrack,c:'#1f9d61'},{l:'Delayed',v:late.length,c:'#e5484d'},{l:'Completed',v:done,c:'#6b7893'},{l:'On hold',v:hold,c:'#d97706'}],{c:rows.length,s:'projects'})}</div>
      <div><h3>Projects by stage</h3>${cols(stArr.map(x=>x[0]),[{n:'Projects',c:'#2563eb',vals:stArr.map(x=>x[1])}],{h:300})}</div></div>
      <div class="pd-minis">${mini('Average progress (running)',avg+'%')}${mini('On track',ontrack,'#1f9d61')}${mini('Delayed',late.length,late.length?'#e5484d':'')}${mini('Completed',done)}${mini('On hold',hold)}</div>`});

    const sorted=rows.slice().sort((a,b)=>(b.delay-a.delay)||String(a.p.code).localeCompare(String(b.p.code),undefined,{numeric:true}));
    for(let i=0,n=Math.max(1,Math.ceil(sorted.length/14));i<n;i++){ const part=sorted.slice(i*14,i*14+14), h1=part.slice(0,7), h2=part.slice(7);
      S.push({t:`Project progress and delay${n>1?` (${i+1} of ${n})`:''}`,h:`<div class="pd-cols"><div>${hprog(h1)}</div><div>${hprog(h2)}</div></div><div class="pd-lg" style="margin-top:14px"><span><i style="background:#1f9d61"></i>On track</span><span><i style="background:#e5484d"></i>Delayed (+days late)</span><span><i style="background:#94a3b8"></i>On hold / completed</span></div>`}); }

    const lateTop=late.slice().sort((x,y)=>y.delay-x.delay).slice(0,10);
    const bk=[{l:'1–7 days',v:late.filter(r=>r.delay<=7).length,c:'#f59e0b'},{l:'8–14 days',v:late.filter(r=>r.delay>7&&r.delay<=14).length,c:'#ea580c'},{l:'15+ days',v:late.filter(r=>r.delay>14).length,c:'#b91c1c'}];
    S.push({t:'Delay analysis',h:late.length?`<div class="pd-cols pd-top"><div><h3>Days delayed, by project</h3>${cols(lateTop.map(r=>r.p.code),[{n:'Delay (days)',c:'#e5484d',vals:lateTop.map(r=>r.delay)}],{h:340,fmt:v=>String(Math.round(v))})}</div><div><h3>How late are the delayed projects?</h3>${donut(bk,{c:late.length,s:'delayed'})}</div></div>`:`<p class="pd-muted">No delayed projects. All running projects are on plan.</p>`});

    const ms=monthsOf(P,R), regs=[['cn','Change notes','#2563eb'],['si','Site issues','#e5484d'],['rca','RCA & CAPA','#7c3aed'],['copq','COPQ','#d97706'],['cs','Cost saving','#1f9d61'],['gp','Good practices','#0891b2']];
    const cnt=(k,m)=>R[k].filter(r=>recDate(k,r).slice(0,7)===m).length;
    S.push({t:'Quality records',h:`<div class="pd-cols pd-top"><div><h3>Records by type</h3>${donut(regs.map(([k,l,c])=>({l,v:R[k].length,c})),{s:'records'})}</div><div><h3>Records raised per month</h3>${cols(ms.map(mLabel),regs.map(([k,l,c])=>({n:l,c,vals:ms.map(m=>cnt(k,m))})),{stack:true,h:320,fmt:v=>String(Math.round(v))})}</div></div>
      <div class="pd-minis">${mini('Change-note cost effect',inr(cnCost))}${mini('Site issues still open',siOpen,siOpen?'#b9770e':'')}${mini('RCA & CAPA closed',rcaClosed+' of '+R.rca.length)}</div>`});

    const byType={}; R.rca.forEach(r=>{ const t=r.type||'Other'; byType[t]=(byType[t]||0)+1; });
    const openList=rcaOpenAll.slice().sort((a,b)=>String(b.dateOccurred||'').localeCompare(String(a.dateOccurred||''))).slice(0,4);
    const rcaMon=ms.map(m=>R.rca.filter(r=>recDate('rca',r).slice(0,7)===m).length);
    S.push({t:'RCA & CAPA',h:`<div class="pd-cols pd-top3"><div><h3>By type of problem</h3>${donut(Object.entries(byType).map(([l,v],i)=>({l,v,c:PAL[i%PAL.length]})),{s:'raised'})}</div><div><h3>Open vs closed</h3>${donut([{l:'Closed',v:rcaClosed,c:'#1f9d61'},{l:'Open (this period)',v:R.rca.length-rcaClosed,c:'#e5484d'}],{c:rcaOpenAll.length,s:'open in total'})}</div><div><h3>Raised per month</h3>${cols(ms.map(mLabel),[{n:'RCA',c:'#7c3aed',vals:rcaMon}],{h:270,w:420,fmt:v=>String(Math.round(v))})}</div></div>
      <h3>Latest open items</h3><table class="pd-t pd-s"><thead><tr><th>No.</th><th>Project</th><th>Problem</th><th>Status</th></tr></thead><tbody>${openList.map(r=>`<tr><td><b>${E(r.no||'')}</b></td><td>${E(codeOf(r))}</td><td>${E(String(r.describe||'').slice(0,90))}${String(r.describe||'').length>90?'…':''}</td><td>${E(r.lifecycle||'Open')}</td></tr>`).join('')||'<tr><td colspan="4" class="pd-muted">No open RCA / CAPA.</td></tr>'}</tbody></table>`});

    const perProj=(k,f)=>{ const m={}; R[k].forEach(r=>{ const c=codeOf(r)||'—'; m[c]=(m[c]||0)+f(r); }); return m; };
    const pc=perProj('copq',r=>reg.copq?N(reg.copq.money(r)):0), ps=perProj('cs',r=>reg.cs?N(reg.cs.money(r)):0);
    const topOf=m=>Object.entries(m).filter(x=>x[1]>0).sort((x,y)=>y[1]-x[1]).slice(0,8);
    const csMon=ms.map(m=>R.cs.filter(r=>recDate('cs',r).slice(0,7)===m).reduce((n,r)=>n+(reg.cs?N(reg.cs.money(r)):0),0)), cqMon=ms.map(m=>R.copq.filter(r=>recDate('copq',r).slice(0,7)===m).reduce((n,r)=>n+(reg.copq?N(reg.copq.money(r)):0),0));
    const tc=topOf(pc), ts=topOf(ps);
    S.push({t:'Cost of poor quality',h:`<div class="pd-cols pd-top"><div><h3>By project (₹)</h3>${cols(tc.map(x=>x[0]),[{n:'Cost of poor quality',c:'#e5484d',vals:tc.map(x=>x[1])}],{h:320,money:1})}</div><div><h3>By month (₹)</h3>${cols(ms.map(mLabel),[{n:'Cost of poor quality',c:'#e5484d',vals:cqMon}],{h:320,money:1})}</div></div>
      <div class="pd-minis">${mini('Total cost of poor quality',inr(copqC),'#e5484d')}${mini('Hours lost',Math.round(copqH*10)/10)}${mini('COPQ entries',R.copq.length)}</div>`});
    S.push({t:'Cost saving',h:`<div class="pd-cols pd-top"><div><h3>By project (₹)</h3>${cols(ts.map(x=>x[0]),[{n:'Cost saving',c:'#1f9d61',vals:ts.map(x=>x[1])}],{h:320,money:1})}</div><div><h3>By month (₹)</h3>${cols(ms.map(mLabel),[{n:'Cost saving',c:'#1f9d61',vals:csMon}],{h:320,money:1})}</div></div>
      <div class="pd-minis">${mini('Cost saving (actual)',inr(csAct),'#1f9d61')}${mini('Potential saving',inr(csPot))}${mini('Cost saving entries',R.cs.length)}</div>`});

    const pm={}; const add=(n,k,v)=>{ peopleOf(n).forEach(nm=>{ const o=(pm[nm]||(pm[nm]={rca:0,copq:0,cs:0,gp:0,cn:0,si:0})); o[k]+=v; }); };
    R.rca.forEach(r=>add(r.team,'rca',1)); R.copq.forEach(r=>add(r.responsible,'copq',reg.copq?N(reg.copq.money(r)):0));
    R.cs.forEach(r=>add(r.designer,'cs',reg.cs?N(reg.cs.money(r)):0)); R.gp.forEach(r=>add(r.designer||r.team,'gp',1));
    R.cn.forEach(r=>add(r.preparedBy,'cn',1)); R.si.forEach(r=>add(r.owner||r.reportedBy,'si',1));
    const pr=Object.entries(pm).sort((a,b)=>(b[1].cs-a[1].cs)||(b[1].rca-a[1].rca)).slice(0,8);
    S.push({t:'By person',h:`<div class="pd-cols pd-top3"><div><h3>Records by person</h3>${cols(pr.map(x=>x[0]),[{n:'RCA & CAPA',c:'#7c3aed',vals:pr.map(x=>x[1].rca)},{n:'Change notes',c:'#2563eb',vals:pr.map(x=>x[1].cn)},{n:'Site issues',c:'#e5484d',vals:pr.map(x=>x[1].si)},{n:'Good practices',c:'#0891b2',vals:pr.map(x=>x[1].gp)}],{stack:true,h:360,w:420,fmt:v=>String(Math.round(v))})}</div><div><h3>Cost of poor quality (₹)</h3>${cols(pr.map(x=>x[0]),[{n:'Cost of poor quality',c:'#e5484d',vals:pr.map(x=>x[1].copq)}],{h:360,w:420,money:1})}</div><div><h3>Cost saving (₹)</h3>${cols(pr.map(x=>x[0]),[{n:'Cost saving',c:'#1f9d61',vals:pr.map(x=>x[1].cs)}],{h:360,w:420,money:1})}</div></div>`});

    const att=late.slice().sort((a,b)=>b.delay-a.delay).slice(0,6);
    S.push({t:'Needs attention',h:`${att.length?`<h3>Most delayed projects: progress against delay</h3><div class="pd-cols"><div>${hprog(att)}</div><div><table class="pd-t pd-s"><thead><tr><th>Project</th><th>Stage</th><th>Lead</th><th class="r">Delay</th></tr></thead><tbody>${att.map(r=>`<tr><td><b>${E(r.p.code)}</b></td><td>${E(r.stage)}</td><td>${E(nameOf(r.p.lead))}</td><td class="r" style="color:#e5484d;font-weight:600">${r.delay} d</td></tr>`).join('')}</tbody></table></div></div>`:'<p class="pd-muted">No delayed projects. All running projects are on plan.</p>'}
      <div class="pd-minis">${mini('RCA & CAPA open',rcaOpenAll.length,rcaOpenAll.length?'#e5484d':'')}${mini('Site issues open',siOpen,siOpen?'#b9770e':'')}</div>`});

    S.push({t:'Summary',h:`<ul class="pd-sum"><li><b>${ontrack}</b> of <b>${live.length}</b> running projects are on track; <b>${late.length}</b> delayed.</li><li><b>${done}</b> project${done===1?'':'s'} completed and <b>${hold}</b> on hold.</li><li>Cost saving <b>${inr(csAct)}</b> against cost of poor quality <b>${inr(copqC)}</b>.</li><li><b>${R.rca.length}</b> RCA / CAPA raised, <b>${rcaClosed}</b> closed.</li><li><b>${R.gp.length}</b> good practice${R.gp.length===1?'':'s'} recorded.</li></ul>`});
    return S;
  }

  /* ---------- styles ---------- */
  /* CONTENT rules are used on screen (inside #pdDeck) and in the print page (a separate hidden page, so the app's own styles never leak in) */
  const CONTENT=`
.pd-slide h3,.pd-doc h3{font-size:15px;margin:14px 0 8px;color:var(--pd-acc)}
.pd-hd{font-size:26px;font-weight:600;margin:0 0 14px;color:var(--pd-fg)}
.pd-foot{position:absolute;left:44px;right:44px;bottom:12px;display:flex;justify-content:space-between;font-size:11px;color:var(--pd-mut)}
.pd-title{margin:auto 0}.pd-title small{color:var(--pd-acc);letter-spacing:.12em;text-transform:uppercase;font-size:13px}.pd-title h1{font-size:48px;margin:10px 0 6px;color:var(--pd-fg)}.pd-title h2{font-size:26px;font-weight:500;margin:0 0 18px;color:var(--pd-fg)}.pd-title p{color:var(--pd-mut)}
.pd-tiles{display:grid;grid-template-columns:repeat(3,1fr);gap:14px}
.pd-tile{border:1px solid var(--pd-line);border-radius:12px;padding:14px 16px;background:var(--pd-tile);display:flex;flex-direction:column;gap:4px}
.pd-tile span{font-size:12px;color:var(--pd-mut);text-transform:uppercase;letter-spacing:.05em}.pd-tile b{font-size:30px;font-weight:600}.pd-tile em{font-style:normal;font-size:12px;color:var(--pd-mut)}
.pd-t{border-collapse:collapse;width:100%;font-size:13px}.pd-t th{text-align:left;color:var(--pd-mut);font-weight:500;padding:7px 8px;border-bottom:1px solid var(--pd-line);font-size:12px}.pd-t td{padding:7px 8px;border-bottom:1px solid var(--pd-line);vertical-align:top}.pd-t .r{text-align:right}.pd-s{font-size:12px}
.pd-chip{display:inline-block;border:1px solid;border-radius:999px;padding:1px 10px;font-size:12px;font-weight:500;white-space:nowrap}
.pd-muted{color:var(--pd-mut);font-size:13px}.pd-cols{display:grid;grid-template-columns:1fr 1fr;gap:28px}
.pd-bars{display:flex;flex-direction:column;gap:7px}.pd-br{display:grid;grid-template-columns:150px 1fr 90px;gap:10px;align-items:center;font-size:13px}.pd-bl{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pd-bt{height:14px;background:var(--pd-track);border-radius:7px;overflow:hidden;display:block}.pd-bt i{display:block;height:100%;border-radius:7px}.pd-bv{text-align:right}
.pd-svg{width:100%;height:auto;display:block;max-height:100%}
.pd-lg{display:flex;flex-wrap:wrap;gap:6px 16px;font-size:12px;color:var(--pd-mut);margin-top:4px}.pd-lg i,.pd-dl i{display:inline-block;width:10px;height:10px;border-radius:3px}.pd-lg i{margin-right:6px}
.pd-donut{display:flex;align-items:center;gap:16px}.pd-donut .pd-svg{width:210px;flex:none}
.pd-dl{list-style:none;margin:0;padding:0;font-size:13px;flex:1;min-width:0}.pd-dl li{display:grid;grid-template-columns:12px 1fr auto 40px;gap:8px;padding:4px 0;border-bottom:1px solid var(--pd-line);align-items:center}.pd-dl li span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pd-dl em{font-style:normal;color:var(--pd-mut);text-align:right;font-size:12px}
.pd-minis{display:flex;gap:14px;margin-top:auto;padding-top:12px;flex-wrap:wrap}.pd-mini{flex:1;min-width:120px;border:1px solid var(--pd-line);background:var(--pd-tile);border-radius:10px;padding:9px 14px;display:flex;flex-direction:column}.pd-mini b{font-size:21px;font-weight:600}.pd-mini span{font-size:11.5px;color:var(--pd-mut)}
.pd-pg .pd-bt{height:18px}.pd-pg{padding:6px 0;font-size:14px}.pd-pg{grid-template-columns:90px 1fr 100px!important}
.pd-top3{grid-template-columns:1fr 1fr 1.05fr;gap:18px}.pd-top3 .pd-donut{flex-direction:column;align-items:stretch}.pd-top3 .pd-donut .pd-svg{width:150px;margin:0 auto}
.pd-sum{font-size:20px;line-height:1.9;padding-left:22px}
.pd-doc{font-size:11.5px;line-height:1.45;color:#1f2a44}.pd-doc h1{font-size:20px;margin:0}.pd-doc .hd{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:3px solid #142039;padding-bottom:8px;margin-bottom:10px}.pd-doc .hd small{color:#5a6784}
.pd-doc table{border-collapse:collapse;width:100%;margin:6px 0 10px}.pd-doc th,.pd-doc td{border:1px solid #c9d2e4;padding:5px 7px;text-align:left;vertical-align:top}.pd-doc th{background:#142039;color:#fff;font-weight:500}.pd-doc td.k{background:#f3f5fa;width:22%;font-weight:600}
.pd-doc h4{break-after:avoid;margin:12px 0 4px;font-size:12.5px;background:#eef1f8;border-left:4px solid #7c3aed;padding:4px 8px}.pd-doc .tx{white-space:pre-wrap;border:1px solid #dfe5f1;border-radius:4px;padding:6px 8px;min-height:20px}
.pd-doc .ft{margin-top:12px;font-size:10px;color:#7a869f;border-top:1px solid #dfe5f1;padding-top:5px}.pd-doc tr{break-inside:avoid}
`;
  const SCREEN=`
#pdDeck{position:fixed;inset:0;z-index:100000;background:#0d1526;color:#eef2fa;display:flex;flex-direction:column;font-family:Inter,'Segoe UI',system-ui,sans-serif;--pd-acc:#ffd43b;--pd-fg:#eef2fa;--pd-line:#222f4a;--pd-panel:#131d33;--pd-mut:#9aa7c0;--pd-tile:rgba(255,255,255,.03);--pd-track:rgba(255,255,255,.07)}
#pdDeck .pd-bar{display:flex;gap:10px;align-items:center;padding:10px 18px;border-bottom:1px solid var(--pd-line);flex-wrap:wrap}
#pdDeck .pd-bar select,#pdDeck .pd-bar button{background:#192540;color:#eef2fa;border:1px solid #2d3c5c;border-radius:8px;padding:7px 12px;font:inherit;font-size:13px;cursor:pointer;width:auto}
#pdDeck .pd-bar button.pd-pri{background:var(--pd-acc);color:#1a1a1a;border-color:var(--pd-acc);font-weight:600}
#pdDeck .pd-stage{flex:1;display:flex;align-items:center;justify-content:center;padding:18px;overflow:hidden}
#pdDeck .pd-slide{width:min(100%,1280px);aspect-ratio:16/9;max-height:100%;background:var(--pd-panel);border:1px solid var(--pd-line);border-radius:14px;padding:34px 44px;overflow:hidden;position:relative;display:flex;flex-direction:column;box-sizing:border-box}
`+CONTENT;
  const PRINTCSS=`
*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
html,body{margin:0;padding:0;background:#fff;font-family:Inter,'Segoe UI',system-ui,Arial,sans-serif;color:#1f2a44}
:root{--pd-acc:#b45309;--pd-fg:#142039;--pd-line:#d5dbe8;--pd-panel:#fff;--pd-mut:#5a6784;--pd-tile:#f6f8fc;--pd-track:#e8ecf4}
.pd-slide{width:297mm;height:209mm;padding:16mm 18mm;position:relative;display:flex;flex-direction:column;overflow:hidden;page-break-after:always;break-after:page}
.pd-slide:last-child{page-break-after:auto;break-after:auto}
.pd-foot{left:18mm;right:18mm;bottom:8mm}
.pd-doc{page-break-after:always;break-after:page}.pd-doc:last-child{page-break-after:auto;break-after:auto}
`+CONTENT;
  function css(){ if(document.getElementById('pdCss')) return; const s=document.createElement('style'); s.id='pdCss'; s.textContent=SCREEN; document.head.appendChild(s); }

  /* ---------- printing helper: a hidden page holds only the report, then the browser's print window opens (choose "Save as PDF") ---------- */
  function printNow(html,title,portrait){
    const page=`<!doctype html><html><head><meta charset="utf-8"><title>${E(title||'Report')}</title><style>${PRINTCSS}@page{size:A4 ${portrait?'portrait':'landscape'};margin:${portrait?'14mm':'0'}}</style></head><body>${html}</body></html>`;
    window.__pdLastPrint=page;
    const f=document.createElement('iframe'); f.setAttribute('aria-hidden','true'); f.style.cssText='position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
    document.body.appendChild(f);
    const w=f.contentWindow, d=f.contentDocument; d.open(); d.write(page); d.close();
    const old=document.title; if(title) document.title=title;
    const clean=()=>{ document.title=old; try{ f.remove(); }catch(e){} };
    try{ w.addEventListener('afterprint',clean); }catch(e){}
    setTimeout(()=>{ try{ w.focus(); w.print(); }catch(e){ clean(); } },350);
    setTimeout(clean,120000);
  }

  /* ---------- presentation mode ---------- */
  let SL=[], IX=0, PER=null;
  const foot=(i,n,P)=>`<div class="pd-foot"><span>Electrical Design · Project Dashboard · ${E(P.short)}</span><span>${i+1} / ${n}</span></div>`;
  const slideHtml=(s,i,n,P)=>`<section class="pd-slide">${s.t==='title'?s.h:`<h2 class="pd-hd">${E(s.t)}</h2>${s.h}`}${foot(i,n,P)}</section>`;
  function show(){
    const st=document.getElementById('pdStage'); if(!st) return;
    IX=Math.max(0,Math.min(SL.length-1,IX)); st.innerHTML=slideHtml(SL[IX],IX,SL.length,PER);
    const c=document.getElementById('pdCount'); if(c) c.textContent=`${IX+1} / ${SL.length}`;
  }
  function build(){ const opts=periodOptions(), sel=document.getElementById('pdPer'); const v=sel?sel.value:opts.def; PER=opts.o.find(x=>x.v===v)||opts.o[0]; SL=slides(PER); IX=Math.min(IX,SL.length-1); show(); }
  window.edptPresent=function(){
    if(!canView()){ try{ toast('You do not have access to the Project Dashboard.'); }catch(e){} return; }
    css(); document.getElementById('pdDeck')?.remove();
    const opts=periodOptions(), d=document.createElement('div'); d.id='pdDeck'; d.setAttribute('role','dialog'); d.setAttribute('aria-label','Presentation');
    d.innerHTML=`<div class="pd-bar"><b>Presentation</b><select id="pdPer" aria-label="Period">${opts.o.map(o=>`<option value="${E(o.v)}" ${o.v===opts.def?'selected':''}>${E(o.label)}</option>`).join('')}</select>
      <button id="pdPrev" aria-label="Previous slide">◀ Back</button><span id="pdCount" class="pd-muted"></span><button id="pdNext" aria-label="Next slide">Next ▶</button>
      <span style="flex:1"></span><button id="pdFull">Full screen</button><button class="pd-pri" id="pdPdf">Download PDF</button><button id="pdClose">Close (Esc)</button></div><div class="pd-stage" id="pdStage"></div>`;
    document.body.appendChild(d); IX=0;
    d.querySelector('#pdPer').onchange=()=>{ IX=0; build(); };
    d.querySelector('#pdPrev').onclick=()=>{ IX--; show(); }; d.querySelector('#pdNext').onclick=()=>{ IX++; show(); };
    d.querySelector('#pdClose').onclick=close;
    d.querySelector('#pdFull').onclick=()=>{ try{ if(document.fullscreenElement) document.exitFullscreen(); else d.requestFullscreen(); }catch(e){} };
    d.querySelector('#pdPdf').onclick=()=>printNow(SL.map((s,i)=>slideHtml(s,i,SL.length,PER)).join(''),`Project Dashboard ${PER.short}`,false);
    document.addEventListener('keydown',keys); build();
  };
  function close(){ document.getElementById('pdDeck')?.remove(); document.removeEventListener('keydown',keys); try{ if(document.fullscreenElement) document.exitFullscreen(); }catch(e){} }
  function keys(e){ if(!document.getElementById('pdDeck')) return; if(/INPUT|TEXTAREA|SELECT/.test((e.target||{}).tagName||'')&&e.key!=='Escape') return;
    if(e.key==='ArrowRight'||e.key==='PageDown'||e.key===' '){ IX++; show(); e.preventDefault(); } else if(e.key==='ArrowLeft'||e.key==='PageUp'){ IX--; show(); e.preventDefault(); } else if(e.key==='Escape'){ close(); } else if(e.key==='Home'){ IX=0; show(); } else if(e.key==='End'){ IX=SL.length; show(); } }

  /* ---------- RCA & CAPA PDF ---------- */
  const fv=v=>E(v==null||v===''?'':v);
  const tx=v=>`<div class="tx">${fv(v)||'&nbsp;'}</div>`;
  function rcaDoc(r){
    const p=projOf(r), reg=REG().rca; const L={};
    const kv=(a,b)=>`<td class="k">${E(a)}</td><td>${fv(b)||'—'}</td>`;
    const why=[1,2,3,4,5].map(i=>`<tr><td>${i}${i===5?' (root cause)':''}</td><td>${fv(r['wm'+i])}</td><td>${fv(r['wx'+i])}</td></tr>`).join('');
    const fb=[['Man','fbMan'],['Machine','fbMachine'],['Method','fbMethod'],['Material','fbMaterial'],['Measurement','fbMeasure'],['Environment','fbEnv']].map(([a,k])=>`<tr><td class="k">${a}</td><td>${fv(r[k])}</td></tr>`).join('');
    const acts=[1,2,3,4].filter(i=>r['ca'+i]||r['owner'+i]||r['due'+i]).map(i=>`<tr><td>${i}</td><td>${fv(r['ca'+i])}</td><td>${fv(r['owner'+i])}</td><td>${r['due'+i]?E(fd(r['due'+i])):''}</td></tr>`).join('')||'<tr><td colspan="4">—</td></tr>';
    return `<div class="pd-doc"><div class="hd"><div><small>Electrical Design Department</small><h1>RCA &amp; CAPA Report</h1></div><div style="text-align:right"><b>${fv(r.no)}</b><br><small>${E(fd(today()))}</small></div></div>
      <table><tr>${kv('RCA / CAPA #',r.no)}${kv('Project',p?`${p.code} — ${p.name||''}`:codeOf(r))}</tr><tr>${kv('Customer',p&&p.customer)}${kv('Date problem occurred',r.dateOccurred?fd(r.dateOccurred):'')}</tr><tr>${kv('Team member(s)',r.team)}${kv('Type of problem',r.type)}</tr><tr>${kv('Lifecycle status',r.lifecycle||'Open')}${kv('Linked site issue',r.siNo)}</tr></table>
      <h4>1. Problem</h4>${tx(r.describe)}<p style="margin:6px 0 2px"><b>Customer protection / immediate containment</b></p>${tx(r.containment)}
      <h4>2. Analysis</h4><p style="margin:4px 0 2px"><b>Gemba — data collected and 6M analysis</b></p>${tx(r.gemba)}<p style="margin:6px 0 2px"><b>6M / 5W1H to localise the cause</b></p>${tx(r.sixm)}<table><thead><tr><th colspan="2">Fishbone</th></tr></thead><tbody>${fb}</tbody></table>
      <h4>3. 5-Why</h4><table><thead><tr><th style="width:12%">Why #</th><th>Why made?</th><th>Why missed?</th></tr></thead><tbody>${why}</tbody></table>
      <h4>4. Root cause and corrective actions</h4><p style="margin:4px 0 2px"><b>Identified root cause</b></p>${tx(r.rootCause)}<table><thead><tr><th style="width:6%">#</th><th>Corrective action</th><th style="width:20%">Owner</th><th style="width:14%">Due date</th></tr></thead><tbody>${acts}</tbody></table>
      <h4>5. Effectiveness and standard work</h4><p style="margin:4px 0 2px"><b>Are actions effective? Root cause eliminated? Built-in quality</b></p>${tx(r.effective)}<table><tr>${kv('Standard exists / updated',r.stdExists)}${kv('Attachment link',r.link)}</tr></table><p style="margin:4px 0 2px"><b>How will this become standard work? Shared across teams?</b></p>${tx(r.stdWork)}${r.obs?`<p style="margin:6px 0 2px"><b>Observations</b></p>${tx(r.obs)}`:''}
      <h4>6. Approval</h4><table><tr>${kv('Approval status',r.approval||'Pending')}${kv('Approved / rejected by',r.approvedBy)}</tr><tr>${kv('Approval date',r.approvalDate)}${kv('Approver comment',r.approverComment)}</tr></table>
      <div class="ft">Generated from the Project Tracker on ${E(fd(today()))}. ${reg?'':''}</div></div>`;
  }
  const rcaList=()=>{ const keep=new Set(projects().map(p=>p.id)); return ((D().qms||{}).rca||[]).filter(r=>{ const p=projOf(r); return !p||keep.has(p.id); }); };
  window.edptRcaPdf=function(id){
    if(!canView()) return; const r=((D().qms||{}).rca||[]).find(x=>x.id===id); if(!r) return;
    printNow(rcaDoc(r),`RCA-CAPA ${r.no||''} ${codeOf(r)}`.trim(),true);
  };
  window.edptRcaPdfAll=function(){
    if(!canView()) return; const L=rcaList(); if(!L.length){ try{ toast('No RCA / CAPA records to print.'); }catch(e){} return; }
    printNow(L.map(rcaDoc).join(''),'RCA-CAPA register',true);
  };

  /* ---------- put the buttons on screen (existing screens are only added to) ---------- */
  function decorate(){
    try{
      const root=document.getElementById('qmRoot'); if(!root||!canView()) return;
      const bar=root.querySelector('.actions');
      if(bar&&!document.getElementById('pdOpen')){ const b=document.createElement('button'); b.id='pdOpen'; b.className='primary'; b.type='button'; b.textContent='▶ Presentation'; b.title='Full-screen slides for a quarter, with PDF download'; b.onclick=()=>window.edptPresent(); bar.insertBefore(b,bar.firstChild); }
      const rows=[...root.querySelectorAll('tr[onclick^="QM.edit(\'rca\'"]')];
      if(rows.length||/RCA/.test((root.querySelector('.qm-tabs .on')||{}).textContent||'')){
        if(bar&&!document.getElementById('pdRcaAll')&&/RCA/.test((root.querySelector('.qm-tabs .on')||{}).textContent||'')){ const b=document.createElement('button'); b.id='pdRcaAll'; b.className='small'; b.type='button'; b.textContent='Download RCA & CAPA PDF (all)'; b.onclick=()=>window.edptRcaPdfAll(); bar.insertBefore(b,bar.querySelector('button.small')||null); }
        const table=rows[0]&&rows[0].closest('table');
        if(table&&!table.dataset.pdRca){ table.dataset.pdRca='1';
          const hr=table.querySelector('thead tr'); if(hr) hr.insertAdjacentHTML('beforeend','<th>PDF</th>');
          rows.forEach(tr=>{ const m=/QM\.edit\('rca','([^']*)'/.exec(tr.getAttribute('onclick')||''); tr.insertAdjacentHTML('beforeend',`<td><button class="small" type="button" title="Download this RCA / CAPA as PDF" onclick="event.stopPropagation();edptRcaPdf('${m?m[1]:''}')">PDF</button></td>`); });
        }
      }
    }catch(e){ console.warn('46 decorate',e); }
  }
  let busy=false;
  const mo=new MutationObserver(()=>{ if(busy) return; busy=true; requestAnimationFrame(()=>{ busy=false; decorate(); }); });
  function start(){ try{ mo.observe(document.body,{childList:true,subtree:true}); }catch(e){} decorate(); }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',start); else start();
})();
