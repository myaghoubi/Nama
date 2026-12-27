// صفحهٔ سلامت سامانه (1.160.0): بررسی‌ها، فایل‌های میزبان، دستگاه‌ها، خطاها
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SH=process.env.SHOTS||require('os').tmpdir();
const DB=new Map();let tick=0,mod={};const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(c?'':' '+JSON.stringify(x===undefined?'':x).slice(0,900)));if(!c)process.exitCode=1;};
const app=http.createServer((q,r)=>{const u=new URL(q.url,'http://x');
  if(u.pathname==='/rest/v1/fb_items'){
    if(q.method==='GET'){const since=(u.searchParams.get('updated_at')||'gte.1970').slice(4),off=+u.searchParams.get('offset')||0;r.writeHead(200,{'content-type':'application/json'});return r.end(JSON.stringify([...DB.values()].filter(x=>x.updated_at>=since).sort((a,b)=>a.updated_at<b.updated_at?-1:1).slice(off,off+1000)));}
    let body='';q.on('data',d=>body+=d);q.on('end',()=>{JSON.parse(body).forEach(x=>DB.set(x.coll+'/'+x.id,{...x,updated_at:new Date(Date.now()+(tick++%900)/1000).toISOString()}));r.writeHead(201);r.end();});return;}
  let p=decodeURIComponent(u.pathname);if(p==='/')p='/index.html';const f=p.slice(1),T={'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json'}[path.extname(p)]||'application/octet-stream';
  if(mod[f]==='404'){r.writeHead(404);return r.end();}if(mod[f]==='html'){r.writeHead(200,{'content-type':'text/html'});return r.end('<html>');}
  fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':T});r.end(mod[f]&&u.searchParams.has('t')?mod[f](b):b);}});});
(async()=>{await new Promise(r=>app.listen(0,r));const base=`http://localhost:${app.address().port}`,b=await chromium.launch(),errs=[];
 const dev=async(name,vp)=>{const pg=await(await b.newContext({viewport:vp||{width:1300,height:1000},serviceWorkers:'block'})).newPage();pg.setDefaultTimeout(15000);pg.on('dialog',d=>d.type()==='prompt'?d.accept('رایانهٔ دفتر'):d.accept());pg.on('pageerror',e=>errs.push(name+': '+(e.stack||e)));
   await pg.goto(base+'/');await pg.waitForFunction(()=>KV_READY);await pg.evaluate(u=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});sbSet({url:u,anon:'x',session:{access_token:'t',refresh_token:'r',expires_at:Date.now()+864e5,email:'a@b.c'},on:true});},base);
   await pg.waitForTimeout(400);await pg.reload();await pg.waitForFunction(()=>KV_READY);await pg.waitForTimeout(300);await pg.evaluate(()=>{const o=sbSync;sbSync=(x={})=>x.why==='t'?o(x):Promise.resolve({});});return pg;};
 const sync=pg=>pg.evaluate(async()=>{for(let i=0;i<50&&sbBusy;i++)await sbBusy.catch(()=>{});clearTimeout(sbTimer);sbAgain=false;return sbSync({why:'t'}).then(x=>x,e=>({err:e.message}));});
 const A=await dev('A'),B=await dev('B',{width:390,height:840}),J=(p,f,a)=>p.evaluate(f,a),W=n=>A.waitForTimeout(n);
 await sync(A);await J(A,()=>{sbBulkOk(()=>{Store.forms=[];});Store.forms=[{id:'f1',title:'سفارش',fields:[{id:'a',type:'text',label:'نام'}]}];Store.records={...Store.records,f1:Array.from({length:40},(_,i)=>({id:'r'+i,createdAt:1,data:{a:'سطر '+i}})),gone:[{id:'z',createdAt:1,data:{a:'x'}}]};DB.set('cases',[{id:'c1',processName:'خ',status:'error',error:'x',tasks:[],vars:{}},{id:'c2',status:'open',tasks:[],svcs:[{id:'s',err:'HTTP 500'}],vars:{}},{id:'c3',status:'open',tasks:[],svcs:[{id:'s',err:'e',next:Date.now()+9e5}],vars:{}}]);});
 // گزارش حضور دستگاه: بار نخست نوشته می‌شود، بعد فقط با دلیل
 let r=await J(A,async()=>[await hbBeat(),await hbBeat(),await hbBeat(true)]);ok(r.join()==='true,false,true','a device reports itself, and not again without a reason',r);
 r=await J(A,async()=>{const R=Store.records,x=R.__hb[0];x.data.at-=2*36e5;Store.records=R;const a=await hbBeat();const c=sbCfg().lastError;sbSet({lastError:'HTTP 500 token=abc'});const b=await hbBeat(),t=Store.records.__hb[0].data.se;sbSet({lastError:c||''});await hbBeat(true);return [a,b,t,Store.records.__hb.length];});ok(!r[0]&&r[1]&&r[2]==='HTTP 500 token=***'&&r[3]===1,'a new sync error is reported within the hour, secrets masked',r);
 await sync(A);await sync(B);await J(B,async()=>{await hbBeat();const R=Store.records,x=R.__hb.find(y=>y.id===hbId());x.data.v='1.150.0';x.data.at-=36e5;Store.records=R;});await sync(B);await sync(A);
 // صفحه
 await J(A,()=>{setTimeout(()=>{throw new Error('boom apikey=secret1');},0);setTimeout(()=>{throw new Error('boom apikey=secret1');},5);location.hash='#/health';});await A.waitForSelector('.hl-sum.hl-bad');await A.waitForSelector('.hl-ms');errs.length=0;await J(A,()=>document.querySelector('.hl-re').click());await A.waitForFunction(()=>!document.querySelector('.hl-re').disabled);
 r=await J(A,()=>Object.fromEntries([...document.querySelectorAll('.hl-row')].map(x=>[x.dataset.k,x.className.replace(/.*hl-row hl-/,'')+'|'+x.querySelector('.hl-t').textContent])));
 ok(/^ok/.test(r.version)&&/^ok/.test(r.sync)&&/^bad\|۲ پرونده/.test(r.cases)&&/^info\|۱ دستگاه/.test(r.devices)&&/^warn\|۲ خطا/.test(r.errs)&&!r.secure,'checks: version, sync, failed cases, old device, errors',r);
 r=await J(A,()=>({d:[...document.querySelectorAll('.hl-dev')].map(x=>x.textContent),e:document.querySelector('.hl-err').textContent,b:[...document.querySelectorAll('.hl-bn')].map(x=>x.textContent)}));
 ok(r.d.length===2&&/همین دستگاه/.test(r.d[0])&&/۱.۱۵۰.۰/.test(r.d[1])&&/apikey=\*\*\*/.test(r.e)&&/۲ بار/.test(r.e),'devices and grouped, masked errors',r);ok(r.b[0]==='سفارش'&&r.b.some(x=>/فرم حذف‌شده \(gone\)/.test(x))&&r.b.includes('وضعیت دستگاه‌ها'),'data size per form',r.b);
 await A.click('.hl-ren');await W(400);ok(await J(A,()=>hbName()==='رایانهٔ دفتر'&&Store.records.__hb.find(x=>x.id===hbId()).data.nm==='رایانهٔ دفتر'&&/رایانهٔ دفتر/.test(document.querySelector('.hl-dev').textContent)),'device name');
 // فایل‌های میزبان
 await A.click('.hl-files');await A.waitForSelector('.hl-fsum',{timeout:60000});ok(await J(A,()=>document.querySelector('.hl-fsum').classList.contains('hl-ok')&&hlFileMem.r.n>150),'all host files are right',await J(A,()=>hlFileMem.r));
 mod={'vendor/face/face-api.js':'404','vendor/jsqr/jsQR.min.js':'html','js/28-portal.js':b=>Buffer.concat([b,Buffer.from('//')]),'js/10e-decision.js':b=>Buffer.from(b.toString().replace(/\n/g,'\r\n')),'config.js':b=>Buffer.from('var X=1;')};
 await A.click('.hl-files');await A.waitForSelector('.hl-fsum.hl-bad',{timeout:60000});r=await J(A,()=>hlFileMem.r);ok(r.miss.join()==='vendor/face/face-api.js,vendor/jsqr/jsQR.min.js'&&r.diff.join()==='js/28-portal.js'&&!r.net.length,'missing and old files are named; Windows line ends and config.js are fine',r);await A.screenshot({path:path.join(SH,'health.png'),fullPage:true});mod={};
 // نسخهٔ میزبان
 for(const [v,st] of [['99.0.0','warn'],['1.0.0','bad']]){mod={'version.json':()=>Buffer.from(JSON.stringify({version:v}))};r=await J(A,()=>HL_CHECKS.version());ok(r.st===st,'host version '+v,r);}mod={};
 // گزارش، حذف دستگاه و پاک کردن خطاها
 r=await J(A,async()=>{let t='';Object.defineProperty(navigator,'clipboard',{value:{writeText:async x=>{t=x;}},configurable:true});document.querySelector('.hl-rep').click();await new Promise(r=>setTimeout(r,400));return t;});ok(/\[bad\]/.test(r)&&/missing 2/.test(r)&&/boom/.test(r)&&!/secret1/.test(r),'report to copy',r);
 await A.click('.hl-del');await A.click('.hl-eclr');await W(300);ok(await J(A,()=>Store.records.__hb.length===1&&!hlErrs().length&&document.querySelectorAll('.hl-dev').length===1),'remove a device, clear errors');
 ok(await J(A,()=>!bakRows().has('records/__hb/'+hbId())&&[...sbLocal().keys()].some(k=>k.startsWith('records/__hb/'))),'synced but not part of backups');
 // دسترسی و موبایل
 ok(await J(A,()=>{DB.set('roles',[{name:'کارمند',perms:['records']}]);DB.set('users',[{id:'u',name:'ع',username:'a',roles:['کارمند'],active:true}]);DB.set('auth',{on:true});setSession('u',false);const x=allowedRoute('health');DB.set('auth',{on:false});return !x;}),'only for people with settings access');
 await J(B,()=>{location.hash='#/health';});await B.waitForSelector('.hl-ms');await W(500);ok(await J(B,()=>document.documentElement.scrollWidth<=innerWidth&&document.querySelectorAll('.hl-row').length>=7),'phone width');await B.screenshot({path:path.join(SH,'health-m.png'),fullPage:true});
 await J(B,()=>setLang&&setLang('en')).catch(()=>{});
 ok(!errs.length,'no page errors '+errs[0]);await b.close();app.close();})().catch(e=>{console.error(e);process.exit(1);});
