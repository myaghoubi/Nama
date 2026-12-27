// 1.129.0: موتور فرایند ربات (bot/nama-bot.js) از کد برنامه ساخته می‌شود: همان سناریوها در مرورگر و ربات باید پروندهٔ یکسان بدهند؛ نوشتن هم‌زمان چند پرونده، تایمر و مهلت روی سرور
const http=require('http'),fs=require('fs'),os=require('os'),path=require('path'),{execFileSync}=require('child_process'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SRC=path.resolve(__dirname,'../..'),TMP=fs.mkdtempSync(path.join(os.tmpdir(),'be-'));
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;},J=x=>JSON.parse(JSON.stringify(x));
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
// ---- داده و مدل‌ها
const roles=[{id:'r1',name:'کارشناس',perms:['records']},{id:'r2',name:'مدیر',perms:['records']}];
const users=[{id:'u1',name:'علی',roles:['کارشناس'],active:true,units:['dep:1']},{id:'u2',name:'مریم',roles:['کارشناس'],active:true,skills:'مالی',units:['dep:2']},{id:'u3',name:'رضا',roles:['مدیر'],active:true},{id:'u4',name:'سارا',roles:['مدیر'],active:true,away:true,sub:'u3'}];
const domains=[{id:'dep',name:'واحد',org:true,items:[{key:'1',value:'فنی'},{key:'2',value:'مالی'}]}];
const forms=[{id:'fa',title:'درخواست',fields:[{id:'n',label:'مبلغ',type:'number'},{id:'k',label:'نوع',type:'select',options:['الف','ب']},{id:'b',label:'فوری',type:'boolean',yes:'دارد',no:'ندارد'},{id:'it',label:'اقلام',type:'subform',subformId:'fl',multiple:true},{id:'us',label:'داوران',type:'user',multiple:true},{id:'d',label:'واحد',type:'select',domainId:'dep'}]},{id:'fl',title:'قلم',fields:[{id:'nm',label:'نام قلم',type:'text'},{id:'q',label:'تعداد',type:'number'}]},{id:'fb',title:'بررسی',fields:[{id:'r',label:'نتیجه',type:'radio',options:['تأیید','رد']},{id:'s',label:'امتیاز',type:'number'}]}];
const DATA={fa:{n:1200,k:'ب',b:true,it:[{nm:'میز',q:2},{nm:'صندلی',q:5},{nm:'چراغ',q:1}],us:['u1','u2'],d:'مالی'},fb:{r:'تأیید',s:7}};
const T=(id,o={})=>({id,type:'task',label:'کار '+id,formId:'fb',roles:['کارشناس'],...o}),chain=(...n)=>n.slice(1).map((x,i)=>[n[i],x]);
const M=(id,nodes,edges,o={})=>({id,name:id,status:'active',version:1,xml:'<x/>',nodes:[{id:'s',type:'start'},...nodes,{id:'e',type:'end'}],edges:edges.map(([from,to,label],i)=>({id:'e'+i,from,to,...(label?{label}:{})})),...o});
const A=T('a',{formId:'fa'});
const P=[
 M('xor',[A,{id:'x',type:'xor'},T('b'),T('c',{roles:['مدیر']})],[...chain('s','a','x'),['x','b','مبلغ > 1000 && فوری = دارد'],['x','c','else'],['b','e'],['c','e']]),
 M('or',[A,{id:'x',type:'or'},T('b'),T('c'),T('d'),{id:'y',type:'or'}],[...chain('s','a','x'),['x','b','مبلغ > 1000'],['x','c','نوع = ب'],['x','d','نوع = الف'],['b','y'],['c','y'],['d','y'],['y','e']]),
 M('and',[A,{id:'x',type:'and',interleave:true},T('b'),T('c'),{id:'y',type:'and'},{id:'z',type:'auto',label:'جمع',calc:'کل = round({مبلغ} * 1.1 + {امتیاز})\nمتن = {نوع} و {نتیجه}'}],[...chain('s','a','x'),['x','b'],['x','c'],['b','y'],['c','y'],...chain('y','z','e')]),
 M('pjoin',[A,{id:'x',type:'and'},T('b'),T('c'),T('d'),{id:'y',type:'pjoin',need:2,mode:'cancel'},T('f')],[...chain('s','a','x'),['x','b'],['x','c'],['x','d'],['b','y'],['c','y'],['d','y'],...chain('y','f','e')]),
 M('timer',[A,{id:'t',type:'timer',dur:60,label:'صبر'},T('b',{sla:2,escH:1,escRole:'مدیر',escMode:'move'}),{id:'bt',type:'boundary',host:'b',dur:600,cancel:true},T('c')],[...chain('s','a','t','b','e'),['bt','c'],['c','e']],{idle:['b']}),
 M('region',[A,T('b'),{id:'rb',type:'rboundary',region:['b'],regionName:'ناحیه',dur:30,cancel:true},T('c')],[...chain('s','a','b','e'),['rb','c'],['c','e']],{idle:['b']}),
 M('evgw',[A,{id:'g',type:'evgw'},T('b'),{id:'t',type:'timer',dur:10},{id:'w',type:'sigc',signal:'خبر'}],[...chain('s','a','g'),['g','b'],['g','t'],['g','w'],['b','e'],['t','e'],['w','e']]),
 M('call',[A,{id:'c',type:'call',proc:'xor',label:'زیر',callIn:'مبلغ = {مبلغ}',callOut:'پاسخ = {نتیجه}'},T('b')],chain('s','a','c','b','e')),
 M('split',[A,{id:'x',type:'dsplit',field:'اقلام'},T('b'),{id:'y',type:'djoin',scope:'same'},T('c')],chain('s','a','x','b','y','c','e')),
 M('split2',[A,{id:'x',type:'dsplit',field:'اقلام'},T('b'),{id:'y',type:'djoin',scope:'same',threshold:2,mode:'cancel'},T('c')],chain('s','a','x','b','y','c','e')),
 M('fixed',[A,{id:'x',type:'dsplit',count:3},T('b')],chain('s','a','x','b','e')),
 M('mipar',[A,T('b',{mi:{src:'field',field:'اقلام',until:'all'}}),{id:'x',type:'xor'},T('c')],[...chain('s','a','b','x'),['x','c','تعداد تأیید در نتیجه >= 3'],['x','e','else'],['c','e']]),
 M('miseq',[A,T('b',{mi:{src:'field',field:'داوران',seq:true,until:'n',need:1}})],chain('s','a','b','e')),
 M('miusers',[A,T('b',{mi:{src:'users',until:'all'}})],chain('s','a','b','e')),
 M('need',[A,T('b',{need:2})],chain('s','a','b','e')),
 M('sod',[A,T('b',{sod:'a'}),T('c',{assign:'performer',assignNode:'a'}),T('d',{assign:'case'}),T('g',{assign:'initiator'}),T('h',{assign:'userfield',assignField:'داوران'}),T('i',{assign:'field',assignField:'واحد'}),T('j',{skills:'مالی'}),T('k',{roles:['مدیر'],assign:'user',assignUser:'u4'})],chain('s','a','b','c','d','g','h','i','j','k','e')),
 M('dist',[A,T('b',{dist:'rr'}),T('c',{dist:'rr'}),T('d',{dist:'short'}),T('f',{dist:'hist'}),T('g',{dist:'offer'})],chain('s','a','b','c','d','f','g','e')),
 M('pre',[A,{id:'x',type:'and'},T('b',{pre:'امتیاز > 5'}),T('c'),T('m',{ms:'c'}),{id:'y',type:'and'}],[...chain('s','a','x'),['x','b'],['x','c'],['x','m'],['b','y'],['c','y'],['m','y'],['y','e']]),
 M('thread',[A,{id:'x',type:'and',threads:2,tkind:'split'},T('b'),{id:'y',type:'and',threads:2,tkind:'merge'}],chain('s','a','x','b','y','e')),
 M('term',[A,{id:'x',type:'and'},T('b'),T('c'),{id:'q',type:'end',term:true}],[...chain('s','a','x'),['x','b'],['x','c'],['b','q'],['c','e']]),
 M('scopes',[A,T('b',{scopes:[{id:'S',name:'زیر',local:['نتیجه']}]}),T('c')],chain('s','a','b','c','e')),
 M('badcond',[A,{id:'x',type:'xor'},T('b')],[...chain('s','a','x'),['x','b','مبلغ < 5'],['b','e']])];
// ---- گردانندهٔ یکسان: کارها به ترتیب، سپس تایمرها (هر دو جا همین تابع)
const NORM=(cs,keep)=>cs.map(c=>({no:c.no,sub:c.sub||'',p:c.processId,st:c.status,err:c.error||'',vars:c.vars,ended:c.ended,handler:c.handler||'',children:(c.children||[]).length,timers:(c.timers||[]).length,waits:(c.waits||[]).length,visited:Object.keys(c.visited).sort(),
  tasks:c.tasks.map(t=>[t.label,t.status,t.assignee||'',(t.cands||[]).join(),(t.excl||[]).join(),t.roles.join(),(t.doneBy||{}).name||'',t.cancelWhy||'',t.offer||'',!!t.recordId,(t.subs||[]).length]),
  hist:c.history.map(h=>h.text.replace(/ \(از ربات[^)]*\)/,'').replace(/(سررسید|مهلت انجام|ادامه از|ارسال).*$/,'$1')+'|'+h.by)})).sort((a,b)=>a.no-b.no||(a.sub<b.sub?-1:1));
(async()=>{
 await new Promise(r=>app.listen(0,r));const base=`http://127.0.0.1:${app.address().port}/`;
 try{execFileSync('node',['tools/botbuild.mjs','--check'],{cwd:SRC,stdio:'pipe'});ok(true,'موتور ربات با کد برنامه یکی است');}catch(e){ok(false,String(e.stderr||e));}
 const BOT=require(path.join(SRC,'bot/nama-bot.js'));
 // منبع دادهٔ حافظه‌ای با نسخه
 let clock=Date.now()-1e6;const stamp=()=>new Date(++clock).toISOString();
 class Mem{constructor(){this.R=new Map();this.recs=[];this.mode='default';this.full=0;this.hook=null;this.sys='';}
  async loadColls(cs){if(cs[0]==='cases')this.full++;return [...this.R].filter(([k,v])=>cs.includes(v.coll)&&!v.deleted).map(([k,v])=>J({coll:v.coll,id:v.id,data:v.data,updated_at:v.at}));}
  async loadSince(c,s){return [...this.R.values()].filter(v=>v.coll===c&&v.at>=s).map(v=>J({id:v.id,data:v.data,deleted:!!v.deleted,updated_at:v.at}));}
  async getRowV(c,id){const v=this.R.get(c+'/'+id);return v?J({data:v.data,ver:v.at}):null;}
  async putRowIf(c,id,data,cur){if(this.hook){const h=this.hook;const r=h(c,id);if(r==='done')this.hook=null;}const v=this.R.get(c+'/'+id);if(!v||v.at!==cur.ver)return false;v.data=J(data);v.at=cur.next=stamp();return true;}
  async putRow(c,id,data){this.R.set(c+'/'+id,{coll:c,id,data:J(data),at:stamp()});}
  async saveRecord(f,r){const i=this.recs.findIndex(x=>x.r.id===r.id);if(i>=0)this.recs[i]={f:f.id,r:J(r)};else this.recs.push({f:f.id,r:J(r)});}
  cases(){return [...this.R.values()].filter(v=>v.coll==='cases').map(v=>v.data);}}
 let nT=0;const mk=async(o={})=>{const T=new BOT.Tenant({sb:{},dataDir:path.join(TMP,'t'+nT++),cacheSec:1e6,timers:{enabled:true,graceSec:90,...o}},{name:'x'});T.src=new Mem();for(const [c,l] of [['forms',forms],['users',users],['domains',domains],['processes',P]])for(const x of l)await T.src.putRow(c,x.id,x);for(const x of roles)await T.src.putRow('roles',x.name,x);await T.refresh(true);T.sent=[];T.chans=[{running:true,pushTo:async(ids,text)=>{T.sent.push([ids.slice().sort().join(),text]);}}];return T;};
 const br=await chromium.launch(),pg=await br.newPage(),errs=[];pg.on('pageerror',e=>errs.push(String(e)));await pg.route(/supabase\.co|googleapis/,r=>r.abort());await pg.goto(base);await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});});await pg.reload();await pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY);
 const YEAR=4e10;
 const inApp=pid=>pg.evaluate(async([pid,D,NORM,YEAR,idle])=>{
   DB.set('cases',[]);DB.set('procrr',{});const p=DB.get('processes',[]).find(x=>x.id===pid),norm=eval('('+NORM+')'),starter=userById('u1'),as=u=>sessionStorage.setItem('fb.actAs',u?u.id:'');as(starter);startCase(p,starter);
   for(let g=0;g<60;g++){const L=casesAll().flatMap(c=>c.status!=='open'?[]:c.tasks.filter(t=>t.status==='open'&&!idle.includes(t.nodeId)).map(t=>({c,t}))).sort((a,b)=>a.c.no-b.c.no||String(a.c.sub||'').localeCompare(String(b.c.sub||'')));let did=false;
     for(const {c,t} of L){const u=DB.get('users',[]).find(u=>canAct(t,u));if(!u||lockHolder(c,t))continue;as(u);if(t.cs)lockTake(c,t,u);taskSubmit(c,t,u,JSON.parse(JSON.stringify(D[t.formId])));did=true;break;}
     if(did)continue;as(null);const now=Date.now()+YEAR;if(timersTick(now)+slaTick(now))continue;break;}
   return norm(casesAll());},[pid,DATA,NORM.toString(),YEAR,(P.find(p=>p.id===pid).idle)||[]]);
 await pg.evaluate(([f,u,r,p,d])=>{Store.forms=f;DB.set('users',u);DB.set('roles',r);DB.set('processes',p);DB.set('domains',d);},[forms,users,roles,P,domains]);
 // canAct از خود ربات: همان قاعده برای انتخاب کاربر
 const inBot=async(pid)=>{const T=await mk(),p=P.find(x=>x.id===pid),idle=p.idle||[];await T.startCase(p,users[0],'bale');const chan=new BOT.Chan(T,'bale',{token:'x'});chan.call=async()=>({});
   for(let g=0;g<60;g++){const L=T.src.cases().flatMap(c=>c.status!=='open'?[]:c.tasks.filter(t=>t.status==='open'&&!idle.includes(t.nodeId)).map(t=>({c,t}))).sort((a,b)=>a.c.no-b.c.no||String(a.c.sub||'').localeCompare(String(b.c.sub||'')));let did=false;
     for(const {c,t} of L){const u=users.find(u=>BOT.canAct(users,t,u));if(!u)continue;const f=T.getForm(t.formId);const before=JSON.stringify(T.src.cases());
       await chan.completeTask('b:1',u,c.id,t.id,J(DATA[t.formId]),f,null,null);if(JSON.stringify(T.src.cases())===before)continue;did=true;break;}
     if(did)continue;T._tried&&T._tried.clear();if(await T.tick(Date.now()+YEAR))continue;break;}
   return {T,n:NORM(T.src.cases())};};
 const bad=[];for(const p of P){const w=BOT.engUnsupported(p.nodes,p.edges,P);if(w){bad.push(p.id+' رد شد: '+w);continue;}
   const a=await inApp(p.id),{T,n:b}=await inBot(p.id),sa=JSON.stringify(a),sb=JSON.stringify(b),done=a.map(c=>c.st).join();
   if(sa!==sb){let i=0;while(sa[i]===sb[i])i++;bad.push(`${p.id}: …${sa.slice(Math.max(0,i-80),i+120)}\n      ربات: …${sb.slice(Math.max(0,i-80),i+120)}`);}
   ok(sa===sb,`${p.id}: پروندهٔ یکسان در برنامه و ربات (${a.length} پرونده، ${a.reduce((k,c)=>k+c.tasks.length,0)} وظیفه، ${done})`);
   const rs=new Set(T.src.recs.map(x=>x.r.id)),tk=T.src.cases().flatMap(c=>c.tasks.filter(t=>t.recordId&&t.formId));if(!tk.every(t=>rs.has(t.recordId)))ok(false,p.id+': رکورد وظیفه ذخیره نشده');}
 if(bad.length)console.log('   '+bad.join('\n   '));
 ok(new Set(P.flatMap(p=>p.nodes.map(n=>n.type))).size>=16,'همهٔ نوع گره‌ها جز سرویس آزموده شد');
 // ---- چیزهایی که سرور نمی‌بیند رد می‌شوند
 const U=(n,e)=>BOT.engUnsupported(...(({nodes,edges})=>[nodes,edges])(M('z',[n],chain('s',n.id,'e'),{}))),W=[U(T('a',{cs:'*گ'})),U({id:'a',type:'sigt',signal:'x',persist:true}),U({id:'a',type:'auto',calc:'فرایند.x = 1'}),U({id:'a',type:'other'})];ok(W.every(Boolean)&&!U({id:'a',type:'svc',url:'https://x'}),'دادهٔ مشترک، قفل سراسری و سیگنال ماندگار به برنامه سپرده می‌شود '+W.join(' | '));
 ok(/فرایند/.test(BOT.engUnsupported(M('z',[{id:'a',type:'call',proc:'q'}],chain('s','a','e')).nodes,[],[M('q',[{id:'a',type:'auto',calc:'فرایند.x = 1'}],chain('s','a','e'))])),'زیرفرایند هم بررسی می‌شود');
 // ---- دو کپی هم‌زمان: برنامه پروندهٔ خواهر را در فاصلهٔ خواندن و نوشتن تمام می‌کند
 {const T=await mk(),ch=new BOT.Chan(T,'bale',{token:'x'}),out=[];ch.call=async(m,b)=>{out.push(b.text||'');return {};};const fb=T.getForm('fb'),r=await T.startCase(P.find(p=>p.id==='split'),users[0],'bale');
  await ch.completeTask('b:1',users[0],r.c.id,r.c.tasks[0].id,J(DATA.fa),T.getForm('fa'),null,null);ok(/۳ کپی/.test(out.join()),'پیام تفکیک پرونده به کاربر');
  const kid=i=>T.src.cases().filter(c=>c.parentId).sort((a,b)=>a.sub<b.sub?-1:1)[i],go=i=>ch.completeTask('b:1',users[0],kid(i).id,kid(i).tasks.find(t=>t.status==='open').id,J(DATA.fb),fb,null,null);await go(0);await go(1);
  // پروندهٔ مادر درست پیش از نوشتن ربات در برنامه عوض می‌شود ⇒ نوشتن کپی سوم برگردانده و همه از نو انجام می‌شود
  const id=r.c.id;let hit=0;T.src.hook=(c,x)=>{if(x!==id)return;hit++;const v=T.src.R.get('cases/'+id);v.data.vars['یادداشت']='از برنامه';v.at=stamp();return 'done';};await go(2);const M0=T.src.cases().find(c=>c.id===id);
  ok(hit===1&&M0.status==='open'&&M0.vars['یادداشت']==='از برنامه'&&M0.tasks.filter(t=>t.label==='کار c').length===1&&T.src.cases().filter(c=>c.status==='merged').length===3,'تعارض روی یکی از چند پرونده: همه با هم برگشت و دوباره انجام شد');
  ok(new Set(T.src.recs.map(x=>x.r.id)).size===4,'تلاش دوباره رکورد تکراری نمی‌سازد');}
 // تجمیعی که کسی کاملش نکرده (دو دستگاه هم‌زمان) با بررسی دوره‌ای کامل می‌شود
 {const T=await mk(),r=await T.startCase(P.find(p=>p.id==='split'),users[0],'bale'),ch=new BOT.Chan(T,'bale',{token:'x'});ch.call=async()=>({});await ch.completeTask('b:1',users[0],r.c.id,r.c.tasks[0].id,J(DATA.fa),T.getForm('fa'),null,null);
  for(const v of T.src.R.values())if(v.coll==='cases'&&v.data.parentId){const c=v.data;c.tasks.forEach(t=>{if(t.status==='open'){t.status='done';t.doneBy={id:'u1',name:'علی'};}});c.status='joined';c.joinNode='y';c.joinScope='same';c.joinAt=Date.now()-6e5;v.at=stamp();}
  await T.tick();ok(T.src.cases().find(c=>c.id===r.c.id).status==='open','تجمیع رهاشده کامل می‌شود');}
 // ---- تایمر و مهلت روی سرور، با مهلت برای برنامهٔ باز و خواندن افزایشی
 {const T=await mk(),r=await T.startCase(P.find(p=>p.id==='timer'),users[0],'bale'),ch=new BOT.Chan(T,'bale',{token:'x'}),out=[];ch.call=async(m,b)=>{out.push(b.text||'');return {};};await ch.completeTask('b:1',users[0],r.c.id,r.c.tasks[0].id,J(DATA.fa),T.getForm('fa'),null,null);ok(/منتظر تایمر/.test(out.join()),'پیام انتظار تایمر');
  const C=()=>T.src.cases()[0],due=C().timers[0].due;T.src.full=0;const n0=await T.tick(due+3e4),st0=C().tasks.length,n1=await T.tick(due+1e5);ok(!n0&&st0===1&&n1===1&&C().tasks.some(t=>t.label==='کار b'&&t.status==='open')&&T.src.full===0,'تایمر پس از مهلت اجرا شد، بدون خواندن همهٔ پرونده‌ها');
  ok(T.sent.some(([i,x])=>i==='u1,u2'&&/کار تازه/.test(x)&&/کار b/.test(x)),'اعلان وظیفهٔ تازه به پیام‌رسان');T.sent.length=0;
  const b=()=>C().tasks.find(t=>t.label==='کار b');await T.tick(b().due+1e5);const w0=JSON.stringify(C());await T.tick(b().due+2e5);ok(b().remAt&&JSON.stringify(C())===w0&&T.sent.length===1&&/مهلت وظیفه گذشت/.test(T.sent[0][1]),'یادآوری دیرکرد فقط یک بار');
  await T.tick(b().due+36e5+1e5);ok(b().escalated&&b().roles[0]==='مدیر'&&T.sent.some(([i,x])=>/ارجاع/.test(x)&&i==='u3,u4'),'ارجاع به نقش بالاتر');
  // تایمری که برنامه خودش اجرا کرده دوباره اجرا نمی‌شود
  const T2=await mk(),r2=await T2.startCase(P.find(p=>p.id==='evgw'),users[0],'bale');ok((await T2.tick(Date.now()+1e9))===0,'پرونده بدون سررسید دست نمی‌خورد');}
 // ---- شروع زمان‌بندی‌شده (1.143.0): برنامه و ربات همان شناسه را می‌سازند
 {const T=await mk(),p={...P.find(p=>p.id==='and'),sched:{on:true,freq:'daily',hour:8,tz:210,from:0}};await T.src.putRow('processes',p.id,p);await T.refresh(true);const now=Date.UTC(2026,0,10,6,0,0),a=await T.tick(now),b1=await T.tick(now+6e4),L=T.src.cases();
  const idA=await pg.evaluate(([p,now])=>procSchedNext(p,[],now).id,[p,now-9e4]);ok(a===1&&b1===0&&L.length===1&&L[0].id===idA&&L[0].startedBy.name==='زمان‌بندی'&&T.sent.length===1,'ربات پروندهٔ زمان‌بندی‌شده را یک بار با همان شناسهٔ برنامه می‌سازد و خبر می‌دهد');
  const T2=await mk();await T2.src.putRow('processes',p.id,p);await T2.src.putRow('cases',idA,L[0]);await T2.refresh(true);ok(await T2.tick(now)===0&&T2.src.cases().length===1,'اگر برنامه زودتر ساخته باشد ربات دوباره نمی‌سازد');}
 // ---- بخش بحرانی: قفل با آغاز پر کردن فرم گرفته می‌شود
 {const T=await mk(),ch=new BOT.Chan(T,'bale',{token:'x'}),out=[];ch.call=async(m,b)=>{out.push(b.text||'');return {};};const r=await T.startCase(P.find(p=>p.id==='and'),users[0],'bale');await ch.completeTask('b:1',users[0],r.c.id,r.c.tasks[0].id,J(DATA.fa),T.getForm('fa'),null,null);
  const [t1,t2]=T.src.cases()[0].tasks.filter(t=>t.status==='open');await ch.startTask('b:1',users[0],r.c.id,t1.id);out.length=0;await ch.startTask('b:2',users[1],r.c.id,t2.id);ok(/در حال انجام است/.test(out.join()),'وظیفهٔ هم‌گروه تا پایان دیگری شروع نمی‌شود');out.length=0;
  await ch.completeTask('b:2',users[1],r.c.id,t2.id,J(DATA.fb),T.getForm('fb'),null,null);ok(/در حال انجام است/.test(out.join())&&T.src.cases()[0].tasks.find(t=>t.id===t2.id).status==='open','و ثبت هم نمی‌شود');
  await ch.completeTask('b:1',users[0],r.c.id,t1.id,J(DATA.fb),T.getForm('fb'),null,null);await ch.completeTask('b:2',users[1],r.c.id,t2.id,J(DATA.fb),T.getForm('fb'),null,null);ok(T.src.cases()[0].status==='completed','پس از آزاد شدن قفل ادامه می‌یابد');}
 // ---- قلم جاری وظیفهٔ چندگانه در گفتگو
 {const T=await mk(),ch=new BOT.Chan(T,'bale',{token:'x'}),out=[];ch.call=async(m,b)=>{out.push(b.text||'');return {};};const r=await T.startCase(P.find(p=>p.id==='mipar'),users[0],'bale');await ch.completeTask('b:1',users[0],r.c.id,r.c.tasks[0].id,J(DATA.fa),T.getForm('fa'),null,null);
  const t=T.src.cases()[0].tasks.filter(t=>t.status==='open')[1];out.length=0;await ch.startTask('b:1',users[0],r.c.id,t.id);ok(/نام قلم: صندلی/.test(out.join())&&/شمارهٔ نمونه: ۲/.test(out.join()),'قلم جاری به کاربر نشان داده می‌شود '+out[0].replace(/\n/g,' / ').slice(0,160));}
 ok(!errs.length,'بدون خطای صفحه '+errs.slice(0,2));await br.close();process.exit(process.exitCode||0);
})().catch(e=>{console.error('FAIL',e);process.exit(1);});
