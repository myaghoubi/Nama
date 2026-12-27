// 1.127.0: پیام زندهٔ تغییر (gateway/hub.mjs + js/16a-live.js) و ربات پیام‌رسان (bot/nama-bot.js): دو دستگاه، چند پایگاه یک مدیر، ثبت هم‌زمان پرونده، شرط ثبت و وظیفهٔ چندگانه
const http=require('http'),fs=require('fs'),os=require('os'),path=require('path'),crypto=require('crypto'),{execFileSync}=require('child_process'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SRC=path.resolve(__dirname,'../..'),TMP=fs.mkdtempSync(path.join(os.tmpdir(),'hub-'));
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;},sleep=t=>new Promise(r=>setTimeout(r,t));
const listen=s=>new Promise(r=>s.listen(0,'127.0.0.1',()=>r(s.address().port)));
// شبیه‌ساز Supabase: نشست‌ها، fb_org_resolve، جدول‌های fb_items / fb_org_items با مُهر زمانی میکروثانیه
const ROWS=new Map();let tick=0;const stamp=()=>new Date(1.8e12).toISOString().replace('Z','')+String(++tick).padStart(3,'0')+'+00:00';
let beforePatch=null;
const app=http.createServer((q,r)=>{const u=new URL(q.url,'http://x');let body='';q.on('data',d=>body+=d);q.on('end',()=>{const J=(c,o)=>{r.writeHead(c,{'content-type':'application/json','access-control-allow-origin':'*','access-control-allow-headers':'*'});r.end(o===undefined?'':JSON.stringify(o));},tok=(q.headers.authorization||'').replace('Bearer ','');
  if(q.method==='OPTIONS')return J(200,{});
  if(u.pathname==='/auth/v1/user')return /^adm-/.test(tok)?J(200,{id:tok,app_metadata:{fb_role:'admin'}}):J(401,{});
  if(u.pathname==='/rest/v1/rpc/fb_org_resolve'){const a=JSON.parse(body);return J(200,a.tok==='good'?{org:{id:'acme'}}:{error:'invalid'});}
  const t=u.pathname.match(/^\/rest\/v1\/(fb_org_items|fb_items)$/);if(t){const P=u.searchParams,eq=k=>(P.get(k)||'').replace(/^eq\./,''),k=[t[1],eq('org'),eq('coll'),eq('id')].join('|'),x=ROWS.get(k);
    if(q.method==='GET'&&!P.get('id')){const cs=(P.get('coll')||'').replace(/^(eq\.|in\.\()|\)$/g,'').split(',');return J(200,+P.get('offset')?[]:[...ROWS].map(([k,v])=>[k.split('|'),v]).filter(([k])=>k[0]===t[1]&&k[1]===eq('org')&&cs.includes(k[2])).map(([k,v])=>({coll:k[2],id:k.slice(3).join('|'),data:v.data,deleted:false,updated_at:v.at})));}
    if(q.method==='GET')return J(200,x&&P.get('id')?[{data:x.data,updated_at:x.at}]:[]);
    if(q.method==='PATCH'){if(beforePatch){const f=beforePatch;beforePatch=null;f();}const y=ROWS.get(k);if(!y||y.at!==eq('updated_at'))return J(200,[]);ROWS.set(k,{data:JSON.parse(body).data,at:stamp()});return J(200,[{id:eq('id'),updated_at:ROWS.get(k).at}]);}
    JSON.parse(body).forEach(i=>ROWS.set([t[1],i.org||'',i.coll,i.id].join('|'),{data:i.data,at:stamp()}));return J(201);}
  if(u.pathname==='/rest/v1/fb_orgs')return J(200,[{id:'acme',name:'acme',status:'active',db:null}]);
  if(/^\/(rest|auth)\//.test(u.pathname))return J(404,{});
  let p=decodeURIComponent(u.pathname);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});});
(async()=>{
 const base=`http://127.0.0.1:${await listen(app)}`;
 execFileSync('node',['tools/botbuild.mjs','--check'],{cwd:SRC});ok(true,'بخش‌های مشترک ربات و دروازه یکی است');
 const {createGateway}=await import(path.join(SRC,'gateway/server.mjs')),BOT=require(path.join(SRC,'bot/nama-bot.js'));
 const run=async(name,gw)=>{
  const url=`http://127.0.0.1:${await listen(gw)}`,post=async(p,b,h)=>{const r=await fetch(url+p,{method:'POST',headers:{'content-type':'application/json',...h},body:JSON.stringify(b)});return {s:r.status,j:await r.json().catch(()=>null)};};
  const reg=async(db,who='adm-1')=>(await post('/register',{type:'sqlite',conn:'sqlite:///'+db},{authorization:'Bearer '+who})).j;
  // چند پایگاه یک مدیر
  const a=await reg(name+'a.db'),b=await reg(name+'b.db'),q=(x,k)=>post('/sql',{instance:x.instance,sql:'SELECT 1 AS n',params:[]},{'x-key':k||x.key});
  ok(a.instance!==b.instance&&(await q(a)).s===200&&(await q(b)).s===200,name+': پایگاه دوم همان مدیر، اولی را از کار نمی‌اندازد');
  const a2=await reg(name+'a.db');ok(a2.instance===a.instance&&(await q(a)).s===401&&(await q(a2)).s===200,name+': ثبت دوبارهٔ همان پایگاه ⇒ همان شناسه، کلید تازه');
  // بلیت‌ها
  const T=async(b,h)=>post('/ticket',b,h);ok((await T({instance:a.instance},{'x-key':'bad'})).s===401&&(await T({})).s===401&&(await T({org:{d:'d',tok:'bad'}})).s===401&&(await T({user:'x'})).s===401,name+': بدون اعتبارنامهٔ درست بلیتی نیست');
  ok((await T({org:{d:'d',tok:'good'}})).s===200&&(await T({user:'adm-1'})).s===200&&(await T({db:'a'.repeat(64)})).s===200,name+': اتاق سازمان، پایگاه اصلی و پایگاه بدون دروازه');
  const sse=async(cred,h,client)=>{const t=(await T(cred,h)).j,ac=new AbortController(),r=await fetch(`${url}/events?ticket=${t.ticket}&client=${client}`,{signal:ac.signal}),got=[];(async()=>{let s='';const dc=new TextDecoder();try{for await(const c of r.body){s+=dc.decode(c,{stream:true});let i;while((i=s.indexOf('\n\n'))>=0){const m=s.slice(0,i).match(/event: (\w+)\ndata: (.*)/);if(m)got.push([m[1],JSON.parse(m[2])]);s=s.slice(i+2);}}}catch{}})();await sleep(60);return {got,t,stop:()=>ac.abort()};};
  const X=await sse({org:{d:'d',tok:'good'}},{},'X'),Y=await sse({org:{d:'d',tok:'good'}},{},'Y'),Z=await sse({db:'b'.repeat(64)},{},'Z');
  ok((await fetch(`${url}/events?ticket=${X.t.ticket}&client=x`)).status===401,name+': بلیت یک‌بارمصرف');
  await post('/notify',{items:[{c:'cases',id:'1'}]},{'x-room':X.t.token,'x-client':'X'});await post('/notify',{items:[{c:'forms',id:'2'}]},{'x-room':Y.t.token,'x-client':'Y'});await sleep(500);
  const ch=S=>S.got.filter(g=>g[0]==='change').map(g=>g[1].items.map(i=>i.c+'/'+i.id).join());ok(ch(X).join()==='forms/2'&&ch(Y).join()==='cases/1'&&!ch(Z).length,name+': هر کس فقط تغییر دیگران در اتاق خودش را می‌گیرد '+JSON.stringify([ch(X),ch(Y),ch(Z)]));
  ok((await post('/notify',{items:[]},{'x-room':X.t.token.slice(0,-2)+'aa'})).s===401,name+': توکن دست‌کاری‌شده رد می‌شود');[X,Y,Z].forEach(s=>s.stop());await sleep(100);
  const hl=await(await fetch(url+'/health')).json();ok(hl.push&&hl.push.clients===0,name+': قطع اتصال‌ها شمرده می‌شود '+JSON.stringify(hl.push));
  return {url,desc:{k:'gateway',url,instance:a2.instance,key:a2.key,type:'sqlite'}};
 };
 const gw=createGateway({GATEWAY_SECRET:'s3cret',SUPABASE_URL:base,SUPABASE_ANON_KEY:'k',ALLOW_SQLITE:'1',DATA_DIR:path.join(TMP,'g')}),G=await run('gw',gw);
 const bgw=BOT.createGateway({sb:{url:base,key:'k',proxy:''},gateway:{secret:'0123456789abcdef',dataDir:path.join(TMP,'b'),allowSqlite:true,allowedDbHosts:[],anonKey:'k',push:{enabled:true,heartbeatSec:25,debounceMs:250,maxClients:50},tls:{}}},()=>({tenants:1})),BG=await run('bot',bgw);
 // ---- دو دستگاه واقعی روی یک پایگاه
 const br=await chromium.launch(),errs=[];const dev=async(desc,init)=>{const cx=await br.newContext();await cx.addInitScript(()=>{try{localStorage.setItem('fb.sample','1');}catch{}});await cx.route(/supabase\.co|googleapis/,r=>r.abort());const p=await cx.newPage();p.on('pageerror',e=>errs.push(String(e)));await p.goto(base+'/');await p.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY);
   await p.evaluate(async([desc,init])=>{rmUse('t','t',desc,'gateway','آزمون',null);const d=rmDrv();if(init){await dbInit(d);const c=await makeCred('p1');await dbWriteItems(d,[{coll:'roles',id:'مدیر',data:{id:'r',name:'مدیر',perms:PERMS.map(p=>p[0])}},{coll:'users',id:'u1',data:{id:'u1',name:'م',username:'m',roles:['مدیر'],active:true,...c}}]);}
     const u=await rmLogin('m','p1');setSession(u.id,true);document.body.classList.remove('locked');await sbSync({why:'login'});sbStart();location.hash='#/forms';},[desc,init]);return p;};
 const A=await dev(G.desc,true),B=await dev(G.desc);
 const live=p=>p.waitForFunction(()=>liveFull(),null,{timeout:8000}).then(()=>true,()=>false);ok(await live(A)&&await live(B),'هر دو دستگاه به پیام زنده وصل شدند');await sleep(2500);
 const t0=Date.now();await A.evaluate(()=>{Store.forms=[...Store.forms,{id:'f9',title:'فرم زنده',fields:[]}];sbSchedule(10);});
 const got=await B.waitForFunction(()=>Store.forms.some(f=>f.id==='f9'),null,{timeout:12000}).then(()=>true,()=>false);ok(got,`تغییر دستگاه اول بی‌نیاز از انتظار دوره‌ای رسید (${Date.now()-t0} ms)`);
 ok(await B.waitForFunction(()=>/فرم زنده/.test((document.querySelector('#app')||{}).innerText||''),null,{timeout:4000}).then(()=>true,()=>false),'صفحهٔ باز خودش تازه شد');
 ok(await B.evaluate(()=>sbHist().some(e=>e.why==='push')),'علت در تاریخچه: پیام زنده');
 // هنگام نوشتن صفحه دوباره رسم نمی‌شود
 await B.evaluate(()=>{const i=document.createElement('input');i.id='typing';document.querySelector('#app').append(i);i.focus();});await A.evaluate(()=>{Store.forms=[...Store.forms,{id:'f10',title:'دوم',fields:[]}];sbSchedule(10);});await B.waitForFunction(()=>Store.forms.some(f=>f.id==='f10'),null,{timeout:12000}).catch(()=>{});await sleep(300);ok(await B.evaluate(()=>!!document.querySelector('#typing')&&Store.forms.some(f=>f.id==='f10')),'هنگام نوشتن، داده می‌رسد ولی صفحه به هم نمی‌خورد');
 // قطع شدن دروازه ⇒ بازگشت به حالت دوره‌ای و اتصال دوباره
 for(const r of [...(gw.hub?[1]:[])])gw.closeAllConnections();await sleep(300);ok(await B.evaluate(()=>!liveFull())&&await live(B),'پس از قطع، خودش دوباره وصل می‌شود');
 await B.evaluate(()=>{location.hash='#/sync';});ok(await B.waitForSelector('.live-card .badge.ok',{timeout:5000}).then(()=>true,()=>false),'وضعیت در صفحهٔ همگام‌سازی');if(process.env.SHOT)await B.locator('.live-card').screenshot({path:process.env.SHOT+'/live.png'});
 // دروازهٔ قدیمی: بدون /ticket ⇒ بدون X-Client و بدون خطا
 const old=http.createServer((q,r)=>{r.writeHead(q.method==='OPTIONS'?204:404,{'content-type':'application/json','access-control-allow-origin':'*','access-control-allow-headers':'authorization,content-type,x-key,x-room,x-client'});r.end('{"error":"x"}');}),ou=`http://127.0.0.1:${await listen(old)}`;
 ok(await A.evaluate(async u=>{const R={key:'k',url:u,cred:{instance:'i'},hdr:{'X-Key':'k'}};LIVE.rooms.set('k',R);await liveOpen(R);const r=R.old===true&&!LIVE.caps.has(u);LIVE.rooms.delete('k');liveClose(R);return r;},ou),'دروازهٔ قدیمی شناخته می‌شود');
 // هماهنگ‌کننده برای پایگاه بدون دروازه؛ کلید اتاق ربات و برنامه یکی است
 const D={k:'turso',conn:'libsql://a.turso.io?authToken=ت'};ok(await A.evaluate(d=>liveDbKey(d),D)===BOT.liveDbKey(D),'کلید اتاق در برنامه و ربات یکی است');
 ok(await A.evaluate(async u=>{const r0=RM();DB.set('hub',[{id:'main',url:u}]);DB.set('remote',{...r0,desc:{k:'orgrpc',org:'acme',dev:'d',tok:'good'}});const w=await liveWant();DB.set('remote',r0);DB.set('hub',[]);return w.length===1&&w[0].url===u&&w[0].cred.org.tok==='good';},BG.url),'سازمان پایگاه مشترک از نشانی هماهنگ‌کننده استفاده می‌کند');
 // ---- ربات
 const nodes=(mi,post)=>[{id:'s',type:'start'},{id:'t',type:'task',label:'بررسی',formId:'f',roles:['ن'],...(mi?{mi}:{}),...(post?{post}:{})},{id:'e',type:'end'}],E=[{id:'1',from:'s',to:'t'},{id:'2',from:'t',to:'e'}];
 ok(!BOT.engUnsupported(nodes(),E)&&!BOT.engUnsupported(nodes({count:3}),E)&&/پوشه/.test(BOT.engUnsupported(nodes(null,'پوشه.x = 1'),E)),'وظیفهٔ چندگانه در ربات پشتیبانی می‌شود؛ دادهٔ مشترک پوشه نه');
 const mkCase=(id,post)=>({id,no:1,status:'open',sys:'',nodes:nodes(null,post),edges:E,vars:{},tasks:[{id:'k',nodeId:'t',label:'بررسی',formId:'f',roles:['ن'],status:'open',assignee:'u1',createdAt:1}],history:[],arrived:{},visited:{},timers:[],ended:0});
 for(const org of ['','acme']){
  const cfg={sb:{url:base,key:'eyJk',proxy:''},dataDir:path.join(TMP,'st'+org),cacheSec:60,bucket:'x'},T=new BOT.Tenant(cfg,{name:'t'+org,org});T.src.mode=org?'shared':'default';T.src.hub=bgw.hub;T.loadedAt=Date.now();T.users=[{id:'u1',name:'علی',roles:['ن'],active:true}];T.roles=new Map([['ن',{name:'ن',perms:['records']}]]);T.forms=new Map([['f',{id:'f',title:'ف',fields:[{id:'a',label:'مبلغ',type:'number'}]}]]);
  const C=new BOT.Chan(T,'bale',{token:'x'}),sent=[];C.call=async(m,b)=>{sent.push(b);return {};};const tb=org?'fb_org_items':'fb_items',key=id=>[tb,org,'cases',id].join('|'),u=T.users[0],f=T.forms.get('f'),done=(id,v)=>C.completeTask('b:1',u,id,'k',{a:v},f,null,null);
  ROWS.set(key('c1'),{data:mkCase('c1'),at:stamp()});
  beforePatch=()=>{const c=JSON.parse(JSON.stringify(ROWS.get(key('c1')).data));c.vars['از برنامه']='ماند';ROWS.set(key('c1'),{data:c,at:stamp()});}; // ذخیرهٔ برنامه درست پیش از نوشتن ربات
  await done('c1',5);const c=ROWS.get(key('c1')).data;ok(c.status==='completed'&&c.vars['مبلغ']===5&&c.vars['از برنامه']==='ماند'&&c.tasks.length===1,(org||'پیش‌فرض')+': ثبت هم‌زمان برنامه و ربات چیزی را گم نمی‌کند');
  ROWS.set(key('c2'),{data:mkCase('c2','مبلغ >= 10'),at:stamp()});const n0=[...ROWS.keys()].filter(k=>/records/.test(k)).length;await done('c2',5);ok(ROWS.get(key('c2')).data.status==='open'&&[...ROWS.keys()].filter(k=>/records/.test(k)).length===n0&&sent.some(b=>/شرط ثبت/.test(b.text||'')&&/kd:c2:k/.test(JSON.stringify(b))),(org||'پیش‌فرض')+': شرط ثبت رعایت می‌شود');await done('c2',12);ok(ROWS.get(key('c2')).data.status==='completed',(org||'پیش‌فرض')+': با برقراری شرط ثبت می‌شود');
  if(T.state.t)clearTimeout(T.state.t);
 }
 {const S=new BOT.Source({sb:{}},{org:''});S.mode='remote';S.m={kind:'remote',dbs:[{id:'m',desc:G.desc}],primary:'m',mode:'split',map:{}};await S.putRow('cases','r1',{n:1},'');const v=await S.getRowV('cases','r1','');const x=await S.putRowIf('cases','r1',{n:2},v),y=await S.putRowIf('cases','r1',{n:3},v);ok(x===true&&y===false&&(await S.getRow('cases','r1','')).n===2,'پایگاه مستقل: نوشتن با نسخهٔ کهنه پذیرفته نمی‌شود');const L=await S.loadSince('cases',v.ver),L2=await S.loadSince('cases','2999-01-01');ok(L.some(r=>r.id==='r1'&&r.data.n===2&&r._db==='m')&&!L2.length,'خواندن افزایشی پرونده‌ها از دروازه (با نگهبان SQL)');}
 // تغییر ربات به برنامه‌های باز خبر داده می‌شود
 const tk=await(await fetch(BG.url+'/ticket',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({org:{d:'d',tok:'good'}})})).json(),es=await fetch(`${BG.url}/events?ticket=${tk.ticket}&client=q`),rd=es.body.getReader();const src=new BOT.Source({sb:{url:base,key:'eyJk',proxy:''}},{org:'acme'});src.mode='shared';src.hub=bgw.hub;await src.putRow('forms','zz',{a:1},'');let s='';const lim=Date.now()+2000;while(!/zz/.test(s)&&Date.now()<lim)s+=Buffer.from((await rd.read()).value||[]).toString();ok(/"c":"forms","id":"zz"/.test(s),'نوشتن ربات به دستگاه‌های سازمان خبر داده می‌شود');
 ok(!errs.length,'بدون خطای صفحه '+errs.slice(0,2));await br.close();process.exit(process.exitCode||0);
})().catch(e=>{console.error('FAIL',e);process.exit(1);});
