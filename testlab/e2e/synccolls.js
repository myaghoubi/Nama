// 1.122.0: همگام‌سازی پوستهٔ برنامه، مدل‌های دستیار هوشمند و کلید «دسترسی نقش‌ها و کاربران»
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
 const row=k=>DB.get(k)&&!DB.get(k).deleted?DB.get(k).data:null;
 const A=await dev(false),B=await dev(false);await sync(A);await sync(B);
 // ---- پوسته
 await A.evaluate(()=>{DB.set('skins',[{k:'cabc1',id:'cabc1',n:'سبز',d:'',css:'[data-skin="cabc1"]{--pri:#0a0}',base:'classic',pv:['start','#0a0','#fff',1]}]);skinPick('cabc1');});await sync(A);
 ok(row('skins/cabc1')&&row('skins/__cur').k==='cabc1','پوستهٔ نصب‌شده و انتخاب مدیر روی سرور');await sync(B);
 ok(await B.evaluate(()=>skinNow()==='cabc1'&&document.documentElement.dataset.skin==='cabc1'&&skinCustom().length===1),'دستگاه دیگر همان پوسته را می‌گیرد');
 await B.evaluate(()=>{setSkin('dock');localStorage.setItem('fbx.skinat',String(Date.now()));});await sync(B);ok(await B.evaluate(()=>skinNow())==='dock','انتخاب بعدی خود دستگاه می‌ماند');
 await A.waitForTimeout(20);await A.evaluate(()=>skinPick('paper'));await sync(A);await sync(B);ok(await B.evaluate(()=>skinNow())==='paper','انتخاب تازه‌تر مدیر اعمال می‌شود');
 // ---- مدل‌ها
 await A.evaluate(()=>{const c=aiCfg();c.providers=[{id:'m1',kind:'compat',name:'یک',base:'https://a.ir/v1',model:'x',key:'SECRET1',hk:true},{id:'m2',kind:'openai',name:'دو',model:'y',key:'SECRET2',ks:true,hk:true}];aiSetActive(c,'m2');aiSave(c);});await sync(A);
 ok(row('aimodels/m1')&&!/SECRET1/.test(JSON.stringify([...DB.values()]))&&row('aimodels/m2').key==='SECRET2','مدل‌ها همگام؛ کلید فقط با گزینهٔ خودش');await sync(B);
 let p=await B.evaluate(()=>{const c=aiCfg();return {n:c.providers.length,act:c.active,k1:c.providers.find(x=>x.id==='m1').key||'',k2:c.providers.find(x=>x.id==='m2').key};});ok(p.n===2&&p.act==='m2'&&p.k1===''&&p.k2==='SECRET2','دستگاه دیگر مدل‌ها و مدل فعال را دارد '+JSON.stringify(p));
 ok(/کلید API این مدل روی این دستگاه/.test(await B.evaluate(()=>aiCall(aiCfg().providers.find(x=>x.id==='m1'),{system:'',messages:[]}).then(()=>'',e=>e.message))),'پیام روشن وقتی کلید نیست');
 await B.evaluate(()=>{const c=aiCfg();c.providers.find(x=>x.id==='m1').key='LOCAL';aiSave(c);});let r=await sync(B);ok(r.pushed===0&&!/LOCAL/.test(JSON.stringify([...DB.values()])),'کلید محلی فرستاده نمی‌شود و اختلاف نمی‌سازد '+JSON.stringify([r.pushed,r.err]));
 await A.evaluate(()=>{const c=aiCfg();c.providers.find(x=>x.id==='m1').model='z';aiSave(c);});await sync(A);await sync(B);ok(await B.evaluate(()=>{const m=aiCfg().providers.find(x=>x.id==='m1');return m.model==='z'&&m.key==='LOCAL';}),'تغییر مدل می‌آید و کلید محلی می‌ماند');
 // دستگاه بدون اجازه: مدل شخصی نه فرستاده و نه حذف می‌شود
 await B.evaluate(()=>{window.__c=can;window.__m=sbMayCfg;const c=aiCfg();c.providers.push({id:'mine',kind:'ollama',name:'شخصی',model:'q'});localStorage.setItem('fbx.ai',JSON.stringify(c));sbBulkOk(()=>DB.set('roles',[{id:'ro',name:'کاربر',perms:['records']}])); DB.set('users',[{id:'u9',name:'x',username:'x',roles:['کاربر'],active:true,hash:'h'}]);DB.set('auth',{on:true});setSession('u9',true);});
 ok(await B.evaluate(()=>!sbMayCfg()&&!sbLocal().has('aimodels/mine')&&sbLocal().has('aimodels/m1')),'کاربر عادی: مدل شخصی در همگام‌سازی نمی‌آید، مدل‌های سازمان می‌مانند');
 await B.evaluate(()=>{DB.set('auth',{on:false});DB.set('users',[]);DB.set('roles',DB.get('roles',[]).filter(x=>x.id!=='ro'));const c=aiCfg();c.providers=c.providers.filter(x=>x.id!=='mine');aiSave(c);});
 await A.evaluate(()=>{const c=aiCfg();c.providers=c.providers.filter(x=>x.id!=='m1');aiSave(c);});await sync(A);await sync(B);ok(await B.evaluate(()=>aiCfg().providers.map(x=>x.id).join())==='m2','حذف مدل هم می‌رسد');
 // ---- دسترسی‌ها
 await A.evaluate(()=>{sbBulkOk(()=>DB.set('roles',[{id:'r1',name:'انباردار',perms:['records'],ops:{forms:1},acl:{menu:{}}}])); DB.set('users',[{id:'u1',name:'علی',username:'ali',roles:['انباردار'],active:true,ops:{ai:1}}]);});await sync(A);await sync(B);
 ok(await B.evaluate(()=>DB.get('roles',[]).find(x=>x.name==='انباردار').ops.forms===1),'روشن: دسترسی‌ها می‌رسند');
 await B.evaluate(()=>{location.hash='#/sync';});await B.waitForSelector('[data-coll=access]');ok(await B.evaluate(()=>['skins','aimodels','access'].every(k=>document.querySelector(`[data-coll=${k}] b`).textContent.length>3)),'سه دستهٔ تازه در صفحهٔ همگام‌سازی');
 if(process.env.SHOT)await B.locator('.card:has([data-coll=access])').screenshot({path:process.env.SHOT+'/colls.png'});
 await B.click('[data-coll=access] input');await A.evaluate(()=>{const a=DB.get('roles',[]);Object.assign(a[0],{perms:['records','forms'],ops:{forms:3},desc:'تازه'});DB.set('roles',a);const u=DB.get('users',[]);u[0].name='علی نو';u[0].ops={ai:3};DB.set('users',u);});await sync(A);await sync(B);
 let s=await B.evaluate(()=>{const x=DB.get('roles',[]).find(x=>x.name==='انباردار'),u=DB.get('users',[]).find(x=>x.id==='u1');return [x.ops.forms,x.perms.length,x.desc,u.name,u.ops.ai];});ok(s.join()==='1,1,تازه,علی نو,1','خاموش: نام و مشخصات می‌آید، دسترسی محلی می‌ماند '+s);
 await B.evaluate(()=>{const a=DB.get('roles',[]);a[0].ops={forms:0};a[0].desc='از B';DB.set('roles',a);});await sync(B);ok(row('roles/انباردار').ops.forms===3&&row('roles/انباردار').desc==='از B','خاموش: دسترسی محلی روی سرور نمی‌رود');
 r=await sync(B);ok(r.pushed===0&&r.pulled===0,'بدون رفت‌وبرگشت بیهوده');
 await B.click('[data-coll=access] input');await B.waitForTimeout(300);await sync(B);s=await B.evaluate(()=>[DB.get('roles',[])[0].ops.forms,DB.get('users',[])[0].ops.ai]);ok(s.join()==='3,3','روشن شدن دوباره ⇒ نسخهٔ سرور '+s);
 await sync(A);const v=await verify(A),v2=await verify(B);ok(v.bad===0&&v2.bad===0,'بررسی سازگاری هر دو دستگاه پاک '+v.bad+'/'+v2.bad);
 ok(!A.errs.length&&!B.errs.length,'بدون خطای صفحه '+[...A.errs,...B.errs].slice(0,2));await b.close();app.close();})().catch(e=>{console.error('FAIL',e);process.exit(1);});
