// چندسازمانی — دفتر سازمان‌ها: مدیر کل سازمان می‌سازد، مدیر سازمان بارکد زمانی (HMAC) می‌سازد، دستگاه دیگر با لینک عضو می‌شود و
// به فضای سازمان می‌رود، بارکد نادرست/منقضی رد می‌شود، صفحهٔ ورود سازمان را نشان می‌دهد و باطل‌کردن دستگاه ورود را می‌بندد
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..');
const ORGS=new Map(),ADM=new Map(),DEV=new Map(),MEMB=new Map();let NOW=()=>Math.floor(Date.now()/1000);
const b64=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt=(email,meta)=>b64({alg:'HS256'})+'.'+b64({email,app_metadata:meta||{}})+'.x';
const claims=q=>{try{return JSON.parse(Buffer.from((q.headers.authorization||'').split(' ')[1].split('.')[1],'base64url'))}catch{return null}};
const hm=(k,m)=>crypto.createHmac('sha256',k).update(m).digest('hex'),sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const pub=o=>({id:o.id,name:o.name,status:o.status,db:o.db,logo:o.logo||null});
const RPC={
  fb_my_orgs:(a,c)=>[...ORGS.values()].filter(o=>c&&(c.app_metadata.fb_super||(ADM.get(o.id)||[]).includes(c.email))).map(o=>({...pub(o),admins:ADM.get(o.id)||[],devices:[...DEV.values()].filter(d=>d.org===o.id&&!d.revoked_at).length})),
  fb_org_stats_all:(a,c)=>{if(!c||!c.app_metadata.fb_super)throw 'not super admin';return [...ORGS.values()].map(o=>({id:o.id,name:o.name,status:o.status,kind:(o.db||{}).kind||'shared',devices:[...DEV.values()].filter(d=>d.org===o.id&&!d.revoked_at).length,shared_users:3,shared_records:12,shared_size:20480}));},
  fb_org_upsert:(a,c)=>{if(!c||!c.app_metadata.fb_super)throw 'not super admin';const o=ORGS.get(a.o)||{id:a.o,db:{kind:'shared'},secret:crypto.randomBytes(32).toString('hex')};if(a.lg)o.logo=a.lg;Object.assign(o,{name:a.nm,status:a.st||'active'});ORGS.set(a.o,o);return pub(o);},
  fb_org_admin_set:(a,c)=>{if(!c||!c.app_metadata.fb_super)throw 'not super admin';const l=ADM.get(a.o)||[];ADM.set(a.o,a.on_?[...new Set([...l,a.em.toLowerCase()])]:l.filter(x=>x!==a.em));return null;},
  fb_org_qr:(a,c)=>{const o=ORGS.get(a.o);if(!c||!(c.app_metadata.fb_super||(ADM.get(a.o)||[]).includes(c.email)))throw 'not org admin';const t=NOW();return {o:a.o,t,s:hm(o.secret,a.o+'.'+t),ttl:600,name:o.name};},
  fb_org_enroll:a=>{const o=ORGS.get(a.o);if(!o||hm(o.secret,a.o+'.'+a.t)!==String(a.s).toLowerCase())return {error:'invalid'};if(NOW()-a.t>600)return {error:'expired'};
    const tok=crypto.randomBytes(32).toString('hex'),id=crypto.randomUUID();DEV.set(id,{id,org:a.o,name:a.dev_name,h:sha(tok),created_at:new Date().toISOString()});return {device:id,token:tok,org:pub(o)};},
  fb_org_resolve:a=>{const d=DEV.get(a.d);if(!d||d.h!==sha(a.tok||''))return {error:'invalid'};if(d.revoked_at)return {error:'revoked'};d.last_seen=new Date().toISOString();return {org:{...pub(ORGS.get(d.org)),lskin:ORGS.get(d.org).lskin||null,pal:ORGS.get(d.org).pal||null}};},
  fb_org_devices_list:a=>[...DEV.values()].filter(d=>d.org===a.o).map(d=>({id:d.id,name:d.name,created_at:d.created_at,last_seen:d.last_seen,revoked_at:d.revoked_at||null})),
  fb_org_device_revoke:a=>{const d=DEV.get(a.d);if(d)d.revoked_at=new Date().toISOString();return null;},
  fb_org_members_list:a=>MEMB.get(a.o)||[],
  fb_org_member_set:a=>{const l=(MEMB.get(a.o)||[]).filter(x=>x.email!==a.em.toLowerCase());l.push({email:a.em.toLowerCase(),roles:a.rl,admin:a.adm});MEMB.set(a.o,l);return null;},
  fb_org_member_del:a=>{MEMB.set(a.o,(MEMB.get(a.o)||[]).filter(x=>x.email!==a.em));return null;},
  fb_org_set_db:a=>{const o=ORGS.get(a.o);o.db=a.newdb;return pub(o);},
  fb_org_set_brand:a=>{const o=ORGS.get(a.o);if(a.nm)o.name=a.nm;if(a.lg==='')o.logo=null;else if(a.lg)o.logo=a.lg;return pub(o);},
  fb_org_rotate:a=>{ORGS.get(a.o).secret=crypto.randomBytes(32).toString('hex');return null;},
};
const calls=[];
const app=http.createServer((q,r)=>{const u=new URL(q.url,'http://x');let body='';q.on('data',d=>body+=d);q.on('end',()=>{
  const J=(c,o)=>{r.writeHead(c,{'content-type':'application/json'});r.end(JSON.stringify(o));};
  if(u.pathname==='/auth/v1/token'){const b=JSON.parse(body||'{}');if(b.password!=='pw')return J(400,{error_description:'Invalid login credentials'});
    return J(200,{access_token:jwt(b.email,b.email==='boss@x.org'?{fb_super:true}:{}),refresh_token:'r',expires_in:3600});}
  const m=u.pathname.match(/^\/rest\/v1\/rpc\/(\w+)$/);
  if(m){calls.push(m[1]);try{return J(200,RPC[m[1]](JSON.parse(body||'{}'),claims(q)));}catch(e){return J(403,{code:'42501',message:String(e)});}}
  if(u.pathname.startsWith('/rest/')||u.pathname.startsWith('/auth/'))return J(404,{});
  let p=decodeURIComponent(u.pathname);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const base=`http://localhost:${app.address().port}`;const b=await chromium.launch();const SH=process.env.SHOTS;
 const boot=async pg=>{await pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY);await pg.waitForTimeout(300);};
 const dev=async()=>{const cx=await b.newContext({viewport:{width:1300,height:900}});await cx.addInitScript(u=>{try{localStorage.setItem('fbo.dir',JSON.stringify({url:u,anon:'k'}));}catch{}},base);await cx.route(/supabase\.co/,r=>r.abort());const pg=await cx.newPage();pg.errs=[];pg.on('pageerror',e=>pg.errs.push(String(e)));
   await pg.addInitScript(u=>{window.__DIRURL=u;},base);await pg.goto(base+'/');await boot(pg);
   await pg.evaluate(u=>{DIR.url=u;DIR.anon='k';DB.set('auth',{on:false});},base);return pg;};
 const A=await dev();
 await A.evaluate(()=>{localStorage.setItem('fb.sample','1');location.hash='#/org/list';});await A.waitForSelector('.org-page input[type=email]');
 await A.fill('.org-page input[type=email]','boss@x.org');await A.fill('.org-page input[type=password]','pw');await A.click('.org-page .btn.primary');
 await A.waitForSelector('button:has-text("سازمان جدید")');await A.click('button:has-text("سازمان جدید")');await A.waitForSelector('.org-new');ok(await A.locator('.org-acct .badge:has-text("مدیر کل سامانه")').count()===1,'super admin signs in to main DB');
 const inp=await A.$$('.org-new input');await inp[0].fill('acme');await inp[1].fill('شرکت آکمه');await inp[2].fill('boss@x.org');
 const PNG=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVQI12P8z8DAwMDAxMDAwMDAAAANBQEBnZUB5gAAAABJRU5ErkJggg==','base64');
 const [fc]=await Promise.all([A.waitForEvent('filechooser'),A.click('text=انتخاب لوگو')]);await fc.setFiles({name:'logo.png',mimeType:'image/png',buffer:PNG});await A.waitForTimeout(500);
 await A.click('dialog[open] .dlg-foot .btn.primary');await A.waitForSelector('.org-list .tabulator-row:has-text("آکمه")',{timeout:10000});
 const tab=async t=>{await A.evaluate(t=>{location.hash='#/x';location.hash='#/org/'+t;},t);await A.waitForTimeout(500);};
 await tab('qr');await A.waitForSelector('.org-qr svg',{timeout:10000});
 ok(/^data:image\/(webp|png);base64,/.test(ORGS.get('acme').logo||''),'logo picked at org creation (resized data URL)');
 const link=await A.inputValue('.jd-wrap input[readonly]');console.log(link);
 ok(/#\/join\?o=acme&t=\d+&s=[0-9a-f]{64}$/.test(link)&&ORGS.has('acme'),'org created and signed join barcode shown');
 await tab('report');await A.waitForSelector('.org-report .org-kpis',{timeout:10000});await A.waitForTimeout(600);
 const rp=await A.evaluate(()=>{const r=document.querySelector('.org-report');return {last:document.querySelector('.org-page').lastElementChild.contains(r)||r===[...document.querySelectorAll('.org-page .card')].pop(),
   charts:r.querySelectorAll('.org-chart').length,canv:r.querySelectorAll('canvas,svg').length,rows:[...r.querySelectorAll('tbody tr')].map(t=>t.innerText.replace(/\s+/g,' '))};});console.log(JSON.stringify(rp));
 ok(rp.last&&rp.charts===4&&rp.canv>=4&&rp.rows.length===1&&/آکمه/.test(rp.rows[0])&&/پایگاه مشترک/.test(rp.rows[0])&&/۲۰|20/.test(rp.rows[0]),'super admin: graphical report of all orgs (DB location, users, data size) in the report tab');
 if(SH){await A.evaluate(()=>{document.body.classList.remove('drawer-open');document.querySelector('.org-report').scrollIntoView();});await A.locator('.org-report').screenshot({path:SH+'/org-report.png'});}
 if(SH)await A.screenshot({path:SH+'/org-admin.png',fullPage:true});

 // دستگاه کاربر
 const B=await dev();
 await B.evaluate(()=>localStorage.setItem('fb.sample','1'));
 await B.goto(link.replace(/^https?:\/\/[^/]+/,base));await B.waitForSelector('text=عضویت این دستگاه');
 if(SH)await B.screenshot({path:SH+'/org-join.png'});
 await B.evaluate(u=>{DIR.url=u;},base);await B.fill('.login input[type=text]','گوشی علی');
 await Promise.all([B.waitForNavigation({timeout:15000}),B.click('text=عضویت این دستگاه')]);await boot(B);await B.evaluate(u=>{DIR.url=u;},base);
 let st=await B.evaluate(()=>({org:ORG_ID,list:orgList().map(o=>[o.id,o.name,!!o.tok]),forms:Store.forms.length,hash:location.hash,sb:sbOn()}));console.log(JSON.stringify(st));
 ok(st.org==='acme'&&st.list[0][0]==='acme'&&st.list[0][2]&&st.forms===0,'device enrolled, switched to org space (no sample data)');
 ok(DEV.size===1&&[...DEV.values()][0].name==='گوشی علی','device registered with its name');
 ok(!st.sb,'sync stays off until a member account signs in');
 // صفحهٔ ورود: نام سازمان و انتخاب سازمان
 await B.evaluate(()=>{DB.set('auth',{on:true});DB.set('users',[{id:'u1',name:'علی',username:'ali',roles:['مدیر کل'],active:true}]);clearSession();route();});
 await B.waitForSelector('.org-bar select');
 st=await B.evaluate(()=>({name:(document.querySelector('.login-brand h1')||{}).textContent,logo:!!document.querySelector('.login-brand img.brand-logo'),sel:document.querySelector('.org-bar select').value,opts:[...document.querySelectorAll('.org-bar option')].map(o=>o.value)}));
 ok(st.name==='شرکت آکمه'&&st.logo&&st.sel==='acme'&&st.opts.join()===',acme','login page shows org name (instead of app name), logo and org picker');
 // پوستهٔ صفحهٔ ورود را مدیر برای کل سازمان تعیین می‌کند (fb_orgs.lskin) و دستگاه پیش از ورود آن را می‌گیرد
 ORGS.get('acme').lskin={k:'girih'};await B.evaluate(()=>orgCheck());await B.waitForSelector('.lsk[data-lskin="girih"]',{timeout:5000}).catch(()=>{});
 ok(await B.evaluate(()=>!!document.querySelector('.lsk[data-lskin="girih"] .login input[type=password]')&&orgCur().lskin.k==='girih'),'org-wide login skin (set by the org admin) is applied on the device login page');
 ORGS.get('acme').lskin={k:'x1',n:'سفارشی',layout:'center',css:'[data-lskin="x1"]{background:rgb(1, 2, 3)}',t:{h:'شعار سازمان'}};await B.evaluate(()=>orgCheck());await B.waitForTimeout(300);
 ok(await B.evaluate(()=>{const r=document.querySelector('.lsk[data-lskin="x1"]');return !!r&&getComputedStyle(r).backgroundColor==='rgb(1, 2, 3)'&&r.querySelector('h2').textContent==='شعار سازمان';}),'org custom login skin (with its CSS) is applied without being installed on the device');
 ORGS.get('acme').lskin=null;await B.evaluate(()=>orgCheck());
 ORGS.get('acme').pal={on:true,light:{pri:'#ea580c'},dark:{pri:'#fb923c'}};await B.evaluate(()=>orgCheck());
 ok(await B.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--pri').trim()==='#ea580c'),'org palette (set by the org admin) is applied on the device');
 ORGS.get('acme').pal=null;await B.evaluate(()=>orgCheck());
 const dr=await B.evaluate(()=>{const u={id:'u1',name:'علی',username:'ali',roles:['مدیر کل'],active:true,hash:'x'};DB.set('users',[u]);setSession('u1');buildDrawer();const r={name:document.getElementById('dr-name').textContent,logo:!!document.querySelector('.dr-head img.brand-logo'),title:document.title,sub:document.querySelector('.dr-title span').textContent,app:appName()};clearSession();route();return r;});
 ok(dr.name==='شرکت آکمه'&&dr.logo&&dr.title==='شرکت آکمه','app shell shows org name and logo instead of app name');
 ok(/^نسخه /.test(dr.sub)&&!dr.sub.includes(dr.app),'menu header shows only org name and version (no system title)');
 if(SH)await B.screenshot({path:SH+'/org-login.png'});
 // بارکد نادرست و منقضی
 const bad=await B.evaluate(async l=>{const p=orgParseJoin(l);const r=[];for(const q of [{...p,s:'0'.repeat(64)},{...p,t:p.t-700}]){try{await orgEnroll(q);r.push('ok');}catch(e){r.push(e.message);}}return r;},link);
 console.log(bad);ok(/بارکد معتبر نیست/.test(bad[0])&&bad[1]!=='ok','forged or expired barcode rejected');
 // مدیر: تغییر محل پایگاه به Supabase اختصاصی (کلید service_role رد می‌شود)
 await tab('db');await A.waitForSelector('text=محل پایگاه دادهٔ سازمان');
 const dc='.card:has-text("محل پایگاه دادهٔ سازمان")';
 await A.selectOption(dc+' select','supabase');await A.fill(dc+' input[type=url]','https://own.supabase.co');await A.fill(dc+' input[type=text] >> nth=0','sb_secret_abc');
 await A.click(dc+' >> text=ذخیرهٔ محل پایگاه');ok(/service_role/.test(await A.textContent(dc+' .err'))&&ORGS.get('acme').db.kind==='shared','service_role / secret key refused');
 await A.fill(dc+' input[type=text] >> nth=0','sb_publishable_ok');A.once('dialog',d=>d.accept());await A.click(dc+' >> text=ذخیرهٔ محل پایگاه');
 await A.waitForFunction(()=>!document.querySelector('.card .org-new input[type=email]')||true);await A.waitForTimeout(600);
 ok(JSON.stringify(ORGS.get('acme').db)===JSON.stringify({kind:'supabase',url:'https://own.supabase.co',anon:'sb_publishable_ok'}),'org admin moves org database to dedicated Supabase');
 if(SH){await A.evaluate(()=>closeDrawer());await A.locator('.org-page').screenshot({path:SH+'/org-admin2.png'});}
 ORGS.get('acme').db={kind:'shared'};
 // مدیر سازمان نام و لوگو را ویرایش می‌کند؛ دستگاه عضو با بررسی بعدی می‌گیرد
 await tab('info');await A.waitForSelector('text=ذخیرهٔ نام');
 await A.fill('.field:has-text("نام سازمان (در محیط") input','آکمهٔ نو');await A.click('text=ذخیرهٔ نام');await A.waitForTimeout(600);
 await A.evaluate(()=>viewOrg());await A.waitForSelector('text=حذف لوگو');await A.click('text=حذف لوگو');await A.waitForTimeout(600);
 ok(ORGS.get('acme').name==='آکمهٔ نو'&&!ORGS.get('acme').logo,'org admin edits org name and removes logo');
 const br=await B.evaluate(async()=>{await orgCheck();return {n:brandName(),l:brandLogo()};});
 ok(br.n==='آکمهٔ نو'&&br.l==='','member device picks up the new name/logo');
 ORGS.get('acme').name='شرکت آکمه';
 // مدیر: فهرست دستگاه‌ها و باطل کردن
 await tab('devices');await A.waitForSelector('.tabulator-row:has-text("گوشی علی")');
 A.on('dialog',d=>d.accept());await A.click('.tabulator-row:has-text("گوشی علی") .dev-revoke');await A.waitForSelector('.org-devhead .dev-purge');
 ok([...DEV.values()][0].revoked_at,'org admin revokes device');
 await B.reload();await boot(B);await B.evaluate(u=>{DIR.url=u;},base);await B.evaluate(()=>orgCheck());await B.evaluate(()=>route());
 await B.waitForSelector('.org-bar .err');
 st=await B.evaluate(async()=>{const e=document.querySelector('.org-bar .err').textContent;document.querySelector('.login input[type=text]').value='ali';document.querySelector('.login input[type=password]').value='x';
   document.querySelector('.login .btn.primary').click();await new Promise(r=>setTimeout(r,300));return {e,login:document.querySelector('.login .card .err').textContent,user:!!currentUser()};});
 console.log(JSON.stringify(st));ok(/باطل/.test(st.e)&&/باطل/.test(st.login)&&!st.user,'revoked device cannot log in');
 // بازگشت به سازمان پیش‌فرض با انتخاب‌گر
 await Promise.all([B.waitForNavigation(),B.selectOption('.org-bar select','')]);await boot(B);
 ok(await B.evaluate(()=>ORG_ID===''),'org picker switches back to default org');
 // حذف سازمان از دستگاه
 B.on('dialog',d=>d.accept());
 await B.evaluate(()=>orgLeave('acme'));await B.waitForTimeout(500);
 ok(await B.evaluate(async()=>!orgList().some(o=>o.id==='acme')&&!(await indexedDB.databases()).some(d=>d.name.endsWith('@acme'))),'leaving org removes it and its local data');
 console.log(A.errs,B.errs);ok(!A.errs.length&&!B.errs.length,'no page errors');await b.close();app.close();})();
