// ادغام تغییرهای هم‌زمان پروندهٔ فرایند میان دو دستگاه (1.139.0)
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..');
const DB=new Map();let tick=0,hook=null,svc=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
const jb=v=>Array.isArray(v)?v.map(jb):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort((a,b)=>a.length-b.length||(a<b?-1:1)).map(k=>[k,jb(v[k])])):v;
const app=http.createServer((q,r)=>{const u=new URL(q.url,'http://x');
  if(u.pathname==='/svc'){svc++;r.writeHead(200,{'content-type':'application/json'});return r.end(JSON.stringify({'کد':'k'+svc}));}
  if(u.pathname==='/rest/v1/fb_items'){
    if(q.method==='GET'){const since=(u.searchParams.get('updated_at')||'gte.1970').slice(4),off=+u.searchParams.get('offset')||0;
      const rows=[...DB.values()].filter(x=>x.updated_at>=since).sort((a,b)=>a.updated_at<b.updated_at?-1:1).slice(off,off+1000);r.writeHead(200,{'content-type':'application/json'});return r.end(JSON.stringify(rows));}
    let body='';q.on('data',d=>body+=d);q.on('end',async()=>{if(hook){const f=hook;hook=null;await f();}JSON.parse(body).forEach(x=>DB.set(x.coll+'/'+x.id,{...x,data:jb(x.data),updated_at:new Date(Date.now()+(tick++%900)/1000).toISOString()}));r.writeHead(201);r.end();});return;}
  let p=decodeURIComponent(u.pathname);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.css':'text/css','.html':'text/html'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
(async()=>{await new Promise(r=>app.listen(0,r));const base=`http://localhost:${app.address().port}`,b=await chromium.launch(),errs=[];
 const dev=async name=>{const pg=await(await b.newContext({serviceWorkers:'block'})).newPage();pg.on('pageerror',e=>errs.push(name+': '+e));
   await pg.goto(base+'/');await pg.waitForFunction(()=>KV_READY);await pg.evaluate(u=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});sbSet({url:u,anon:'x',session:{access_token:'t',refresh_token:'r',expires_at:Date.now()+864e5,email:'a@b.c'},on:true});},base);
   await pg.waitForTimeout(400);await pg.reload();await pg.waitForFunction(()=>KV_READY);await pg.waitForTimeout(300);
   await pg.evaluate(()=>{const o=sbSync;sbSync=(x={})=>x.why==='t'?o(x):Promise.resolve({});window.NOTES=[];taskNotify=(c,t,k)=>{NOTES.push(k+':'+t.label);};timersRun=()=>{};svcResume=()=>{};});return pg;};
 const sync=pg=>pg.evaluate(async()=>{for(let i=0;i<50&&sbBusy;i++)await sbBusy.catch(()=>{});clearTimeout(sbTimer);sbAgain=false;return sbSync({why:'t'}).then(x=>x,e=>({err:e.message}));});
 const A=await dev('A'),B=await dev('B');const all=async()=>{await sync(A);await sync(B);await sync(A);await sync(B);};
 await sync(A);
 await A.evaluate(()=>{
   DB.set('roles',[...DB.get('roles',[]).filter(r=>r.name!=='کارشناس'),{id:'r1',name:'کارشناس',perms:['records']}]);DB.set('users',[...DB.get('users',[]),...[['u1','علی'],['u2','سارا'],['u3','رضا']].map(([id,name])=>({id,name,username:id,roles:['کارشناس'],active:true}))]);
   const F=(id,l)=>({id,title:'فرم '+l,fields:[{id:'v',label:l,type:'text'}]});Store.forms=[...Store.forms,F('f1','نظر یک'),F('f2','نظر دو'),F('f3','نتیجه'),{id:'fs',title:'قلم',fields:[{id:'n',type:'text',label:'نام'}]},{id:'fl',title:'سفارش',fields:[{id:'l',type:'subform',subformId:'fs',multiple:true,label:'اقلام'}]}];
   const T=(id,label,formId,o)=>({id,type:'task',label,formId,roles:['کارشناس'],...o}),E=(...a)=>a.map(([from,to,label],i)=>({id:'e'+i,from,to,...(label?{label}:{})})),P=(id,nodes,edges)=>({id,name:id,status:'active',version:1,xml:blankXml(id,'x'),nodes:[{id:'s',type:'start'},...nodes,{id:'e',type:'end'}],edges});
   DB.set('processes',[...DB.get('processes',[]),
     P('par',[{id:'g1',type:'and'},T('a','الف','f1'),T('b','ب','f2'),{id:'g2',type:'and'},T('c','جمع‌بندی','f3')],E(['s','g1'],['g1','a'],['g1','b'],['a','g2'],['b','g2'],['g2','c'],['c','e'])),
     P('seq',[T('a','الف','f1'),T('b','ب','f2'),T('c','ج','f3')],E(['s','a'],['a','b'],['b','c'],['c','e'])),
     P('need',[T('a','رأی','f1',{need:2}),T('c','ج','f3')],E(['s','a'],['a','c'],['c','e'])),
     P('svc',[{id:'g1',type:'and'},T('a','الف','f1'),T('b','ب','f2'),{id:'w',type:'svc',label:'کد',method:'GET',url:location.origin+'/svc'},{id:'g2',type:'and'},T('c','ج','f3')],E(['s','g1'],['g1','a'],['g1','b'],['a','w'],['w','g2'],['b','g2'],['g2','c'],['c','e'])),
     P('call',[{id:'g1',type:'and'},T('a','الف','f1'),T('b','ب','f2'),{id:'k',type:'call',label:'زیر',proc:'seq'},{id:'g2',type:'and'},T('c','ج','f3')],E(['s','g1'],['g1','a'],['g1','b'],['a','k'],['k','g2'],['b','g2'],['g2','c'],['c','e'])),
     P('mi',[T('a','نمونه','f1',{mi:{src:'count',count:3,until:'all'}}),T('c','ج','f3')],E(['s','a'],['a','c'],['c','e'])),
     P('dc',[{id:'g1',type:'evgw'},T('a','الف','f1'),T('b','ب','f2')],E(['s','g1'],['g1','a'],['g1','b'],['a','e'],['b','e'])),
     P('split',[T('a','الف','fl'),{id:'d',type:'dsplit',field:'اقلام'},T('b','هر قلم','f2'),{id:'j',type:'djoin',scope:'same'},T('c','ج','f3')],E(['s','a'],['a','d'],['d','b'],['b','j'],['j','c'],['c','e']))]);});
 await all();
 const start=async p=>{const id=await A.evaluate(p=>startCase(DB.get('processes',[]).find(x=>x.id===p),userById('u1')).id,p);await sync(A);await sync(B);return id;};
 const C=(pg,id)=>pg.evaluate(id=>JSON.parse(JSON.stringify(casesAll().find(c=>c.id===id)||null)),id);
 const act=(pg,id,node,u,v)=>pg.evaluate(([id,node,u,v])=>{const c=casesAll().find(x=>x.id===id),t=c.tasks.find(x=>x.status==='open'&&(x.nodeId===node||x.id===node));if(!t)return 'no';taskSubmit(c,t,userById(u),typeof v==='object'?v:{v});return t.id;},[id,node,u,v]);
 const st=c=>c.tasks.filter(t=>!t.auto).map(t=>t.nodeId+':'+t.status).sort().join(' ');
 const same=async id=>{const f=id=>sbCanon(casesAll().find(c=>c.id===id));return await A.evaluate(f,id)===await B.evaluate(f,id);};
 const recs=(pg,f)=>pg.evaluate(f=>recordsOf(f).length,f);
 // ۱) دو شاخهٔ موازی
 let id=await start('par');await act(A,id,'a','u1','یک');await act(B,id,'b','u2','دو');await sync(A);await B.evaluate(()=>NOTES.length=0);let r=await sync(B);await all();let c=await C(B,id);console.log(JSON.stringify(r),st(c));
 ok(st(c)==='a:done b:done c:open','parallel branches done on two devices: both kept and the join continues');ok(c.vars['نظر یک']==='یک'&&c.vars['نظر دو']==='دو','data of both tasks in the case');ok(await same(id),'devices converge');
 ok(c.tasks.find(t=>t.nodeId==='a').doneBy.id==='u1'&&c.tasks.find(t=>t.nodeId==='b').doneBy.id==='u2','each task keeps its own performer');ok(await recs(A,'f1')===1&&await recs(A,'f2')===1&&await recs(B,'f2')===1,'no duplicate records');
 ok((await B.evaluate(()=>NOTES)).join()==='new:جمع‌بندی','only the really new task is announced');ok(new Set(c.history.map(e=>e.t+e.text+e.by)).size===c.history.length&&c.history.some(e=>/ادغام شد/.test(e.text)),'history merged without duplicates');
 r=await sync(B);ok(!r.pushed&&!r.pulled,'stable after merge');await act(A,id,'c','u1','پ');await all();ok((await C(B,id)).status==='completed','case completes');
 // ۲) چند گام آفلاین در برابر برداشتن وظیفه
 id=await start('seq');await act(B,id,'a','u2','۱');await act(B,id,'b','u2','۲');await A.evaluate(id=>{const c=casesAll().find(x=>x.id===id),t=c.tasks[0];t.assignee='u1';caseLog(c,'برداشت');saveCase(c);},id);await sync(A);const T=(await C(B,id)).tasks.find(t=>t.nodeId==='c').id;await sync(B);await all();c=await C(A,id);
 ok(st(c)==='a:done b:done c:open'&&c.tasks.find(t=>t.nodeId==='c').id===T&&c.tasks.length===3,'several offline steps replayed with the same task ids');
 // ۳) انجام یک وظیفه توسط دو نفر
 id=await start('seq');await act(A,id,'a','u1','از الف');await act(B,id,'a','u2','از ب');await sync(A);await sync(B);await all();c=await C(B,id);ok(st(c)==='a:done b:open'&&c.vars['نظر یک']==='از الف'&&c.tasks[0].doneBy.id==='u1','same task done twice: the first one stays, one next task');ok(c.history.some(e=>/دو بار انجام شد/.test(e.text))&&await same(id),'noted in the history');
 // ۴) ویژگی‌های متفاوت وظیفه
 id=await start('par');await A.evaluate(id=>{const c=casesAll().find(x=>x.id===id);taskAssignTo(c,c.tasks.find(t=>t.nodeId==='a'),null,userById('u3'));},id);await B.evaluate(id=>{const c=casesAll().find(x=>x.id===id);taskDraft(c,c.tasks.find(t=>t.nodeId==='a'),{v:'پیش'});taskAssignTo(c,c.tasks.find(t=>t.nodeId==='b'),null,userById('u2'));},id);await sync(A);await sync(B);await all();c=await C(A,id);
 {const a=c.tasks.find(t=>t.nodeId==='a'),x=c.tasks.find(t=>t.nodeId==='b');ok(a.assignee==='u3'&&a.draft.data.v==='پیش'&&x.assignee==='u2','assignments and draft of both devices kept');}
 await A.evaluate(id=>{const c=casesAll().find(x=>x.id===id);taskAssignTo(c,c.tasks.find(t=>t.nodeId==='a'),null,null);},id);await act(B,id,'b','u2','د');await sync(A);await sync(B);await all();c=await C(B,id);ok(!c.tasks.find(t=>t.nodeId==='a').assignee&&c.tasks.find(t=>t.nodeId==='b').status==='done','release to the shared pool is not undone by the other device');
 // ۵) لغو در برابر انجام
 id=await start('par');await A.evaluate(id=>caseCancel(id,userById('u1')),id);await act(B,id,'b','u2','د');await sync(A);await sync(B);await all();c=await C(A,id);ok(c.status==='cancelled'&&await same(id),'cancelled case stays cancelled');
 id=await start('par');await act(A,id,'a','u1','د');await B.evaluate(id=>caseCancel(id,userById('u1')),id);await sync(A);await sync(B);await all();c=await C(A,id);ok(c.status==='cancelled'&&c.tasks.find(t=>t.nodeId==='a').status==='done','cancel on the second device keeps the finished task');
 // ۶) سهم چندنفره
 id=await start('need');await act(A,id,'a','u1','آری');await act(B,id,'a','u2','نه');await sync(A);await sync(B);await all();c=await C(A,id);ok(st(c)==='a:done c:open'&&c.tasks[0].subs.length===2&&c.vars['نظر یک'].length===2,'two shares of one task reach the needed number');
 // ۷) سرویس: دوباره فراخوانی نمی‌شود
 id=await start('svc');svc=0;await act(B,id,'a','u1','۱');await B.waitForFunction(id=>casesAll().find(c=>c.id===id).vars['کد'],id);await act(A,id,'b','u2','۲');await sync(A);await sync(B);await B.waitForTimeout(300);await all();c=await C(A,id);ok(svc===1&&c.vars['کد']==='k1'&&st(c)==='a:done b:done c:open'&&!(c.svcs||[]).length,'service answer reused, not called again');
 // ۸) زیرپرونده دوباره ساخته نمی‌شود
 id=await start('call');await act(B,id,'a','u1','۱');await act(A,id,'b','u2','۲');await sync(A);await sync(B);await all();c=await C(A,id);const kids=async pg=>pg.evaluate(id=>casesAll().filter(x=>x.callParent&&x.callParent.case===id).map(x=>x.id),id);let K=await kids(A);ok(K.length===1&&c.calls.length===1&&c.calls[0].child===K[0],'one sub-case only');
 for(const n of ['a','b','c'])await act(A,K[0],n,'u1','x');await all();c=await C(B,id);ok(c.tasks.some(t=>t.nodeId==='c'&&t.status==='open'),'parent continues after the sub-case');
 // ۹) وظیفهٔ چندگانه
 id=await start('mi');const ts=(await C(A,id)).tasks.map(t=>t.id);await act(A,id,ts[0],'u1','الف');await act(B,id,ts[1],'u2','ب');await act(B,id,ts[2],'u2','پ');await sync(A);await sync(B);await all();c=await C(A,id);ok(c.tasks.filter(t=>t.nodeId==='a'&&t.status==='done').length===3&&c.tasks.filter(t=>t.nodeId==='c').length===1&&c.vars['نظر یک'].length===3,'instances done on two devices all counted');
 // ۱۰) انتخاب معوق
 id=await start('dc');await act(A,id,'a','u1','۱');await act(B,id,'b','u2','۲');await sync(A);await sync(B);await all();c=await C(B,id);ok(c.status==='completed'&&c.tasks.filter(t=>t.status==='done').length===1&&c.history.some(e=>/مسیر آن در پرونده بسته/.test(e.text)),'deferred choice: only the first option wins, the other is noted');
 // ۱۱) بازنویسی در لحظهٔ ارسال
 id=await start('par');await act(A,id,'a','u1','یک');await act(B,id,'b','u2','دو');hook=async()=>{await sync(B);};await sync(A);ok(DB.get('cases/'+id).data.tasks.find(t=>t.nodeId==='b').status==='open','race: A overwrote B on the server');await sync(B);await all();c=await C(A,id);ok(st(c)==='a:done b:done c:open'&&await same(id),'overwritten task is brought back');
 // ۱۲) کپی‌های تفکیک‌شده که روی دو دستگاه تمام می‌شوند
 id=await start('split');await act(A,id,'a','u1',{l:[{n:'یک'},{n:'دو'}]});await all();const cs=await A.evaluate(id=>casesAll().filter(c=>c.parentId===id).map(c=>c.id),id);await act(A,cs[0],'b','u1','۱');await act(B,cs[1],'b','u2','۲');await all();
 ok((await C(A,id)).status==='split','nobody saw both copies arrive');await A.evaluate(()=>{caseSweep();return caseSweep(Date.now()+60000);});await B.evaluate(()=>{caseSweep();return caseSweep(Date.now()+60000);});await all();c=await C(A,id);ok(c.status==='open'&&c.tasks.filter(t=>t.nodeId==='c'&&t.status==='open').length===1&&await same(id),'waiting parent is continued once, even when both devices do it');
 ok((await A.evaluate(()=>Object.keys(cbLoad()).length))>0&&await A.evaluate(()=>!sbLocal().has('casebase')),'open-case summary stays on the device');
 ok(!errs.length,'no page errors '+errs.join('|'));await b.close();app.close();})();
