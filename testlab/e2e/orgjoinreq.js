// عضویت دستگاه بدون دوربین (1.07.0): دستگاه بارکد درخواست خود را نشان می‌دهد، دستگاه مدیر آن را با اسکنر برنامه (کادر مربعی + لیزر + بیپ)
// اسکن و تأیید می‌کند، دستگاه با پرسش دوره‌ای گواهی را می‌گیرد و وارد فضای سازمان می‌شود؛ رمز نادرست/درخواست تأییدشده رد می‌شود
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..');
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const ORG={id:'acme',name:'شرکت آکمه',status:'active',db:{kind:'shared'},logo:null,pal:{on:true,light:{pri:'#0f766e'},dark:{pri:'#14b8a6'}}};
const REQ=new Map(),DEV=new Map([['adm-dev',{id:'adm-dev',org:'acme',name:'گوشی مدیر',h:sha('admtok'),admin:true}]]);const calls=[];
const pub=o=>({id:o.id,name:o.name,status:o.status,db:o.db,logo:o.logo});
const devOk=a=>{const d=DEV.get(a.d);return d&&d.h===sha(a.tok||'')?d:null;};
const RPC={
  fb_org_join_req:a=>{REQ.set(a.r,{h:sha(a.rs),name:a.dev_name,at:Date.now()});return {ok:true,ttl:600};},
  fb_org_join_peek:a=>{const q=REQ.get(a.r);if(!q)return {error:'expired'};if(q.tok)return {error:'used'};return {name:q.name,age:1};},
  fb_org_join_poll:a=>{const q=REQ.get(a.r);if(!q)return {error:'expired'};if(q.h!==sha(a.rs||''))return {error:'invalid'};if(!q.tok)return {status:'pending'};
    REQ.delete(a.r);return {status:'approved',device:q.dev,token:q.tok,admin:false,org:{...pub(ORG),lskin:null,pal:ORG.pal}};},
  fb_org_join_approve_dev:a=>{const d=devOk(a);if(!d||!d.admin)throw 'not org admin';const q=REQ.get(a.r);if(!q)return {error:'expired'};if(q.tok)return {error:'used'};
    q.tok=crypto.randomBytes(32).toString('hex');q.dev=crypto.randomUUID();DEV.set(q.dev,{id:q.dev,org:'acme',name:q.name,h:sha(q.tok),admin:false});return {ok:true,name:q.name,device:q.dev};},
  fb_org_info_dev:a=>{const d=devOk(a);if(!d)return {error:'invalid'};return {...pub(ORG),me:{id:d.id,admin:!!d.admin}};},
  fb_org_resolve:a=>{const d=devOk(a);if(!d)return {error:'invalid'};return {org:{...pub(ORG),lskin:null,pal:ORG.pal}};},
  fb_org_qr_dev:()=>({o:'acme',t:Math.floor(Date.now()/1000),s:'0'.repeat(64),ttl:600,name:ORG.name}),
  fb_org_devices_list_dev:()=>[...DEV.values()].map(d=>({id:d.id,name:d.name,admin:!!d.admin})),
};
const app=http.createServer((q,r)=>{const u=new URL(q.url,'http://x');let body='';q.on('data',d=>body+=d);q.on('end',()=>{
  const J=(c,o)=>{r.writeHead(c,{'content-type':'application/json'});r.end(JSON.stringify(o));};
  const m=u.pathname.match(/^\/rest\/v1\/rpc\/(\w+)$/);
  if(m){calls.push(m[1]);const f=RPC[m[1]];if(!f)return J(404,{message:'Could not find the function '+m[1]});try{return J(200,f(JSON.parse(body||'{}')));}catch(e){return J(403,{code:'42501',message:String(e)});}}
  if(u.pathname.startsWith('/rest/')||u.pathname.startsWith('/auth/'))return J(404,{});
  let p=decodeURIComponent(u.pathname);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const base=`http://localhost:${app.address().port}`;const b=await chromium.launch();const SH=process.env.SHOTS;
 const boot=async pg=>{await pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY);await pg.waitForTimeout(300);};
 const dev=async(vp)=>{const cx=await b.newContext({viewport:vp||{width:1300,height:900}});await cx.addInitScript(u=>{try{localStorage.setItem('fbo.dir',JSON.stringify({url:u,anon:'k'}));}catch{}},base);
   await cx.route(/supabase\.co/,r=>r.abort());const pg=await cx.newPage();pg.errs=[];pg.on('pageerror',e=>pg.errs.push(String(e)));
   await pg.goto(base+'/');await boot(pg);await pg.evaluate(u=>{DIR.url=u;DIR.anon='k';DB.set('auth',{on:false});localStorage.setItem('fb.sample','1');},base);return pg;};

 // ۱) رایانهٔ بدون دوربین: صفحهٔ عضویت ← «نمایش بارکد این دستگاه»
 const A=await dev();
 await A.evaluate(()=>{location.hash='#/join';});await A.waitForSelector('text=دستگاه دوربین ندارد؟');
 await A.fill('.login input[type=text]','رایانهٔ پذیرش');
 await A.click('text=نمایش بارکد این دستگاه');await A.waitForSelector('.scan-show .scan-qr svg',{timeout:10000});
 let st=await A.evaluate(()=>({laser:!!document.querySelector('.scan-show .scan-laser,.scan-show .scan-c'),txt:document.querySelector('.join-req').innerText}));
 ok(!st.laser&&/در انتظار تأیید/.test(st.txt),'no-camera device shows its own join barcode plainly (frame/laser only on the open camera)');
 const rid=[...REQ.keys()][0];ok(REQ.size===1&&REQ.get(rid).name==='رایانهٔ پذیرش'&&/^[0-9a-f]{64}$/.test(REQ.get(rid).h),'join request registered with the device name (only a hash of its secret)');
 if(SH)await A.screenshot({path:SH+'/join-nocam.png'});
 // رمز نادرست: دیگری نمی‌تواند گواهی را بگیرد
 ok(RPC.fb_org_join_poll({r:rid,rs:'bad'}).error==='invalid','poll with wrong secret rejected');

 // ۲) گوشی مدیر (دستگاه مدیر سازمان): اسکن با اسکنر برنامه — BarcodeDetector و دوربین شبیه‌سازی می‌شوند
 const C=await dev({width:390,height:844});
 await C.evaluate(()=>{orgPut({id:'acme',name:'شرکت آکمه',db:{kind:'shared'},status:'active',dev:'adm-dev',tok:'admtok',at:Date.now(),checked:Date.now(),blocked:''});orgSwitch('acme');});
 await C.waitForTimeout(500);await boot(C);await C.evaluate(u=>{DIR.url=u;DIR.anon='k';DB.set('auth',{on:false});},base);
 await C.evaluate(link=>{
   window.__beeps=0;const O=window.AudioContext;window.AudioContext=class extends O{createOscillator(){window.__beeps++;return super.createOscillator();}};
   let n=0;window.BarcodeDetector=class{constructor(){}async detect(){return window.__go&&++n>2?[{rawValue:link}]:[];}};
   navigator.mediaDevices.getUserMedia=async()=>{const c=document.createElement('canvas');c.width=320;c.height=320;const g=c.getContext('2d');setInterval(()=>{g.fillStyle='#'+Math.floor(Math.random()*4095).toString(16).padStart(3,'0');g.fillRect(0,0,320,320);},100);return c.captureStream(10);};
 },base+'/#/joinok?r='+rid);
 const info=await C.evaluate(async()=>{const i=await orgDevInfo();window.__api=orgApi(i);return i&&i.me&&i.me.admin;});ok(info,'admin device recognised');
 await C.evaluate(()=>{orgApproveScan(window.__api,'شرکت آکمه',()=>{window.__done=1;});});
 await C.waitForSelector('.scan-dlg .scan-frame .scan-laser');
 st=await C.evaluate(()=>({corners:document.querySelectorAll('.scan-dlg .scan-c').length,video:!!document.querySelector('.scan-dlg video'),square:(()=>{const r=document.querySelector('.scan-wrap').getBoundingClientRect();return Math.abs(r.width-r.height)<2;})()}));
 ok(st.corners===4&&st.video&&st.square,'in-app scanner shows camera inside a square frame with corners and laser');
 if(SH)await C.screenshot({path:SH+'/join-scan.png'});
 await C.evaluate(()=>{window.__go=1;});
 await C.waitForSelector('text=تأیید عضویت دستگاه',{timeout:8000});
 ok(await C.evaluate(()=>window.__beeps>=2),'beep (WebAudio) plays when the barcode is detected');
 ok(await C.isVisible('text=رایانهٔ پذیرش'),'admin sees the requesting device name before approving');
 await C.click('dialog[open] button:has-text("عضو شود")');await C.waitForFunction(()=>window.__done===1,null,{timeout:5000});
 ok(calls.includes('fb_org_join_approve_dev')&&[...DEV.values()].some(d=>d.name==='رایانهٔ پذیرش'),'admin device approves: device row created in the org');

 // ۳) رایانه با پرسش دوره‌ای گواهی را می‌گیرد و به فضای سازمان می‌رود
 await A.waitForFunction(()=>typeof ORG_ID!=='undefined'&&ORG_ID==='acme',null,{timeout:15000}).catch(()=>{});
 await boot(A).catch(()=>{});
 st=await A.evaluate(()=>({org:ORG_ID,e:orgList().map(o=>[o.id,!!o.tok,!!o.pal]),forms:Store.forms.length}));console.log(JSON.stringify(st));
 ok(st.org==='acme'&&st.e[0][1]&&st.e[0][2]&&st.forms===0,'camera-less device enrolled by approval and switched to the org space (palette delivered)');
 ok(!REQ.has(rid),'request removed after the credential is handed over (one-time)');
 // درخواست قبلاً استفاده‌شده / پیوند در حالت بدون اسکنر
 RPC.fb_org_join_req({r:'11111111-2222-4333-8444-555555555555',rs:'x',dev_name:'لپ‌تاپ'});REQ.get('11111111-2222-4333-8444-555555555555').tok='t';
 await C.evaluate(()=>{delete window.BarcodeDetector;orgApproveScan(window.__api,'شرکت آکمه');});await C.waitForSelector('dialog[open] input[dir=ltr]');
 await C.fill('dialog[open] input[dir=ltr]','https://x/#/joinok?r=11111111-2222-4333-8444-555555555555');await C.click('dialog[open] button:has-text("ادامه")');
 await C.waitForSelector('text=این درخواست قبلاً تأیید شده است',{timeout:5000}).catch(()=>{});
 ok(await C.isVisible('text=این درخواست قبلاً تأیید شده است'),'without BarcodeDetector: paste-link fallback; an already-approved request is refused');
 // مسیر ‎#/joinok‎ (اسکن با دوربین خود گوشی) روی دستگاه مدیر
 RPC.fb_org_join_req({r:'aaaaaaaa-2222-4333-8444-555555555555',rs:'y',dev_name:'تبلت انبار'});
 await C.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));
 const lg=await C.evaluate(()=>{location.hash='#/joinok?r=aaaaaaaa-2222-4333-8444-555555555555';return new Promise(z=>setTimeout(()=>z(!!document.querySelector('.login input[type=password]')&&location.hash.includes('joinok')),600));});
 ok(lg,'#/joinok needs sign-in first (login page keeps the link)');
 await C.evaluate(()=>viewJoinApprove('aaaaaaaa-2222-4333-8444-555555555555'));
 await C.waitForSelector('text=تبلت انبار',{timeout:8000}).catch(()=>{});
 ok(await C.isVisible('dialog[open] >> text=تبلت انبار'),'#/joinok link (opened by the phone camera) after sign-in asks the admin device to approve');
 ok(!A.errs.length&&!C.errs.length,'no page errors '+JSON.stringify([...A.errs,...C.errs]));
 await b.close();app.close();
})().catch(e=>{console.log('FAIL '+e.stack);process.exit(1);});
