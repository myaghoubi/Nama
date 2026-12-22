const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||require('path').resolve(__dirname,'../..');
const DB=new Map();let failPost=0,posts=0,lastIso='';
const iso=(t=Date.now())=>{let s=new Date(t).toISOString();return s;};
const app=http.createServer((q,r)=>{const u=new URL(q.url,'http://x');
  if(u.pathname==='/rest/v1/fb_items'){
    if(q.method==='GET'){const since=(u.searchParams.get('updated_at')||'gte.1970').slice(4),lim=+u.searchParams.get('limit')||1000,off=+u.searchParams.get('offset')||0;
      const rows=[...DB.values()].filter(x=>x.updated_at>=since).sort((a,b)=>a.updated_at<b.updated_at?-1:a.updated_at>b.updated_at?1:(a.coll+a.id<b.coll+b.id?-1:1)).slice(off,off+lim);
      r.writeHead(200,{'content-type':'application/json'});return r.end(JSON.stringify(rows));}
    let body='';q.on('data',d=>body+=d);q.on('end',()=>{posts++;if(failPost&&posts===failPost){r.writeHead(500,{'content-type':'application/json'});return r.end('{"message":"injected failure"}');}
      const now=iso();JSON.parse(body).forEach(x=>{DB.set(x.coll+'/'+x.id,{...x,updated_at:now})});r.writeHead(201);r.end();});return;}
  let p=decodeURIComponent(u.pathname);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.css':'text/css','.html':'text/html','.sql':'text/plain'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const port=app.address().port,base=`http://localhost:${port}`;const b=await chromium.launch();
 const dev=async(sample)=>{const pg=await (await b.newContext()).newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.errs=errs;
   await pg.goto(base+'/');await pg.waitForFunction(()=>KV_READY);await pg.evaluate(([u,s])=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});if(s)installSample();
     sbSet({url:u,anon:'x',session:{access_token:'t',refresh_token:'r',expires_at:Date.now()+864e5,email:'a@b.c'},on:true});},[base,sample]);await pg.reload();await pg.waitForFunction(()=>KV_READY);await pg.waitForTimeout(500);
   await pg.evaluate(()=>{const o=sbSync;window.__noauto=false;sbSync=(x={})=>window.__noauto&&(x.why==='interval'||x.why==='change')?Promise.resolve({}):o(x);});return pg;};
 const sync=(pg,o)=>pg.evaluate(async o=>{for(let i=0;i<50&&sbBusy;i++)await sbBusy.catch(()=>{});clearTimeout(sbTimer);sbAgain=false;return sbSync(o).then(x=>x,e=>({err:e.message}));},o||{why:'manual'});
 const verify=pg=>pg.evaluate(async()=>{for(let i=0;i<50&&sbBusy;i++)await sbBusy.catch(()=>{});const r=await sbVerify();return {bad:r.bad,q:r.queued,C:Object.fromEntries(Object.entries(r.C).map(([c,g])=>[c,[g.local,g.server,g.onlyLocal.length,g.onlyServer.length,g.diff.length,g.onlyLocal.slice(0,3),g.diff.slice(0,3)]]))};});
 const A=await dev(true);await A.waitForTimeout(2500);
 let r=await sync(A);console.log('A first',JSON.stringify(r),'server rows',DB.size);
 ok(DB.size>40,'A pushed sample to server');
 const B=await dev(false);r=await sync(B);console.log('B first',JSON.stringify(r));
 let vA=await verify(A),vB=await verify(B);ok(vA.bad===0&&vB.bad===0,`verify both clean (A ${vA.bad}, B ${vB.bad})`);
 // reports trigger auto-sync
 await A.evaluate(()=>{const rs=DB.get('reports',[]);rs.push({id:'rep_test',name:'گزارش آزمون',sys:''});DB.set('reports',rs);});
 await A.waitForTimeout(5500);ok(DB.has('reports/rep_test'),'report change auto-synced (SB_KEY_RE)');
 await A.evaluate(()=>window.__noauto=true);await B.evaluate(()=>window.__noauto=true);
 // race: row inserted with timestamp 30s before B's last pull
 await sync(B);const lp=await B.evaluate(()=>sbCfg().lastPull);
 DB.set('domains/dom_race',{coll:'domains',id:'dom_race',data:{id:'dom_race',name:'دیر رسیده',items:[]},deleted:false,updated_at:iso(Date.parse(lp)-30000)});
 await sync(B);ok(await B.evaluate(()=>DB.get('domains',[]).some(d=>d.id==='dom_race')),'late-committed row (30s before watermark) received via overlap');
 // conflict
 const fid=await A.evaluate(()=>Store.forms[0].id);
 await B.evaluate(id=>{sbApplying=true;const f=Store.forms;f.find(x=>x.id===id).title='از B';Store.forms=f;sbApplying=false;},fid);
 await A.evaluate(id=>{const f=Store.forms;f.find(x=>x.id===id).title='از A';Store.forms=f;},fid);console.log('dbgA',JSON.stringify(await A.evaluate(id=>({t:Store.forms.find(x=>x.id===id).title,busy:!!sbBusy,q:sbDiff(sbLocal(),sbCfg().base,sbActive()).map(u=>u.coll+'/'+u.id)}),fid)));const ra=await sync(A);console.log('dbgA2',JSON.stringify(ra),JSON.stringify(DB.get('forms/'+fid).data.title));
 console.log('dbg',JSON.stringify(await B.evaluate(async id=>{const k='forms/'+id;const rows=await sbRest(`fb_items?select=coll,id,data,deleted,updated_at&updated_at=gte.${encodeURIComponent(sbSince(sbCfg().lastPull))}&order=updated_at.asc,coll.asc,id.asc&limit=1000&offset=0`);const r=rows.find(x=>x.coll+'/'+x.id===k);return {lp:sbCfg().lastPull,since:sbSince(sbCfg().lastPull),n:rows.length,found:!!r,rt:r&&r.data.title,rh:r&&sbHash(r.data),lh:sbHash(sbLocal().get(k)),lt:sbLocal().get(k).title,bh:sbCfg().base[k]};},fid)));
 r=await sync(B);ok(r.kept===1,'conflict detected and counted ('+r.kept+')');
 ok(DB.get('forms/'+fid).data.title==='از B','conflict: last writer (B) on server');
 r=await sync(A);console.log('A after',JSON.stringify(r),JSON.stringify(await A.evaluate(()=>{const h=sbHist()[0];return {rows:h.rows,st:h.st.forms,lp:sbCfg().lastPull}})),'srv',JSON.stringify(DB.get('forms/'+fid).updated_at));ok(await A.evaluate(id=>Store.forms.find(x=>x.id===id).title,fid)==='از B','A received B version');
 // echo: A re-sync should not create conflicts
 r=await sync(A);ok(r.kept===0&&r.pulled===0&&r.pushed===0,'idle resync is clean '+JSON.stringify(r));
 // silent server drift beyond overlap -> verify finds, repair fixes
 const k='forms/'+fid,row=DB.get(k);DB.set(k,{...row,data:{...row.data,title:'تغییر بی‌صدا'},updated_at:iso(Date.now()-3600e3)});
 vA=await verify(A);ok(vA.bad===1&&vA.q===0,'verify detects drift '+JSON.stringify(vA.C.forms));
 await A.evaluate(()=>sbSync({full:true,why:'repair'}));vA=await verify(A);ok(vA.bad===0,'repair fixed drift');
 ok(await A.evaluate(id=>Store.forms.find(x=>x.id===id).title,fid)==='تغییر بی‌صدا','repair took server version');
 // both deleted -> not conflict
 const did='domains/dom_race';await A.evaluate(()=>sbSync());
 await A.evaluate(()=>DB.set('domains',DB.get('domains',[]).filter(d=>d.id!=='dom_race')));await sync(A);
 await B.evaluate(()=>{sbApplying=true;DB.set('domains',DB.get('domains',[]).filter(d=>d.id!=='dom_race'));sbApplying=false;});r=await sync(B);ok(r.kept===0,'both-deleted is not a conflict');
 // failure mid-push: 120 records on A, second batch fails
 await A.evaluate(()=>{sbApplying=true;const R=Store.records,f=Store.forms[1].id;R[f]=R[f]||[];for(let i=0;i<120;i++)R[f].push({id:'r'+i,_by:'x',v:i});Store.records=R;sbApplying=false;});
 posts=0;failPost=2;r=await sync(A);failPost=0;ok(!!r.err,'injected failure surfaced: '+r.err);
 const h=await A.evaluate(()=>sbHist()[0]);ok(h&&h.ok===false&&h.res.pushed===50,'history records failure with first batch saved ('+(h&&h.res.pushed)+')');
 r=await sync(A);ok(r.pushed===70&&!r.err,'retry pushes only the remaining 70 ('+r.pushed+')');
 await A.evaluate(()=>window.__noauto=false);
 // sbAgain: change during sync triggers another run
 await A.evaluate(()=>{window.__n=0;const o=sbRest;window.sbRest=sbRest;});
 const n0=await A.evaluate(()=>sbHist().length);
 await A.evaluate(()=>{const p=sbSync({why:'manual'});const rs=DB.get('reports',[]);rs.push({id:'rep_mid',name:'وسط'});DB.set('reports',rs);return p;});
 await A.waitForTimeout(2500);ok(DB.has('reports/rep_mid'),'change made during a running sync is pushed by follow-up run');
 vA=await verify(A);vB=await verify(B);await sync(B);vB=await verify(B);ok(vB.bad===1&&vB.q===0,'B also detects the silent drift');await B.evaluate(()=>sbSync({full:true,why:'repair'}));vB=await verify(B);ok(vA.bad===0&&vB.bad===0,`final verify clean A=${vA.bad} B=${vB.bad}`);
 // UI
 await A.evaluate(()=>location.hash='#/sync');await A.waitForTimeout(800);
 const ui=await A.evaluate(()=>[...document.querySelectorAll('#app h2')].map(x=>x.textContent));console.log('sync page cards',ui);
 ok(ui.includes('دسته‌های همگام‌شونده')&&ui.includes('تاریخچهٔ همگام‌سازی')&&ui.includes('بررسی درستی همگام‌سازی'),'sync page has the new cards');
 await A.evaluate(()=>[...document.querySelectorAll('button')].find(b=>b.textContent==='بررسی سازگاری با سرور').click());await A.waitForTimeout(1500);
 const cards=await A.$$('#app .card');for(const [i,t] of [[1,'colls'],[2,'verify'],[3,'hist']]){await cards[i].scrollIntoViewIfNeeded();await cards[i].screenshot({path:`${process.env.SHOTS||require('os').tmpdir()}/sync_${t}.png`});}
 await A.evaluate(()=>location.hash='#/settings');await A.waitForTimeout(500);ok(!(await A.evaluate(()=>document.body.textContent.includes('دستهٔ داده‌های همگام‌شونده'))),'removed from settings');
 const logs=await A.evaluate(async()=>{await new Promise(r=>setTimeout(r,600));const a=await LOGDB.all?.()||[];return a.filter(e=>e.cat==='sync').slice(-6).map(e=>e.msg);}).catch(e=>String(e));console.log('logs',logs);
 console.log('errs',A.errs,B.errs);await b.close();app.close();})();
