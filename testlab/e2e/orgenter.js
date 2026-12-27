// 1.125.0: فهرست سازمان‌ها — سامانهٔ مادر، دکمهٔ پورتال و ورود مدیر کل به هر سازمان بدون گذرواژهٔ دوباره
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
  const se=SESS.get(sha(a.s));if(!se||se.org!==o||se.device!==a.d)throw 'session expired';if(se.sup)return {o,adm:true,perms:[]};
  const u=(ITEMS.get(o+'/users/'+se.uid)||{}).data;if(!u||u.active===false)throw 'session expired';const p=uperms(o,u);return {o,uid:se.uid,adm:p.includes('users'),perms:p};}
const n=(c)=>[...ITEMS.values()].filter(x=>x.coll===c&&!x.deleted).length;
let LOGINS=0,SUP=true;const need=h=>{if(!/^Bearer .+\..+\./.test(h.authorization||''))throw 'not org admin';};
ORGS.get('acme').portal=[{id:'p1',title:'خانهٔ آکمه',home:true,blocks:[{id:'t',t:'text',text:'سلام از پورتال'}],layout:[{t:'f',id:'t'}]}];ORGS.set('beta',{id:'beta',name:'بتا',status:'active',db:{kind:'shared'},secret:'k2',portal:[]});ORGS.set('off',{id:'off',name:'خاموش',status:'suspended',db:{kind:'shared'},secret:'k3'});
ITEMS.set('acme/forms/f1',{org:'acme',coll:'forms',id:'f1',data:{id:'f1',title:'فرم آکمه',fields:[]},deleted:false,updated_at:ts()});ITEMS.set('acme/users/u1',{org:'acme',coll:'users',id:'u1',data:{id:'u1',name:'م',username:'m',hash:'h',salt:'s',active:true,roles:[]},deleted:false,updated_at:ts()});
Object.assign(RPC,{fb_my_orgs:(a,h)=>{need(h);return [...ORGS.values()].map(o=>({...pub(o),admins:[],devices:devRows(o.id).length}));},fb_org_stats_all:(a,h)=>{need(h);return [];},
  fb_org_qr:(a,h)=>{need(h);const t=Math.floor(Date.now()/1000);return {o:a.o,t,s:hm(ORGS.get(a.o).secret,a.o+'.'+t)};},fb_portal_get:a=>{const o=ORGS.get(a.o);return o&&o.status==='active'?o.portal||[]:null;},
  fb_org_login_super:(a,h)=>{need(h);const o=devOrg(a.d,a.tok);if(!o)throw 'device not enrolled';const s=crypto.randomBytes(16).toString('hex');SESS.set(sha(s),{org:o,device:a.d,sup:true});return {s,exp:Date.now()+12*3600e3};}});
const app=http.createServer((q,r)=>{const u=new URL(q.url,'http://x');let body='';q.on('data',d=>body+=d);q.on('end',()=>{
  const J=(c,o)=>{r.writeHead(c,{'content-type':'application/json'});r.end(o===undefined?'':JSON.stringify(o));};
  if(u.pathname.startsWith('/rest/')||u.pathname.startsWith('/auth/'))calls.push(q.method+' '+u.pathname);
  const m=u.pathname.match(/^\/rest\/v1\/rpc\/(\w+)$/);if(m&&RPC[m[1]]){try{return J(200,RPC[m[1]](JSON.parse(body||'{}'),q.headers));}catch(e){return J(403,{code:'42501',message:String(e)});}}
  if(u.pathname.startsWith('/auth/v1/token')){const b64=o=>Buffer.from(JSON.stringify(o)).toString('base64url');LOGINS++;return J(200,{access_token:b64({alg:'x'})+'.'+b64({email:'boss@x.org',exp:Math.floor(Date.now()/1000)+3600,app_metadata:SUP?{fb_super:true}:{}})+'.x',refresh_token:'r',expires_in:3600});}
  if(u.pathname.startsWith('/rest/')||u.pathname.startsWith('/auth/'))return J(404,{});
  let p=decodeURIComponent(u.pathname);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const base=`http://localhost:${app.address().port}`;const b=await chromium.launch();
 const boot=async pg=>{await pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY);await pg.waitForTimeout(400);};
 const dev=async()=>{const ctx=await b.newContext();await ctx.addInitScript(u=>{try{localStorage.setItem('fbo.dir',JSON.stringify({url:u,anon:'k'}));}catch{}},base);await ctx.route(/supabase\.co/,r=>r.abort());
   const pg=await ctx.newPage();pg.errs=[];pg.on('pageerror',e=>pg.errs.push(String(e)));pg.on('dialog',d=>{pg.dlg=(pg.dlg||0)+1;d.accept();});await pg.goto(base+'/');await boot(pg);await pg.evaluate(()=>localStorage.setItem('fb.sample','1'));return pg;};
 const list=async pg=>{await pg.evaluate(()=>{location.hash='#/x';location.hash='#/org/list';});await pg.waitForSelector('.org-list');await pg.waitForTimeout(900);};
 const row=(pg,id)=>pg.locator('.tabulator-row',{has:pg.locator('code',{hasText:id})});
 const A=await dev();await A.setViewportSize({width:1400,height:900});await A.evaluate(()=>{DB.set('auth',{on:false});location.hash='#/org';});await A.waitForSelector('.org-login input[type=email]');
 await A.fill('.org-login input[type=email]','boss@x.org');await A.fill('.org-login input[type=password]','x');await A.click('.org-login .btn.primary');await A.waitForSelector('.org-tabs');await list(A);
 ok(await A.locator('.org-list>.org-main:first-child').count()===1&&/سامانهٔ مادر/.test(await A.textContent('.org-main'))&&await A.locator('.org-main .org-del,.org-main .org-tgl,.org-main .org-open').count()===0,'سامانهٔ مادر بالای فهرست، بدون حذف و غیرفعال کردن');
 ok(await row(A,'acme').locator('.org-pg').count()===1&&await row(A,'beta').locator('.org-pg').count()===0,'دکمهٔ پورتال فقط برای سازمان دارای پورتال');
 ok(await row(A,'acme').locator('.org-enter').count()===1&&await row(A,'off').locator('.org-enter,.org-pg').count()===0,'ورود برای سازمان فعال؛ نه غیرفعال');if(process.env.SHOT){await A.evaluate(()=>closeDrawer());await A.screenshot({path:process.env.SHOT+'/orglist.png'});}
 const [P]=await Promise.all([A.context().waitForEvent('page'),row(A,'acme').locator('.org-pg').click()]);await P.waitForFunction(()=>/سلام از پورتال/.test(document.body.innerText),null,{timeout:8000}).catch(async()=>console.log(P.url(),(await P.evaluate(()=>document.body.innerText)).slice(0,300)));ok(await P.evaluate(()=>/سلام از پورتال/.test(document.body.innerText)),'پورتال در زبانهٔ تازه باز شد');await P.close();
 // ورود بدون گذرواژه
 const L0=LOGINS;await Promise.all([A.waitForNavigation({waitUntil:'load'}),row(A,'acme').locator('.org-enter').click()]);await boot(A);await A.waitForFunction(()=>!!currentUser(),null,{timeout:10000}).catch(()=>{});await A.waitForTimeout(800);
 const st=await A.evaluate(()=>({o:ORG_ID,u:(currentUser()||{}).sysSuper,l:!!document.querySelector('.login'),f:Store.forms.map(x=>x.id),k:sessionStorage.getItem('fbo.superin'),rt:DB.get('dirauth',{}).refresh_token,can:can('users')}));
 ok(st.o==='acme'&&st.u&&!st.l&&st.can&&LOGINS===L0,'ورود به سازمان بدون گذرواژه '+JSON.stringify(st));ok(st.f.includes('f1'),'داده‌های سازمان همگام شد');ok(st.k===null&&st.rt==='','توکن یک‌بارمصرف؛ refresh token جابه‌جا نمی‌شود');ok(A.dlg===1&&DEV.size===1,'عضویت دستگاه با تأیید، یک بار');
 // از سازمان به سازمان دیگر و برگشت به مادر
 await list(A);ok(await A.locator('.org-main .org-enter').count()===1&&await row(A,'acme').locator('.org-enter').count()===0,'درون سازمان: دکمهٔ رفتن به سامانهٔ مادر');
 await Promise.all([A.waitForNavigation({waitUntil:'load'}),A.click('.org-main .org-enter')]);await boot(A);await A.waitForTimeout(500);ok(await A.evaluate(()=>ORG_ID===''),'برگشت به سامانهٔ مادر');
 await A.evaluate(()=>{DB.set('auth',{on:true});clearSession();});await list(A).catch(()=>{});
 await A.evaluate(()=>{sessionStorage.setItem('fbo.superin',JSON.stringify({o:'',t:'a.'+btoa(JSON.stringify({email:'z@z.z',app_metadata:{}}))+'.x',at:Date.now()}));});await A.reload();await boot(A);ok(await A.evaluate(()=>!currentUser()),'توکن غیر مدیر کل پذیرفته نمی‌شود');
 await A.evaluate(()=>{sessionStorage.setItem('fbo.superin',JSON.stringify({o:'',t:'a.'+btoa(JSON.stringify({email:'z@z.z',app_metadata:{fb_super:true}}))+'.x',at:Date.now()-300000}));});await A.reload();await boot(A);ok(await A.evaluate(()=>!currentUser()),'توکن کهنه پذیرفته نمی‌شود');
 // مدیر سازمان معمولی
 SUP=false;const B=await dev();await B.setViewportSize({width:1400,height:900});await B.evaluate(()=>{DB.set('auth',{on:false});location.hash='#/org';});await B.waitForSelector('.org-login input[type=email]');await B.fill('.org-login input[type=email]','a@x.org');await B.fill('.org-login input[type=password]','x');await B.click('.org-login .btn.primary');await B.waitForSelector('.org-tabs');await list(B);
 ok(await B.locator('.org-main,.org-enter,.org-pg').count()===0,'فقط برای مدیر کل سامانه');
 ok(!A.errs.length&&!B.errs.length,'بدون خطای صفحه '+[...A.errs,...B.errs].slice(0,2));await b.close();app.close();})().catch(e=>{console.error('FAIL',e);process.exit(1);});
