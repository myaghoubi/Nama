const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||require('path').resolve(__dirname,'../..');
const DB=new Map();let failPost=0,posts=0,lastIso='';
const iso=(t=Date.now())=>{let s=new Date(t).toISOString();return s;};
const app=http.createServer((q,r)=>{const u=new URL(q.url,'http://x');
  if(u.pathname==='/rest/v1/fb_items'){
    if(q.method==='GET'){const since=(u.searchParams.get('updated_at')||'gte.1970').slice(4),lim=+u.searchParams.get('limit')||1000,off=+u.searchParams.get('offset')||0;
      const fc=u.searchParams.get('coll'),fi=u.searchParams.get('id');const rows=[...DB.values()].filter(x=>x.updated_at>=since&&(!fc||x.coll===fc.slice(3))&&(!fi||x.id===fi.slice(3))).sort((a,b)=>a.updated_at<b.updated_at?-1:a.updated_at>b.updated_at?1:(a.coll+a.id<b.coll+b.id?-1:1)).slice(off,off+lim);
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

 const A=await dev(true);await A.waitForTimeout(2500);await sync(A);
 await A.evaluate(async()=>{DB.set('users',[{id:'u1',name:'علی',username:'ali',roles:['مدیر کل'],active:true,...(await makeCred('secret1'))}]);});await sync(A);
 const cnt=pg=>pg.evaluate(()=>({forms:Store.forms.length,recs:Object.values(Store.records).reduce((n,a)=>n+(a||[]).length,0),procs:DB.get('processes',[]).length,cases:DB.get('cases',[]).length,users:DB.get('users',[]).length,roles:DB.get('roles',[]).length}));
 const a0=await cnt(A);console.log('A before',a0,'server',DB.size);ok(a0.forms>0&&a0.procs>0,'A has data');
 // old-version device C: synced, then pulls past the marker without handling it (simulate by syncing then setting lastPull in future)
 const C=await dev(false);await sync(C);const c0=await cnt(C);ok(c0.forms===a0.forms,'C synced same data');
 // device D: never synced, has local-only data
 const D=await dev(false);await D.evaluate(()=>{sbSet({lastPull:'',base:{}});});
 // --- server wipe: keep users/roles, delete rest, insert marker ---
 for(const k of [...DB.keys()]){const c=k.split('/')[0];if(!['users','roles','gauth'].includes(c))DB.delete(k);}
 const AT=new Date().toISOString();DB.set('reset/main',{coll:'reset',id:'main',data:{at:AT,colls:['forms','records','processes','cases','reports','domains','syscustom']},deleted:false,updated_at:AT});
 await C.evaluate(()=>sbSet({lastPull:new Date(Date.now()+3600e3).toISOString()})); // C already "passed" the marker
 let r=await sync(A);console.log('A sync',JSON.stringify(r));const a1=await cnt(A);console.log('A after',a1);
 ok(a1.forms===0&&a1.recs===0&&a1.procs===0&&a1.cases===0,'A local data emptied');ok(a1.users===1&&a1.roles===a0.roles,'A users & roles kept');
 ok(r.pushed===0,'A did not re-upload anything ('+r.pushed+')');ok(!(await A.evaluate(()=>sbDiff(sbLocal(),sbCfg().base,sbActive()).length)),'A nothing pending');
 r=await sync(A);ok(r.pulled===0&&r.pushed===0,'A second sync idle (marker handled once)');
 r=await sync(C);const c1=await cnt(C);ok(c1.forms===0&&c1.procs===0,'device that already pulled past marker still emptied');
 const dBefore=await cnt(D);r=await sync(D);const d1=await cnt(D);console.log('D',dBefore,d1,JSON.stringify(r));
 ok(d1.forms===dBefore.forms,'never-synced device keeps its local data');
 // new data after reset flows normally
 await A.evaluate(()=>{const f=Store.forms;f.push({id:'nf1',title:'فرم تازه',fields:[]});Store.forms=f;});await sync(A);await sync(C);
 ok(await C.evaluate(()=>Store.forms.some(f=>f.id==='nf1')),'post-reset data syncs normally');
 const vA=await A.evaluate(async()=>{for(let i=0;i<50&&sbBusy;i++)await sbBusy.catch(()=>{});return (await sbVerify()).bad;});ok(vA===0,'verify clean on A');
 console.log('errs',A.errs,C.errs,D.errs);await b.close();app.close();})();
