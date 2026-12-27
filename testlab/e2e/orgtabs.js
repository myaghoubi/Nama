// 1.112.0: صفحهٔ سازمان‌ها در زبانه‌ها — گزارش همهٔ پایگاه‌ها، فهرست جدولی و ساختن سازمان، پایگاه، دستگاه‌ها با حذف، بارکد ماندگار و عضویت با آن
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SH=process.env.SHOTS||'/tmp';
const b64=o=>Buffer.from(JSON.stringify(o)).toString('base64url'),now=()=>new Date().toISOString();
const T=(id,name)=>({id,name,desc:{k:'turso',conn:`libsql://${id}.turso.io?authToken=T`}});
let ORGS=[{id:'acme',name:'آکمه',status:'active',db:{kind:'remote',primary:'d1',mode:'split',map:{},dbs:[T('d1','پایگاه مرکزی'),T('d2','بایگانی'),T('d3','خراب')]},admins:['a@x.org'],devices:3},
  {id:'mir',name:'آینه',status:'active',db:{kind:'remote',primary:'m1',mode:'mirror',map:{},dbs:[T('m1','تهران'),T('m2','شیراز')]},admins:[],devices:1},{id:'sh',name:'مشترک',status:'suspended',db:{kind:'shared'},admins:[],devices:0}];
let DEV=[{id:'dv1',name:'گوشی انبار',created_at:now(),last_seen:now(),revoked_at:null,admin:true,activated_at:now(),via:''},{id:'dv2',name:'لپ‌تاپ',created_at:now(),last_seen:null,revoked_at:null,admin:false,activated_at:null,via:'انبار'},{id:'dv3',name:'قدیمی',created_at:now(),last_seen:null,revoked_at:now(),admin:false,activated_at:null}];
let INV=[],OLD=false,SUP=true;const calls=[];
const RPC={fb_my_orgs:()=>ORGS,fb_org_stats_all:()=>ORGS.map(o=>({id:o.id,name:o.name,status:o.status,kind:o.db.kind,devices:o.devices,shared_users:o.id==='sh'?2:0,shared_records:o.id==='sh'?7:0,shared_size:o.id==='sh'?4096:o.id==='mir'?2048:0})),
  fb_org_qr:a=>({o:a.o,t:Math.floor(Date.now()/1000),s:'a'.repeat(64),ttl:600}),fb_org_devices_list:()=>DEV,fb_org_device_admin:a=>{DEV.find(d=>d.id===a.x).admin=a.on_;return null;},fb_org_device_revoke:a=>{DEV.find(d=>d.id===a.d).revoked_at=now();return null;},
  fb_org_device_del:a=>{if(OLD)throw 404;DEV=DEV.filter(d=>d.id!==a.x);return null;},fb_org_upsert:a=>{const o=ORGS.find(x=>x.id===a.o);if(o){o.status=a.st;o.name=a.nm;return o;}ORGS.push({id:a.o,name:a.nm,status:'active',db:{kind:'shared'},admins:[],devices:0});return {};},fb_org_admin_set:()=>null,fb_org_delete:a=>{ORGS=ORGS.filter(o=>o.id!==a.o);return null;},
  fb_org_invites:()=>{if(OLD)throw 404;return INV;},fb_org_invite_del:a=>{INV=INV.filter(v=>v.id!==a.x);return null;},fb_org_shared_stats:()=>({users:5,forms:2,records:9,size:9000}),
  fb_org_invite_new:a=>{const v={id:'11111111-2222-4333-8444-'+String(INV.length+1).padStart(12,'0'),o:a.o,label:a.lbl,admin:a.adm,activate:a.act,expires_at:a.mins==null?null:new Date(Date.now()+a.mins*6e4).toISOString(),max_uses:a.uses,uses:0,created_at:now(),s:'b'.repeat(64)};INV.unshift(v);return v;},
  fb_org_enroll_inv:a=>a.s!=='b'.repeat(64)?{error:'invalid'}:a.dev_name==='پر'?{error:'limit'}:{device:'dv9',token:'t9',admin:true,org:{id:a.o,name:'آکمه',status:'active',db:{kind:'shared'}}}};
const app=http.createServer((q,r)=>{const u=new URL(q.url,'http://x');let body='';q.on('data',d=>body+=d);q.on('end',()=>{const J=(c,o)=>{r.writeHead(c,{'content-type':'application/json'});r.end(JSON.stringify(o));};
  const m=u.pathname.match(/^\/rest\/v1\/rpc\/(\w+)$/);if(m){const a=JSON.parse(body||'{}');calls.push([m[1],a]);try{if(!RPC[m[1]])throw 404;return J(200,RPC[m[1]](a));}catch(e){return J(e===404?404:400,{code:'PGRST202',message:'Could not find the function '+m[1]});}}
  if(u.pathname.startsWith('/auth/v1/token'))return J(200,{access_token:b64({alg:'x'})+'.'+b64({email:'boss@x.org',app_metadata:SUP?{fb_super:true}:{}})+'.x',refresh_token:'r',expires_in:3600});
  if(u.pathname.startsWith('/rest/')||u.pathname.startsWith('/auth/'))return J(404,{});
  let p=decodeURIComponent(u.pathname);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const base=`http://localhost:${app.address().port}`,b=await chromium.launch();
 const open=async vp=>{const cx=await b.newContext({viewport:vp||{width:1360,height:950}});await cx.addInitScript(u=>{try{localStorage.setItem('fbo.dir',JSON.stringify({url:u,anon:'k'}));localStorage.setItem('fb.sample','1');}catch{}},base);await cx.route(/supabase\.co|googleapis/,r=>r.abort());
   const pg=await cx.newPage();pg.setDefaultTimeout(10000);pg.errs=[];pg.on('pageerror',e=>pg.errs.push(String(e)));pg.on('dialog',d=>d.accept());await pg.goto(base+'/');await pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY);await pg.waitForTimeout(300);
   await pg.evaluate(()=>{DB.set('auth',{on:false});dbDriver=d=>({dialect:'sqlite',id:d.conn});dbStats=async d=>{const k=d.id.match(/\/\/(\w+)/)[1];await new Promise(r=>setTimeout(r,k==='d1'?300:50));if(k==='d3')throw new Error('پایگاه پاسخ نداد.');
     return {d1:{users:4,forms:3,records:100,size:3000000,free:null},d2:{users:0,forms:1,records:40,size:1000000,free:5000000},m1:{users:6,forms:2,records:50,size:800000,free:null},m2:{users:6,forms:2,records:50,size:700000,free:null}}[k];};});return pg;};
 const A=await open(),W=t=>A.waitForTimeout(t||500),tab=async t=>{await A.evaluate(t=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());location.hash='#/x';location.hash='#/org'+(t?'/'+t:'');},t);await W(700);};
 await tab('');await A.fill('.org-login input[type=email]','boss@x.org');await A.fill('.org-login input[type=password]','x');await A.click('.org-login .btn.primary');await A.waitForSelector('.org-tabs');
 ok(await A.evaluate(()=>[...document.querySelectorAll('.org-tabs .fl-tab')].map(x=>x.dataset.tab).join())==='report,list,info,db,devices,qr','six tabs in order');
 // ۱) گزارش
 await A.waitForFunction(()=>document.querySelectorAll('.org-report .org-chart').length===5);
 const R=await A.evaluate(()=>({acme:[...document.querySelectorAll('tbody[data-org=acme] tr')].map(t=>t.innerText.replace(/\s+/g,' ')),mir:[...document.querySelectorAll('tbody[data-org=mir] tr')].map(t=>t.innerText.replace(/\s+/g,' ')),sh:document.querySelectorAll('tbody[data-org=sh] tr').length,k:document.querySelector('.org-kpis').innerText.replace(/\s+/g,' '),bad:!!document.querySelector('.org-rbad')}));console.log(JSON.stringify(R));
 ok(R.acme.length===4&&/پایگاه مرکزی/.test(R.acme[0])&&/بایگانی/.test(R.acme[1])&&/پاسخ نداد/.test(R.acme[2])&&/۱۴۰/.test(R.acme[3]),'every database of a multi-database org is listed, with a total; a failing one is shown as failed');
 ok(R.mir.length===4&&/قرینه/.test(R.mir[1])&&/مانده از پیش/.test(R.mir[2])&&/ ۵۰ /.test(R.mir[3])&&!/۱۰۰/.test(R.mir[3]),'mirror: records counted once in the total; leftovers in the shared database are shown');
 ok(R.sh===1&&R.bad&&/۱۹۷/.test(R.k),'grand totals over all databases');
 // نمودارها (1.124.0): میلهٔ انباشته برای هر سازمان، رنگ ثابت هر نوع، دونات انواع پایگاه
 await A.waitForFunction(()=>document.querySelectorAll('.org-stack').length===2&&[...document.querySelectorAll('.org-stack,.org-report .cjs-pie')].every(e=>e._chart));
 const G=await A.evaluate(()=>{const S=[...document.querySelectorAll('.org-stack')].map(e=>e._chart),f=c=>({l:c.data.labels,d:c.data.datasets.map(x=>[x.label,x.backgroundColor,x.data.map(v=>v==null?null:+v)]),st:c.options.scales.x.stacked}),p=document.querySelector('.org-report .cjs-pie')._chart;return {s:f(S[0]),r:f(S[1]),p:[p.data.labels,p.data.datasets[0].data,p.data.datasets[0].backgroundColor]};});console.log(JSON.stringify(G));
 const col=t=>G.s.d.filter(x=>x[0]===t).map(x=>x[1]),ai=G.s.l.indexOf('آکمه');ok(G.s.l.length===3&&G.s.st&&G.s.d.filter(x=>x[2][ai]!=null).length===2&&G.s.d.reduce((a,x)=>a+(x[2][ai]||0),0)===4000000,'one stacked bar per org, one segment per database');
 ok(new Set(col('SQLite')).size===1&&new Set(col('پایگاه مشترک')).size===1&&col('SQLite')[0]!==col('پایگاه مشترک')[0],'one fixed colour per database type');const mi=G.r.l.indexOf('آینه');ok(G.r.d.reduce((a,x)=>a+(x[2][mi]||0),0)===50,'mirror records counted once');
 ok(G.p[0].join()==='پایگاه مشترک,SQLite'&&G.p[1].join()==='1,5'&&G.p[2][1]===col('SQLite')[0]&&!/دلخواه/.test(G.p[0].join()),'donut counts database types with the same colours');
 ok(await A.evaluate(()=>['neon','turso','ords'].map(k=>orgDbType({k})).join()+','+['oracle','mssql','mysql','postgres','sqlite'].map(type=>orgDbType({k:'gateway',type})).join()+','+orgDbType({k:'httpsql',type:'mysql'})+','+orgDbType(null))==='postgres,sqlite,oracle,oracle,mssql,mysql,postgres,sqlite,mysql,other','type of every connection method');
 await A.evaluate(()=>closeDrawer());await A.screenshot({path:SH+'/org-tab-report.png',fullPage:true});
 // ۲) فهرست
 await tab('list');await A.waitForSelector('.org-list .tabulator-row');ok(await A.locator('.org-list .tabulator-row').count()===3&&await A.locator('.fbar button:has-text("سازمان جدید")').count()===1,'org table; create button sits on the bottom bar');await A.screenshot({path:SH+'/org-tab-list.png'});
 await A.click('.fbar button:has-text("سازمان جدید")');const I=A.locator('dialog[open] .org-new input');await I.nth(0).fill('acme');await I.nth(1).fill('x');await A.click('dialog[open] .dlg-foot .btn.primary');ok(/شناسه هست/.test(await A.textContent('dialog[open] .err')),'an existing id is refused');
 await I.nth(0).fill('nova');await I.nth(1).fill('نوا');await A.click('dialog[open] .dlg-foot .btn.primary');await A.waitForSelector('.org-list .tabulator-row:has-text("نوا")');ok(true,'new org appears in the table');
 await A.click('.tabulator-row:has-text("نوا") .org-del');await W();ok(!ORGS.some(o=>o.id==='nova'),'org deleted from the table');
 await A.click('.tabulator-row:has-text("آکمه") .org-open');await W();ok(await A.evaluate(()=>location.hash)==='#/org/info'&&await A.inputValue('.org-pick')==='acme'&&/a@x\.org/.test(await A.textContent('.org-admins')),'«manage» opens the details tab of that org');
 await tab('db');ok(await A.locator('.card:has-text("محل پایگاه دادهٔ سازمان") select').count()===1&&await A.inputValue('.org-pick')==='acme','database tab keeps the chosen org');
 // ۴) دستگاه‌ها
 await tab('devices');await A.waitForSelector('.org-devs .tabulator-row');ok(await A.locator('.org-devs .tabulator-row').count()===2,'device table hides revoked devices');await A.screenshot({path:SH+'/org-tab-devices.png'});
 await A.check('.org-devhead input[type=checkbox]');await W();ok(await A.locator('.org-devs .tabulator-row').count()===3,'revoked devices shown on demand');
 await A.click('.tabulator-row:has-text("لپ‌تاپ") .dev-del');await W();ok(!DEV.some(d=>d.id==='dv2')&&await A.locator('.tabulator-row:has-text("لپ‌تاپ")').count()===0,'device deleted');
 await A.click('.dev-purge');await W();ok(DEV.length===1,'all revoked devices purged at once');
 OLD=true;await tab('devices');await A.click('.dev-del');await W();ok(DEV[0].revoked_at&&/به‌روزرسانی پایگاه اصلی/.test(await A.textContent('#toast')),'older main database: device is revoked and the user is told');
 await tab('qr');ok(/به‌روز نشده/.test(await A.textContent('.org-inv-card'))&&await A.locator('.org-qr-card .org-qr svg').count()===1,'older main database: rotating barcode works, lasting barcodes explain why not');OLD=false;
 // ۵) بارکد ماندگار
 await tab('qr');await A.click('.inv-new');await A.click('.inv-ok');ok(/نامی بنویسید/.test(await A.textContent('dialog[open] .err')),'a name is required');
 await A.fill('.inv-lbl','گوشی‌های انبار');await A.selectOption('.inv-ttl','');await A.check('.inv-act');ok(await A.isChecked('.inv-adm'),'auto-activation implies admin device');await A.click('.inv-ok');await A.waitForSelector('.org-inv-dlg .org-qr svg');
 const c=calls.filter(x=>x[0]==='fb_org_invite_new').pop()[1];ok(c.mins===null&&c.uses===null&&c.adm===true&&c.act===true,'unlimited, auto-admin and auto-active barcode requested');await A.screenshot({path:SH+'/org-tab-inv.png'});
 const link=await A.inputValue('.org-inv-dlg input[readonly]');ok(/#\/join\?o=acme&i=[0-9a-f-]{36}&s=b{64}$/.test(link),'link of the lasting barcode');
 const [dl]=await Promise.all([A.waitForEvent('download'),A.click('.inv-save')]);ok(/xmlns=/.test(fs.readFileSync(await dl.path(),'utf8')),'barcode saved as a standalone SVG');await A.click('dialog[open] .dlg-foot .btn >> nth=0');
 await A.click('.inv-new');await A.fill('.inv-lbl','موقت');await A.selectOption('.inv-ttl','x');await A.fill('.inv-days','10');await A.fill('.inv-max','5');await A.click('.inv-ok');await A.waitForSelector('.org-inv-dlg');const c2=calls.filter(x=>x[0]==='fb_org_invite_new').pop()[1];ok(c2.mins===14400&&c2.uses===5&&!c2.adm&&!c2.act,'custom days and device limit');
 await A.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));ok(await A.locator('.org-invs tbody tr').count()===2&&/بدون محدودیت/.test(await A.textContent('.org-invs')),'barcodes listed');await A.screenshot({path:SH+'/org-tab-qr.png',fullPage:true});
 await A.locator('.inv-del').first().click();await W();ok(INV.length===1,'barcode deleted');
 // عضویت با بارکد ماندگار
 const B=await open();await B.goto(link);await B.reload();await B.waitForSelector('text=عضویت این دستگاه');await B.fill('.login input[type=text]','پر');await B.click('.login .btn.primary');await B.waitForTimeout(500);ok(/ظرفیت/.test(await B.textContent('.login .err')),'full barcode gives a clear message');
 await B.fill('.login input[type=text]','تبلت');await Promise.all([B.waitForNavigation(),B.click('.login .btn.primary')]);await B.waitForTimeout(800);ok(await B.evaluate(()=>ORG_ID==='acme'&&orgCur().dev==='dv9'),'device enrols with the lasting barcode');
 // مدیر سازمان (نه مدیر کل)
 SUP=false;const C=await open({width:390,height:844});await C.evaluate(()=>{location.hash='#/org';});await C.fill('.org-login input[type=email]','a@x.org');await C.fill('.org-login input[type=password]','x');await C.click('.org-login .btn.primary');await C.waitForSelector('.org-report .org-kpis');await C.waitForTimeout(900);
 ok(!calls.slice(-6).some(x=>x[0]==='fb_org_stats_all')&&await C.locator('tbody[data-org=acme] tr').count()===4,'org admin also gets the volume report for own orgs');ok(await C.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1&&document.body.scrollWidth<=innerWidth+1),'no page overflow on mobile');await C.screenshot({path:SH+'/org-tab-mob.png'});
 await C.evaluate(()=>{location.hash='#/org/list';});await C.waitForTimeout(700);ok(await C.locator('button:has-text("سازمان جدید")').count()===0&&await C.locator('.org-del').count()===0,'org admin cannot create or delete orgs');
 await C.evaluate(()=>{location.hash='#/org/qr';});await C.waitForTimeout(700);await C.click('.inv-new');ok(await C.isDisabled('.inv-act'),'org admin cannot set auto-activation');
 console.log(A.errs,B.errs,C.errs);ok(!A.errs.length&&!B.errs.length&&!C.errs.length,'no page errors');await b.close();app.close();})().catch(e=>{console.error(e);process.exit(1);});
