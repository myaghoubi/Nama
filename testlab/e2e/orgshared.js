// چندسازمانی — «پایگاه مشترک»: کاربران و داده‌های سازمان در fb_org_items نگه داشته می‌شوند و دستگاه عضو با گواهی عضویت خود
// (fb_org_pull / fb_org_push) به آن وصل است؛ داده‌های محلی پیشین یک‌بار بالا می‌رود؛ کاربر تازه‌ای که روی یک دستگاه ساخته شود
// روی دستگاه دیگرِ عضو می‌تواند وارد شود؛ دستگاه باطل‌شده دیگر دسترسی ندارد؛ سازمان پیش‌فرض همچنان fb_items دارد
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..');
const ORGS=new Map([['acme',{id:'acme',name:'آکمه',status:'active',db:{kind:'shared'},secret:'k1'}]]),DEV=new Map(),ITEMS=new Map();let clock=0,calls=[];
const hm=(k,m)=>crypto.createHmac('sha256',k).update(m).digest('hex'),sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const pub=o=>({id:o.id,name:o.name,status:o.status,db:o.db});
const devOrg=(d,tok)=>{const x=DEV.get(d);return x&&!x.revoked&&x.h===sha(tok||'')?x.org:null;};
const devAdm=(d,tok)=>{const o=devOrg(d,tok);if(!o)throw 'device not enrolled';if(!DEV.get(d).admin)throw 'not admin device';return o;};
const devRows=o=>[...DEV.values()].filter(x=>x.org===o).map(x=>({id:x.id,name:x.name,created_at:'2026-01-01',last_seen:null,revoked_at:x.revoked?'2026-01-02':null,admin:!!x.admin}));
const ts=()=>new Date(Date.UTC(2026,0,1)+(++clock)*1000).toISOString();
const RPC={
  fb_org_enroll:a=>{const o=ORGS.get(a.o);if(!o||hm(o.secret,a.o+'.'+a.t)!==a.s)return {error:'invalid'};const tok=crypto.randomBytes(16).toString('hex'),id=crypto.randomUUID();const adm=![...DEV.values()].some(x=>x.org===a.o&&!x.revoked);DEV.set(id,{id,org:a.o,h:sha(tok),admin:adm,name:a.name||''});return {device:id,token:tok,admin:adm,org:pub(o)};},
  fb_org_resolve:a=>{const d=DEV.get(a.d);if(!d||d.h!==sha(a.tok))return {error:'invalid'};if(d.revoked)return {error:'revoked'};return {org:pub(ORGS.get(d.org))};},
  fb_org_info_dev:a=>{const o=devOrg(a.d,a.tok);if(!o)throw 'device not enrolled';const O=ORGS.get(o);return {...pub(O),admins:[],devices:devRows(o).filter(x=>!x.revoked_at).length,me:{admin:!!DEV.get(a.d).admin}};},
  fb_org_devices_list_dev:a=>devRows(devAdm(a.d,a.tok)),
  fb_org_device_admin_dev:a=>{const o=devAdm(a.d,a.tok);const x=DEV.get(a.x);if(!x||x.org!==o)throw 'no device';x.admin=!!a.on_;return null;},
  fb_org_device_revoke_dev:a=>{const o=devAdm(a.d,a.tok);const x=DEV.get(a.x);if(x&&x.org===o)x.revoked=true;return null;},
  fb_org_set_brand_dev:a=>{const O=ORGS.get(devAdm(a.d,a.tok));if(a.nm)O.name=a.nm;if(a.lg!=null)O.logo=a.lg||null;return null;},
  fb_org_rotate_dev:a=>{const O=ORGS.get(devAdm(a.d,a.tok));O.secret='k'+Date.now();return null;},
  fb_org_shared_stats_dev:a=>{const o=devAdm(a.d,a.tok);const I=[...ITEMS.values()].filter(x=>x.org===o);return {users:I.filter(x=>x.coll==='users'&&!x.deleted).length,forms:0,records:0,items:I.length,size:1234};},
  fb_org_qr_dev:a=>{const o=devAdm(a.d,a.tok);const t=Math.floor(Date.now()/1000);return {o,t,s:hm(ORGS.get(o).secret,o+'.'+t),ttl:600,name:ORGS.get(o).name};},
  // شبیه‌سازی supabase/org_items.sql (1.08.0): ورود روی سرور، نشست، نقش‌ها در هر خواندن/نوشتن، هش گذرواژه هرگز به کلاینت نمی‌رود
  fb_org_has_data:a=>{const o=devOrg(a.d,a.tok);if(!o)throw 'device not enrolled';return [...ITEMS.values()].some(x=>x.org===o);},
  fb_org_login:a=>{const o=devOrg(a.d,a.tok);if(!o)throw 'device not enrolled';if(!hasUsers(o))return {error:'nousers'};
    const u=[...ITEMS.values()].find(x=>x.org===o&&x.coll==='users'&&!x.deleted&&x.data&&x.data.hash&&String(x.data.username).toLowerCase()===String(a.un).toLowerCase()&&x.data.active!==false&&kdf(a.pw,x.data.salt,x.data.kdf)===x.data.hash);
    if(!u)return {error:'bad'};const s=crypto.randomBytes(16).toString('hex');SESS.set(sha(s),{org:o,device:a.d,uid:u.id});const p=uperms(o,u.data);
    return {s,exp:Date.now()+12*3600e3,user:nocred(u.data),admin:p.includes('users'),perms:p};},
  fb_org_logout:a=>{SESS.delete(sha(a.s||''));return null;},
  fb_org_pull:a=>{const c=ctx(a);const since=a.since||'';
    return [...ITEMS.values()].filter(x=>x.org===c.o&&x.updated_at>=since&&(!a.colls||a.colls.includes(x.coll))).sort((x,y)=>x.updated_at<y.updated_at?-1:1).slice(a.off||0,(a.off||0)+(a.lim||1000)).map(({org,...x})=>x.coll==='users'?{...x,data:nocred(x.data)}:x);},
  fb_org_push:a=>{const c=ctx(a),den=[];let n=0;a.items.forEach(x=>{const del=!!x.deleted;let dt=del?null:x.data;
      if(!(c.adm||may(c.perms,x.coll,del))){den.push(x.coll+'/'+x.id);return;}
      if(x.coll==='users'&&dt&&(!dt.salt||dt.hash==='*')){const old=(ITEMS.get(c.o+'/users/'+x.id)||{}).data;const {hash,salt,kdf:k,...r}=dt;dt=r;if(old&&old.hash)Object.assign(dt,{hash:old.hash,salt:old.salt,...(old.kdf?{kdf:old.kdf}:{})});}
      ITEMS.set(c.o+'/'+x.coll+'/'+x.id,{org:c.o,coll:x.coll,id:x.id,data:dt,deleted:del,updated_at:ts()});n++;});
    PUSHED.push(...den);return {n,denied:den};},
};
const SESS=new Map(),PUSHED=[];
const kdf=(pw,salt,k)=>{if(k==='pbkdf2')return crypto.pbkdf2Sync(pw,Buffer.from(salt,'base64'),150000,32,'sha256').toString('base64');let x=sha(salt+pw);for(let i=0;i<20000;i++)x=sha(x+salt+pw);return x;};
const hasUsers=o=>[...ITEMS.values()].some(x=>x.org===o&&x.coll==='users'&&!x.deleted&&x.data&&x.data.hash);
const nocred=x=>{if(!x||!x.hash)return x;const {hash,salt,kdf:k,...r}=x;return {...r,hash:'*',kdf:'server'};};
const uperms=(o,u)=>[...new Set([...ITEMS.values()].filter(x=>x.org===o&&x.coll==='roles'&&!x.deleted&&x.data&&(u.roles||[]).includes(x.data.name)).flatMap(x=>x.data.perms||[]))];
const may=(p,c,del)=>{const any=a=>a.some(x=>p.includes(x));if(c==='users'||c==='roles')return false;if(c==='records'||c==='cases')return !del||any(['records','forms','process','settings']);
  if(['forms','domains','syscustom','sysmenus'].includes(c))return any(['forms','settings']);if(['filters','cards','reports'].includes(c))return any(['forms','reports','settings']);if(c==='processes')return any(['process','settings']);return p.includes('settings');};
function ctx(a){const o=devOrg(a.d,a.tok);if(!o)throw 'device not enrolled';
  if(!a.s){if(!hasUsers(o)&&DEV.get(a.d).admin)return {o,adm:true,perms:[]};throw 'login required';}
  const se=SESS.get(sha(a.s));if(!se||se.org!==o||se.device!==a.d)throw 'session expired';
  const u=(ITEMS.get(o+'/users/'+se.uid)||{}).data;if(!u||u.active===false)throw 'session expired';const p=uperms(o,u);return {o,uid:se.uid,adm:p.includes('users'),perms:p};}
const n=(c)=>[...ITEMS.values()].filter(x=>x.coll===c&&!x.deleted).length;
const app=http.createServer((q,r)=>{const u=new URL(q.url,'http://x');let body='';q.on('data',d=>body+=d);q.on('end',()=>{
  const J=(c,o)=>{r.writeHead(c,{'content-type':'application/json'});r.end(o===undefined?'':JSON.stringify(o));};
  if(u.pathname.startsWith('/rest/')||u.pathname.startsWith('/auth/'))calls.push(q.method+' '+u.pathname);
  const m=u.pathname.match(/^\/rest\/v1\/rpc\/(\w+)$/);if(m&&RPC[m[1]]){try{return J(200,RPC[m[1]](JSON.parse(body||'{}')));}catch(e){return J(403,{code:'42501',message:String(e)});}}
  if(u.pathname.startsWith('/rest/')||u.pathname.startsWith('/auth/'))return J(404,{});
  let p=decodeURIComponent(u.pathname);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const base=`http://localhost:${app.address().port}`;const b=await chromium.launch();
 const boot=async pg=>{await pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY);await pg.waitForTimeout(400);};
 const dev=async()=>{const ctx=await b.newContext();await ctx.addInitScript(u=>{try{localStorage.setItem('fbo.dir',JSON.stringify({url:u,anon:'k'}));}catch{}},base);await ctx.route(/supabase\.co/,r=>r.abort());
   const pg=await ctx.newPage();pg.errs=[];pg.on('pageerror',e=>pg.errs.push(String(e)));await pg.goto(base+'/');await boot(pg);await pg.evaluate(()=>localStorage.setItem('fb.sample','1'));return pg;};
 let JOIN=null;
 const enroll=async pg=>{const t=Math.floor(Date.now()/1000);await pg.evaluate(async([q,l])=>{await orgEnroll(l?orgParseJoin(l):q,'dev');},[{o:'acme',t,s:hm('k1','acme.'+t)},JOIN]);
   await pg.evaluate(()=>orgSwitch('acme'));await pg.waitForLoadState();await boot(pg);await pg.waitForFunction(()=>rmOn(),null,{timeout:10000}).catch(()=>{});};
 const login=async(pg,u,p)=>{for(let k=0;k<3&&!(await pg.evaluate(()=>!!currentUser()));k++){await pg.evaluate(()=>{route();});await pg.waitForSelector('.login input[type=password]');
   await pg.fill('.login input[type=text]',u);await pg.fill('.login input[type=password]',p);await pg.click('.login .btn.primary');await pg.waitForFunction(()=>!!currentUser(),null,{timeout:8000}).catch(()=>{});}
   return pg.evaluate(()=>currentUser()?currentUser().username:(document.querySelector('.login .err')||{}).textContent);};
 const A=await dev();await enroll(A);
 let st=await A.evaluate(()=>({rm:rmOn(),k:((RM()||{}).desc||{}).k,id:(RM()||{}).id,lbl:methodLabel(RM()||{})}));console.log(JSON.stringify(st));
 ok(st.rm&&st.k==='orgrpc'&&st.id==='org:acme:shared','shared-DB org works like an org database, with this device\'s membership credential');
 // داده‌های محلی پیشین (مثلاً کاربرانی که قبلاً محلی تعریف شده بودند) یک‌بار بالا می‌رود
 await A.evaluate(async()=>{rmLeave();DB.set('roles',[{id:'r1',name:'مدیر کل',perms:PERMS.map(p=>p[0])}]);DB.set('users',[{id:'u1',name:'مدیر',username:'boss',roles:['مدیر کل'],active:true,...(await makeCred('boss1234'))}]);
   Store.forms=[{id:'f1',title:'فرم سازمان',fields:[{id:'a',label:'الف',type:'text'}]}];await orgApplyDb();});
 console.log('server',n('users'),n('roles'),n('forms'));
 ok(n('users')===1&&n('roles')===1&&n('forms')===1&&await A.evaluate(()=>rmOn()),'existing local users/data uploaded once to the shared org DB');
 ok(await login(A,'boss','boss1234')==='boss','sign-in checked against users in the org DB');
 // مدیر خود سازمان (بدون حساب پایگاه اصلی) بارکد عضویت سازمان را می‌سازد
 await A.evaluate(()=>{location.hash='#/org/qr';});await A.waitForSelector('.org-qr-card .org-qr svg',{timeout:10000});
 JOIN=await A.inputValue('.org-qr-card input[readonly]');console.log(JOIN);
 ok(/#\/join\?o=acme&t=\d+&s=[0-9a-f]{64}$/.test(JOIN)&&await A.evaluate(()=>!dirSess()&&!!document.querySelector('.org-qr-card')&&/ورود به پایگاه اصلی/.test(document.body.innerText)),'org admin (org user, no main-DB account) creates the org membership barcode');
 // کاربر تازه روی دستگاه A ← در پایگاه سازمان
 await A.evaluate(async()=>{upsert('users',{id:'u2',name:'زهرا',username:'zahra',roles:['مدیر کل'],active:true,...(await makeCred('zahra123'))});await new Promise(r=>setTimeout(r,6000));});
 console.log('users on server',n('users'),JSON.stringify(await A.evaluate(()=>sbCfg().lastResult)));
 ok(n('users')===2&&[...ITEMS.values()].some(x=>x.coll==='users'&&x.data&&x.data.username==='zahra'&&x.data.hash&&x.data.salt),'new user saved to the org DB (with password hash), not only locally');

 // دستگاه دوم: فقط عضویت ← ورود کاربر تازه
 const B=await dev();await enroll(B);ok(DEV.size===2&&await B.evaluate(()=>ORG_ID==='acme'&&rmOn()),'another device enrolls with the barcode made by the org admin');
 ok(await login(B,'zahra','zahra123')==='zahra','new user signs in on another enrolled device');
 await B.evaluate(async()=>{await sbSync({why:'manual'}).catch(()=>{});});
 ok(await B.evaluate(()=>Store.forms.some(f=>f.id==='f1')),'org data synced to the other device');
 ok(await B.evaluate(()=>DB.get('users',[]).length>=2&&DB.get('users',[]).every(u=>!u.salt&&(u.hash==='*'||!u.hash))),'password hashes never reach other devices (only a "server password" marker)');
 // مدیریت کامل سازمان خودش بدون حساب پایگاه اصلی، فقط از «دستگاه مدیر»
 const txt=async t=>{await A.evaluate(t=>{location.hash='#/home';location.hash='#/org/'+t;},t);await A.waitForTimeout(900);return A.evaluate(()=>document.querySelector('.org-page').innerText);};
 const tList=await txt('list'),tDb=await txt('db'),tInfo=await txt('info');await txt('devices');await A.waitForSelector('.org-page .tabulator-row',{timeout:10000});
 const pA=await A.evaluate(()=>({rows:document.querySelectorAll('.org-page .tabulator-row').length,adm:[...document.querySelectorAll('.org-page .dev-adm')].map(x=>x.checked),
   sel:document.querySelectorAll('.org-page select').length,nw:false}));pA.t=tDb+tInfo;pA.nw=/سازمان جدید/.test(tList)||await A.locator('.org-create,button:has-text("سازمان جدید")').count()>0;
 console.log(JSON.stringify({...pA,t:undefined}));
 ok(pA.rows===2&&pA.adm.join()==='true,false'&&/محل پایگاه داده/.test(pA.t)&&/لوگوی سازمان/.test(pA.t)&&!pA.nw,'org admin device: full management of its own org (devices, name/logo, DB) without a main-DB account; no org creation, no other orgs');
 await txt('info');await A.fill('.org-page input[data-noi18n]','آکمه نو');await A.evaluate(()=>{const b=[...document.querySelectorAll('.org-page .jd-wrap .btn')][0];b.click();});
 await A.waitForFunction(()=>true);await new Promise(r=>setTimeout(r,800));ok(ORGS.get('acme').name==='آکمه نو','rename via device credential');
 // دستگاه دوم مدیر نیست
 await B.evaluate(()=>{location.hash='#/org';});await B.waitForFunction(()=>/دستگاه مدیر.? سازمان نیست|«دستگاه مدیر» سازمان نیست/.test(document.body.innerText),null,{timeout:10000}).catch(()=>{});
 ok(await B.evaluate(()=>/«دستگاه مدیر» سازمان نیست/.test(document.body.innerText)&&!document.querySelector('.org-page .tabulator-row,.org-page .tbl')),'non-admin device cannot manage the org');
 const rej=await B.evaluate(async()=>{const e=orgCur();try{await dirRpc('fb_org_devices_list_dev',{d:e.dev,tok:e.tok});return 'ok';}catch(x){return x.message;}});ok(/not admin/.test(rej),'server rejects management RPCs from a non-admin device');
 // دستگاه A، دستگاه B را مدیر می‌کند
 await txt('devices');await A.waitForSelector('.org-page .dev-adm:not(:checked)');await A.locator('.org-page .dev-adm:not(:checked)').first().click();await new Promise(r=>setTimeout(r,600));
 ok([...DEV.values()].filter(x=>x.admin).length===2,'admin device can make another device an admin device');
 await B.evaluate(()=>{location.hash='#/home';});await B.evaluate(()=>{location.hash='#/org/devices';});
 ok(await B.waitForSelector('.org-page .tabulator-row',{timeout:10000}).then(()=>true,()=>false),'promoted device now manages the org');
 ok(!calls.some(c=>/fb_items|fb_org_items/.test(c)),'no direct table access (device RPCs only)');
 // کاربر عادی (بدون «مدیریت کاربران») روی دستگاه B: سرور نقش را اعمال می‌کند، نه فقط برنامه
 await A.evaluate(async()=>{upsert('roles',{id:'r2',name:'اپراتور',perms:['records','reports']});upsert('users',{id:'u3',name:'رضا',username:'reza',roles:['اپراتور'],active:true,...(await makeCred('reza1234'))});await sbSync({why:'manual'}).catch(()=>{});});
 await B.evaluate(()=>{logout();});ok(await login(B,'reza','reza1234')==='reza','operator signs in (password checked on the server)');
 ok(await B.evaluate(()=>RM().admin===false&&!!RM().session.s),'server session issued; client knows it is not an admin');
 const hack=await B.evaluate(async()=>{const D=RM().desc,s=RM().session.s,R=(fn,a)=>dirRpc(fn,{d:D.dev,tok:D.tok,...a});
   const me=DB.get('users',[]).find(u=>u.username==='reza');
   const p1=await R('fb_org_push',{s,items:[{coll:'users',id:me.id,data:{...me,roles:['مدیر کل']}},{coll:'roles',id:'r2',data:{id:'r2',name:'اپراتور',perms:['users']}},{coll:'forms',id:'f1',deleted:true}]});
   let nos='';try{await R('fb_org_pull',{s:'',since:''});}catch(e){nos=e.message;}
   let fake='';try{await R('fb_org_push',{s:'00'.repeat(16),items:[{coll:'records',id:'x',data:{}}]});}catch(e){fake=e.message;}
   const all=await R('fb_org_pull',{s,since:''});
   return {den:p1.denied,n:p1.n,nos,fake,hashes:all.filter(x=>x.coll==='users').map(x=>x.data.hash)};});
 console.log(JSON.stringify(hack));
 ok(hack.n===0&&hack.den.length===3,'operator cannot make himself admin, change roles or delete forms (server denies)');
 ok([...ITEMS.values()].find(x=>x.coll==='users'&&x.data&&x.data.username==='reza').data.roles.join()==='اپراتور','his roles stay unchanged on the server');
 ok(/login required/.test(hack.nos)&&/session expired/.test(hack.fake),'device credential alone (no / forged user session) cannot read or write org data');
 ok(hack.hashes.length>=3&&hack.hashes.every(h=>h==='*'),'pull never returns password hashes');
 ok(await B.evaluate(async()=>{const D=RM().desc,s=RM().session.s;const r=await dirRpc('fb_org_push',{d:D.dev,tok:D.tok,s,items:[{coll:'records',id:'f1/rx',data:{rec:{id:'rx',data:{a:'x'}}}}]});return r.n===1;}),'operator still writes records');
 // مدیر نام کاربر را عوض می‌کند (بدون گذرواژهٔ تازه) ← هش سرور حفظ می‌شود و کاربر همچنان وارد می‌شود
 await A.evaluate(async()=>{const u=DB.get('users',[]).find(x=>x.username==='reza');upsert('users',{...u,name:'رضا ر.'});await sbSync({why:'manual'}).catch(()=>{});});
 const rz=[...ITEMS.values()].find(x=>x.coll==='users'&&x.data&&x.data.username==='reza').data;
 ok(rz.name==='رضا ر.'&&rz.salt&&rz.hash!=='*','admin edit without new password keeps the server-side password hash');
 await B.evaluate(()=>{logout();});ok(await login(B,'reza','reza1234')==='reza','user still signs in after the admin edit');
 // غیرفعال کردن کاربر ⇒ نشست فوراً بی‌اعتبار
 await A.evaluate(async()=>{const u=DB.get('users',[]).find(x=>x.username==='reza');upsert('users',{...u,active:false});});
 for(let k=0;k<8&&[...ITEMS.values()].find(x=>x.coll==='users'&&x.data&&x.data.username==='reza').data.active!==false;k++){await A.evaluate(()=>sbSync({why:'manual'}).catch(()=>{}));await new Promise(r=>setTimeout(r,1000));}
 ok(await B.evaluate(async()=>{try{await orgRpcPull(RM().desc,'',0,1);return false;}catch(e){return !!e.fbSess;}}),'deactivated user\'s session stops working at once');
 // دستگاه باطل‌شده
 [...DEV.values()].forEach(d=>d.revoked=true);
 const e=await B.evaluate(async()=>{try{await orgRpcPull(RM().desc,'',0,1);return 'ok';}catch(x){return x.message;}});console.log(e);
 ok(/معتبر نیست/.test(e),'revoked device loses access to the org data');
 // سازمان پیش‌فرض همان رفتار قبلی
 await B.evaluate(()=>orgSwitch(''));await B.waitForLoadState();await boot(B);
 ok(await B.evaluate(()=>!rmOn()&&!orgShared()&&sbFileKey('x')==='x'),'default org unchanged');
 console.log(A.errs,B.errs);ok(!A.errs.length&&!B.errs.length,'no page errors');await b.close();app.close();})();
