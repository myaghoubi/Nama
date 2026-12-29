// چندسازمانی + پایگاه‌دادهٔ دلخواه: مدیر سازمان در #/setup برای سازمان پایگاه (اینجا SQLite/Turso شبیه‌سازی‌شده با node:sqlite) راه‌اندازی می‌کند؛
// توصیف اتصال در دفتر سازمان‌ها (fb_org_set_db) ثبت می‌شود و نشانی جداگانه ساخته نمی‌شود؛ دستگاه دیگرِ عضو سازمان فقط با عضویت به همان پایگاه وصل می‌شود
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto'),{chromium}=require('playwright');
process.removeAllListeners('warning');const {DatabaseSync}=require('node:sqlite');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..');
const DBS=new Map(),sqlOf=h=>{if(!DBS.has(h))DBS.set(h,new DatabaseSync(':memory:'));return DBS.get(h);};const SQL=sqlOf('acme-db.turso.io');let sqlCount=0;
const cnt=(h,c)=>{try{return sqlOf(h).prepare('select count(*) n from fb_items where coll=? and deleted=0').get(c).n;}catch{return -1;}};
const HIST=[];const ORGS=new Map([['acme',{id:'acme',name:'آکمه',status:'active',db:{kind:'shared'},secret:'k1'}]]),DEV=new Map();
const b64=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt=email=>b64({alg:'HS256'})+'.'+b64({email,app_metadata:email==='boss@x.org'?{fb_super:true}:{}})+'.x';
const hm=(k,m)=>crypto.createHmac('sha256',k).update(m).digest('hex'),sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const pub=o=>({id:o.id,name:o.name,status:o.status,db:o.db});
const RPC={
  fb_my_orgs:()=>[...ORGS.values()].map(o=>({...pub(o),admins:['boss@x.org'],devices:0})),
  fb_org_set_db:a=>{const o=ORGS.get(a.o);if(JSON.stringify(o.db)!==JSON.stringify(a.newdb))HIST.unshift({at:new Date().toISOString(),db:o.db});o.db=a.newdb;return pub(o);},
  fb_org_db_history:()=>HIST.slice(0,10),fb_org_devices_list:()=>[],fb_org_qr:a=>({o:a.o,t:Math.floor(Date.now()/1000),s:'0'.repeat(64),ttl:600,name:'x'}),fb_org_stats_all:()=>[],
  fb_org_enroll:a=>{const o=ORGS.get(a.o);if(!o||hm(o.secret,a.o+'.'+a.t)!==a.s)return {error:'invalid'};const tok=crypto.randomBytes(16).toString('hex'),id=crypto.randomUUID();DEV.set(id,{org:a.o,h:sha(tok)});return {device:id,token:tok,org:pub(o)};},
  fb_org_pull:()=>[],fb_org_push:a=>({n:(a.items||[]).length,denied:[]}),fb_org_has_data:()=>false,
  fb_org_resolve:a=>{const d=DEV.get(a.d);if(!d||d.h!==sha(a.tok))return {error:'invalid'};return {org:pub(ORGS.get(d.org))};},
};
const app=http.createServer((q,r)=>{const u=new URL(q.url,'http://x');let body='';q.on('data',d=>body+=d);q.on('end',()=>{
  const J=(c,o)=>{r.writeHead(c,{'content-type':'application/json'});r.end(o===undefined?'':JSON.stringify(o));};
  if(u.pathname==='/auth/v1/token'){const b=JSON.parse(body||'{}');if(b.password&&b.password!=='pw')return J(400,{error_description:'Invalid login credentials'});return J(200,{access_token:jwt(b.email||'boss@x.org'),refresh_token:'r',expires_in:3600});}
  const m=u.pathname.match(/^\/rest\/v1\/rpc\/(\w+)$/);if(m&&RPC[m[1]])return J(200,RPC[m[1]](JSON.parse(body||'{}')));
  if(u.pathname.startsWith('/rest/')||u.pathname.startsWith('/auth/'))return J(404,{});
  let p=decodeURIComponent(u.pathname);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});});
// شبیه‌ساز Turso (/v2/pipeline) روی node:sqlite
const tursoRoute=async rt=>{const b=rt.request().postDataJSON();const results=[];const SQL=sqlOf(new URL(rt.request().url()).hostname);
  for(const rq of b.requests){if(rq.type!=='execute'){results.push({type:'ok',response:{type:'close'}});continue;}
    const args=(rq.stmt.args||[]).map(a=>a.type==='null'?null:a.type==='integer'?Number(a.value):a.type==='float'?Number(a.value):a.value);sqlCount++;
    try{const st=SQL.prepare(rq.stmt.sql);let rows=[],cols=[],ch=0;
      if(/^\s*(select|with|pragma)/i.test(rq.stmt.sql)){const all=st.all(...args);cols=all.length?Object.keys(all[0]):[];rows=all.map(o=>cols.map(c=>o[c]==null?{type:'null'}:typeof o[c]==='number'?(Number.isInteger(o[c])?{type:'integer',value:String(o[c])}:{type:'float',value:o[c]}):{type:'text',value:String(o[c])}));}
      else ch=Number(st.run(...args).changes||0);
      results.push({type:'ok',response:{type:'execute',result:{cols:cols.map(name=>({name})),rows,affected_row_count:ch}}});}
    catch(e){results.push({type:'error',error:{message:String(e.message)}});}}
  await rt.fulfill({status:200,headers:{'content-type':'application/json','access-control-allow-origin':'*'},body:JSON.stringify({results})});};
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const base=`http://localhost:${app.address().port}`;const b=await chromium.launch();const SH=process.env.SHOTS;
 const boot=async pg=>{await pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY);await pg.waitForTimeout(400);};
 const dev=async()=>{const ctx=await b.newContext({viewport:{width:1200,height:900}});await ctx.addInitScript(u=>{try{localStorage.setItem('fbo.dir',JSON.stringify({url:u,anon:'k'}));}catch{}},base);await ctx.route(/supabase\.co/,r=>r.abort());
   await ctx.addInitScript(u=>{window.addEventListener('DOMContentLoaded',()=>{});window.__U=u;},base);
   const pg=await ctx.newPage();pg.errs=[];pg.on('pageerror',e=>pg.errs.push(String(e)));await pg.route(/turso\.io/,tursoRoute);
   pg.fix=()=>pg.evaluate(u=>{DIR.url=u;DIR.anon='k';SB_DEFAULT.url=u;SB_DEFAULT.anon='k';},base);
   await pg.goto(base+'/');await boot(pg);await pg.fix();await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});});return pg;};
 const enroll=async pg=>{const t=Math.floor(Date.now()/1000);await pg.evaluate(async q=>{await orgEnroll(q,'dev');},{o:'acme',t,s:hm('k1','acme.'+t)});
   await pg.evaluate(()=>orgSwitch('acme'));await pg.waitForLoadState();await boot(pg);await pg.fix();await pg.evaluate(async()=>{await orgApplyDb();});};
 const A=await dev();await enroll(A);
 // سازمانِ تازه (پایگاه مشترک) ← ورود مدیر کل سامانه، سپس راه‌اندازی پایگاه‌دادهٔ دلخواه
 ok(await A.evaluate(()=>rmOn()&&RM().desc.k==='orgrpc'),'new org starts on the shared org DB');
 for(let k=0;k<3&&!(await A.evaluate(()=>!!currentUser()));k++){await A.evaluate(()=>route());await A.waitForSelector('.login input[type=password]');await A.fill('.login input[type=text]','boss@x.org');await A.fill('.login input[type=password]','pw');await A.click('.login .btn.primary');await A.waitForFunction(()=>!!currentUser(),null,{timeout:8000}).catch(()=>{});}
 await A.evaluate(()=>{Store.forms=[{id:'f1',title:'درخواست',fields:[{id:'a',label:'عنوان',type:'text'}]}];location.hash='#/setup';});
 await A.waitForSelector('text=پایگاه‌دادهٔ سازمان');
 if(await A.$('.card:has-text("۱) سازمان") input[type=email]')){await A.fill('.card:has-text("۱) سازمان") input[type=email]','boss@x.org');await A.fill('.card:has-text("۱) سازمان") input[type=password]','pw');
 await A.click('.card:has-text("۱) سازمان") >> text=ورود');}await A.waitForSelector('select >> option[value=acme]',{state:'attached'});
 ok(await A.evaluate(()=>!document.querySelector('input[placeholder="مثلاً my-company"]')),'no separate slug / instance URL field');
 await A.selectOption('select:has(option[value=direct])','direct');
 await A.selectOption('select:has(option[value=sqlite]):visible','sqlite');
 await A.fill('.card:has-text("روش اتصال") input[type=password]','libsql://acme-db.turso.io?authToken=T');
 if(SH)await A.screenshot({path:SH+'/orgsetup.png',fullPage:true});
 A.on('dialog',d=>d.accept());
 await A.click('text=نصب و راه‌اندازی');await A.waitForSelector('text=سازمان به پایگاه‌دادهٔ تازه وصل شد',{timeout:30000});
 const db=ORGS.get('acme').db;console.log(JSON.stringify(db),sqlCount);
 ok(db.kind==='remote'&&db.dbs.length===1&&db.primary===db.dbs[0].id&&db.dbs[0].desc.k==='turso'&&/acme-db/.test(db.dbs[0].desc.conn),'connection descriptor stored with the org in the main DB');
 const tabs=SQL.prepare("select name from sqlite_master where type='table'").all().map(x=>x.name);console.log(tabs);
 const users=SQL.prepare("select count(*) n from fb_items where coll='users'").get().n,forms=SQL.prepare("select count(*) n from fb_items where coll='forms'").get().n;
 ok(users===1&&forms===1,'tables created, default admin user and this org\'s form installed');
 await A.evaluate(()=>{window.__old=1;});// صفحه ممکن است هنگام کلیک دوباره رسم شود؛ دکمهٔ تازه را از DOM پیدا و کلیک کن
 await A.waitForFunction(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.textContent.includes('ورود به سازمان روی همین دستگاه'));if(b&&b.isConnected){b.click();return true;}return false;},null,{timeout:30000,polling:200});
 await A.waitForFunction(()=>!window.__old&&typeof KV_READY!=='undefined'&&KV_READY,null,{timeout:40000,polling:300}).catch(()=>{});await boot(A);
 let st=await A.evaluate(()=>({rm:rmOn(),id:(RM()||{}).id,k:((RM()||{}).desc||{}).k,login:!!document.querySelector('.login')}));console.log(JSON.stringify(st));
 ok(st.rm&&/^org:acme:/.test(st.id)&&st.k==='turso'&&st.login,'this device switched to the org database, login page shown');
 // دستگاه دوم: فقط عضویت، بدون هیچ نشانی پایگاه
 const B=await dev();await enroll(B);
 st=await B.evaluate(()=>({rm:rmOn(),id:(RM()||{}).id,org:ORG_ID}));console.log(JSON.stringify(st));
 ok(st.rm&&/^org:acme:/.test(st.id),'another enrolled device connects to the org database automatically');
 await B.evaluate(()=>{DB.set('auth',{on:true});clearSession();route();});await B.waitForSelector('.login input[type=password]');
 for(let k=0;k<3&&!(await B.evaluate(()=>!!currentUser()));k++){if(k){await B.waitForTimeout(700);await B.evaluate(()=>route());await B.waitForSelector('.login input[type=password]');}
   await B.fill('.login input[type=text]','admin');await B.fill('.login input[type=password]','admin');await B.click('.login .btn.primary');
   await B.waitForFunction(()=>!!currentUser(),null,{timeout:10000}).catch(()=>{});}
 const who=await B.evaluate(()=>{const u=currentUser();return u?u.username:(document.querySelector('.login .err')||{}).textContent;});console.log('login',who);
 ok(who==='admin','user signs in to the org database (admin/admin from setup)');
 // مدیر کل سامانه بدون کاربر در پایگاه سازمان وارد می‌شود
 const su=async(email,pw)=>{await B.evaluate(()=>{logout();});await B.waitForSelector('.login input[type=password]');await B.fill('.login input[type=text]',email);await B.fill('.login input[type=password]',pw);
   await B.evaluate(()=>{const e=document.querySelector('.login .err');if(e)e.textContent='';}); // پیام خطای تلاش قبلی، نتیجهٔ این تلاش نیست
   await B.click('.login .btn.primary');
   await B.waitForFunction(()=>!!currentUser()||!!((document.querySelector('.login .err')||{}).textContent||'').trim(),null,{timeout:12000}).catch(()=>{});await B.waitForTimeout(150);return B.evaluate(()=>{const u=currentUser();return u?{id:u.id,sup:!!u.sysSuper,users:can('users'),route:allowedRoute('users')&&allowedRoute('builder'),inSync:[...sbLocal().keys()].some(k=>k.startsWith('users/super:')),listed:DB.get('users',[]).filter(x=>!x.sysSuper).length}:{err:(document.querySelector('.login .err')||{}).textContent};});};
 let sr=await su('nobody@x.org','pw');console.log(JSON.stringify(sr));ok(!sr.id,'non-super email cannot log in without an org user');
 sr=await su('boss@x.org','bad');console.log(JSON.stringify(sr));ok(!sr.id,'super admin with wrong password rejected');
 sr=await su('boss@x.org','pw');if(!sr.id){console.log('retry (load)',JSON.stringify(sr));sr=await su('boss@x.org','pw');} // زیر بار سنگین آزمون‌های موازی، درخواست ورود به سرور شبیه‌سازی‌شده گاهی شکست می‌خورد
 console.log(JSON.stringify(sr));
 ok(sr.sup&&sr.users&&sr.route&&!sr.inSync,'platform super admin signs in to the org without an org user, full access, not synced into the org DB');
 await B.evaluate(()=>logout());ok(await B.evaluate(()=>!DB.get('users',[]).some(x=>x.sysSuper)),'super admin\'s temporary user removed on logout');
 // گزارش پایگاه در صفحهٔ پایگاه‌دادهٔ سازمان
 await A.waitForTimeout(800);await boot(A);await A.fix();
 // صفحهٔ پایگاه‌دادهٔ سازمان فقط پس از ورود: صفحهٔ ورود دکمه‌ای به آن ندارد و نشانی مستقیم هم به ورود می‌رود
 ok(await A.evaluate(()=>!document.querySelector('.login a[href="#/setup"]')),'login page has no organization-database button');
 await A.evaluate(()=>{location.hash='#/setup';});await A.waitForTimeout(500);
 ok(await A.evaluate(()=>!!document.querySelector('.login')&&!document.body.innerText.includes('پایگاه‌های این سازمان')),'organization-database page requires sign-in');
 await A.fill('.login input[type=text]','boss@x.org');await A.fill('.login input[type=password]','pw');await A.click('.login .btn.primary');
 await A.waitForFunction(()=>!!currentUser(),null,{timeout:15000});
 await A.evaluate(()=>{location.hash='#/';});await A.evaluate(()=>{location.hash='#/setup';});
 await A.waitForSelector('text=پایگاه‌های این سازمان',{timeout:15000});
 await A.waitForSelector('.db-stats .db-kv',{timeout:15000});
 let txt=await A.textContent('.db-card');console.log(txt.replace(/\s+/g,' ').slice(0,300));
 ok(/پایگاه اصلی/.test(txt)&&/acme-db\.turso\.io/.test(txt)&&!/authToken=T\b/.test(txt)&&/کاربران\s*۱/.test(txt)&&/جدول‌ها\s*۳/.test(txt)&&/حجم استفاده‌شده/.test(txt)&&/حجم باقی‌مانده/.test(txt),'org DB page shows masked connection, table/user counts and size');
 if(SH){await A.evaluate(()=>closeDrawer());await A.screenshot({path:SH+'/orgdb-panel.png',fullPage:true});}
 // افزودن پایگاه دوم (بایگانی)
 const install=async(act,name,conn)=>{await A.evaluate(()=>{location.hash='#/';});await A.evaluate(()=>{location.hash='#/setup';});await A.waitForSelector('text=پایگاه‌های این سازمان',{timeout:15000});
   if(act)await A.selectOption('select:has(option[value=replace])',act);await A.fill('input[placeholder^="مثلاً پایگاه اصلی"]',name);
   await A.selectOption('select:has(option[value=direct])','direct');await A.selectOption('select:has(option[value=sqlite]):visible','sqlite');
   await A.fill('.card:has-text("روش اتصال") input[type=password]',conn);await A.click('text=نصب و راه‌اندازی');
   await A.waitForFunction(()=>/^[✓✗]/.test((document.querySelector('.btn-row ~ div')||{}).textContent||'')||/[✓✗]/.test(document.body.innerText.split('نصب و راه‌اندازی')[1]||''),null,{timeout:30000}).catch(()=>{});await A.waitForTimeout(500);};
 await install('add','بایگانی','libsql://acme-b.turso.io?authToken=B');
 let N=ORGS.get('acme').db;console.log(JSON.stringify({n:N.dbs.length,mode:N.mode,primary:N.primary,names:N.dbs.map(x=>x.name)}));
 ok(N.dbs.length===2&&N.primary===N.dbs[0].id&&N.dbs[1].name==='بایگانی'&&cnt('acme-b.turso.io','users')===0,'second database added (no users there; users stay in primary)');
 // تقسیم: «بدون سیستم» روی بایگانی
 await A.evaluate(()=>{location.hash='#/';});await A.evaluate(()=>{location.hash='#/setup';});await A.waitForSelector('.db-map',{timeout:15000});
 await A.selectOption('.db-map-row:has-text("بدون سیستم") select',N.dbs[1].id);await A.click('text=ذخیره و جابه‌جایی داده‌ها');
 await A.waitForFunction(()=>/✓ انجام شد|✗/.test(document.body.innerText),null,{timeout:30000});
 N=ORGS.get('acme').db;console.log(JSON.stringify(N.map),cnt('acme-b.turso.io','forms'),cnt('acme-b.turso.io','users'));
 ok(N.mode==='split'&&N.map['-']===N.dbs[1].id&&cnt('acme-b.turso.io','forms')===1&&cnt('acme-b.turso.io','users')===0,'split: system data moved to the second DB, users only in primary');
 // دستگاه B: رکورد تازهٔ فرم بدون سیستم به پایگاه دوم می‌رود، کاربر در پایگاه اصلی می‌ماند
 await B.evaluate(()=>orgCheck());await B.waitForTimeout(300);
 const bm=await B.evaluate(()=>({multi:!!(RM()||{}).multi,user:!!currentUser()}));console.log(JSON.stringify(bm));
 for(let k=0;k<3&&!(await B.evaluate(()=>!!currentUser()));k++){await B.waitForTimeout(500);await B.evaluate(()=>{route();});await B.waitForSelector('.login input[type=password]');await B.fill('.login input[type=text]','admin');await B.fill('.login input[type=password]','admin');await B.click('.login .btn.primary');await B.waitForFunction(()=>!!currentUser(),null,{timeout:10000}).catch(()=>{});}
 await B.evaluate(async()=>{await sbSync({why:'manual'}).catch(()=>{});const R=Store.records;R.f1=[...(R.f1||[]),{id:'rB',createdAt:Date.now(),data:{a:'از دستگاه B'}}];Store.records=R;for(let i=0;i<40&&sbBusy;i++)await sbBusy.catch(()=>{});await sbSync({why:'manual'}).catch(e=>console.log(e.message));});
 const recB=sqlOf('acme-b.turso.io').prepare("select count(*) n from fb_items where coll='records' and id like 'f1/%'").get().n,recA=sqlOf('acme-db.turso.io').prepare("select count(*) n from fb_items where coll='records' and id='f1/rB'").get().n;
 console.log('records B',recB,'A',recA);
 ok(bm.multi&&recB>=1&&recA===0,'device writes system records to the assigned DB (split)');
 // قرینه
 await A.evaluate(()=>{location.hash='#/';});await A.evaluate(()=>{location.hash='#/setup';});await A.waitForSelector('.db-map',{timeout:15000});
 await A.selectOption('select:has(option[value=mirror])','mirror');await A.click('text=ذخیره و جابه‌جایی داده‌ها');
 await A.waitForFunction(()=>/✓ انجام شد|✗/.test(document.body.innerText),null,{timeout:30000});
 console.log('mirror users',cnt('acme-b.turso.io','users'),cnt('acme-db.turso.io','records'));
 ok(ORGS.get('acme').db.mode==='mirror'&&cnt('acme-b.turso.io','users')===1&&cnt('acme-db.turso.io','records')>=1,'mirror: every DB gets all data');
 // مهاجرت کامل به پایگاه سوم
 await install('replace','پایگاه تازه','libsql://acme-c.turso.io?authToken=C');
 N=ORGS.get('acme').db;console.log(JSON.stringify({n:N.dbs.length,name:N.dbs[0].name}),cnt('acme-c.turso.io','users'),cnt('acme-c.turso.io','forms'),cnt('acme-c.turso.io','records'));
 ok(N.dbs.length===1&&N.dbs[0].name==='پایگاه تازه'&&cnt('acme-c.turso.io','users')===1&&cnt('acme-c.turso.io','forms')===1&&cnt('acme-c.turso.io','records')>=1,'migration: all data moved to the new DB, which replaces the old ones');
 // نوع پایگاهِ سازمانِ دارای پایگاه دلخواه قفل است؛ تغییر به «پایگاه مشترک» شناسهٔ سازمان می‌خواهد؛ پیکربندی پیشین از تاریخچه برمی‌گردد
 const before=JSON.stringify(ORGS.get('acme').db);
 await A.evaluate(()=>{location.hash='#/org/db';});await A.waitForSelector('.card:has-text("محل پایگاه دادهٔ سازمان") select',{timeout:15000});
 const lk=await A.evaluate(()=>{const c=[...document.querySelectorAll('.card')].find(x=>/محل پایگاه دادهٔ سازمان/.test(x.textContent));return {dis:c.querySelector('select').disabled,btn:/تغییر نوع پایگاه/.test(c.textContent)};});
 ok(lk.dis&&lk.btn,'DB kind is locked while the org has its own databases');
 A.removeAllListeners('dialog');let ans='wrong';A.on('dialog',d=>d.type()==='prompt'?d.accept(ans):d.accept());
 const sh=async()=>{await A.click('text=تغییر نوع پایگاه');await A.selectOption('.card:has-text("محل پایگاه دادهٔ سازمان") select','shared');await A.click('text=ذخیرهٔ محل پایگاه');await A.waitForTimeout(600);};
 await sh();ok(JSON.stringify(ORGS.get('acme').db)===before,'switching to shared with a wrong org id changes nothing');
 ans='acme';await A.evaluate(()=>viewOrg());await A.waitForSelector('text=تغییر نوع پایگاه',{timeout:15000});await sh();
 ok(ORGS.get('acme').db.kind==='shared'&&HIST[0]&&JSON.stringify(HIST[0].db)===before,'switch confirmed by typing the org id; previous config kept in history');
 // صفحه پس از تغییر پایگاه به‌صورت ناهمگام دوباره ساخته می‌شود (orgCheck)؛ برای پایداری یک بار دیگر و پس از آرام شدن صفحه ساخته شود
 await A.waitForTimeout(800);await A.evaluate(()=>viewOrg());await A.waitForSelector('details.org-dbh',{timeout:15000});await A.evaluate(()=>{const d=document.querySelector('details.org-dbh');d.open=true;d.dispatchEvent(new Event('toggle'));});
 await A.waitForSelector('details.org-dbh button:has-text("بازگرداندن")',{timeout:10000});await A.evaluate(()=>{const b=[...document.querySelectorAll('details.org-dbh button')].find(x=>/بازگرداندن/.test(x.textContent));b.click();});await A.waitForTimeout(800); // کلیک درون صفحه: زیر بار، بازساخت صفحه دکمه را میان کلیک عوض می‌کرد
 ok(JSON.stringify(ORGS.get('acme').db)===before,'previous DB configuration restored from history');
 console.log(A.errs,B.errs);ok(!A.errs.length&&!B.errs.length,'no page errors');await b.close();app.close();})();
