// دامنهٔ داده (1.25.0؛ workflowpatterns.com): WDP-3 دادهٔ محلی زیرفرایند، WDP-6 دادهٔ پوشه، WDP-7 دادهٔ فرایند، WDP-31 قفل سراسری
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.xml':'application/xml'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:950}});
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});});await pg.reload();await pg.waitForTimeout(500);
 await pg.evaluate(()=>{
   DB.set('roles',[{id:'r1',name:'کارشناس',perms:['records','process']}]);DB.set('users',[{id:'u1',name:'علی',username:'a',roles:['کارشناس'],active:true},{id:'u2',name:'رضا',username:'r',roles:['کارشناس'],active:true}]);
   Store.forms=[...Store.forms,{id:'fn',title:'یادداشت',fields:[{id:'y',label:'یادداشت',type:'text'}]},{id:'fp',title:'ثبت',fields:[{id:'l',label:'فرایند.آخرین',type:'text'}]}];
   const T=(id,label,fm='fn',x={})=>({id,type:'task',label,formId:fm,roles:['کارشناس'],...x}),E=(a)=>a.map((x,i)=>({id:'e'+i,from:x[0],to:x[1],...(x[2]!=null?{label:x[2]}:{})}));
   const P=(id,nodes,edges)=>({id,name:id,status:'active',version:1,xml:blankXml(id,'x'),nodes,edges:E(edges)});
   const sc=[{id:'sb',name:'بررسی محرمانه',local:['یادداشت']}];
   DB.set('processes',[
     P('pd',[{id:'s',type:'start'},{id:'a',type:'auto',label:'شماره‌گذاری',calc:'فرایند.شمارنده = {فرایند.شمارنده} + 1\nشماره = {فرایند.شمارنده}'},T('t','ثبت','fp'),{id:'e',type:'end'}],[['s','a'],['a','t'],['t','e']]),
     P('fd',[{id:'s',type:'start'},{id:'a',type:'auto',label:'بودجه',calc:'پوشه.بودجه = {پوشه.بودجه} + 100'},{id:'x',type:'xor'},T('hi','بیش'),T('lo','کم'),{id:'e',type:'end'}],[['s','a'],['a','x'],['x','hi','پوشه.بودجه > 150'],['x','lo',''],['hi','e'],['lo','e']]),
     P('sd',[{id:'s',type:'start'},T('t1','پیش'),T('ta','داوری',  'fn',{scopes:sc}),T('tb','نظر نهایی','fn',{scopes:sc}),T('t3','پس'),{id:'e',type:'end'}],[['s','t1'],['t1','ta'],['ta','tb'],['tb','t3'],['t3','e']]),
     P('gl',[{id:'s',type:'start'},T('t','ویرایش بودجه','fn',{cs:'*بودجه'}),{id:'e',type:'end'}],[['s','t'],['t','e']])]);});
 const st=(pid,vars)=>pg.evaluate(([pid,vars])=>startCase(DB.get('processes',[]).find(p=>p.id===pid),userById('u1'),{vars}).id,[pid,vars||{}]);
 const C=id=>pg.evaluate(id=>JSON.parse(JSON.stringify(casesAll().find(x=>x.id===id))),id);
 const doT=(cid,label,data)=>pg.evaluate(([cid,label,data])=>{const c=casesAll().find(x=>x.id===cid);const t=c.tasks.find(t=>t.status==='open'&&t.label===label);if(!t)return false;completeTask(c,t,userById('u1'),data);return true;},[cid,label,data]);
 const PD=()=>pg.evaluate(()=>DB.get('pdata',{}));
 const open=(c,l)=>c.tasks.filter(t=>t.status==='open'&&t.label===l).length;
 // WDP-7
 const a1=await st('pd'),a2=await st('pd');let c1=await C(a1),c2=await C(a2),pd=await PD();
 ok(c1.vars['شماره']==1&&c2.vars['شماره']==2&&pd.pd.vars['شمارنده']==2&&!('فرایند.شمارنده' in c1.vars),'process data shared by all cases of the process (WDP-7)');
 await doT(a1,'ثبت',{l:'از پرونده ۱'});pd=await PD();c1=await C(a1);ok(pd.pd.vars['آخرین']==='از پرونده ۱'&&!('فرایند.آخرین' in c1.vars),'user task form writes process data');
 // WDP-6
 const f1=await st('fd',{'پوشه':'الف'}),f2=await st('fd',{'پوشه':'الف'}),f3=await st('fd',{'پوشه':'ب'});pd=await PD();
 const [x1,x2,x3]=[await C(f1),await C(f2),await C(f3)];
 ok(pd.fd.folders['الف']['بودجه']==200&&pd.fd.folders['ب']['بودجه']==100,'folder data shared only by cases in the same folder (WDP-6)');
 ok(open(x1,'کم')&&open(x2,'بیش')&&open(x3,'کم'),'conditions read folder data');
 // WDP-3
 const s1=await st('sd');await doT(s1,'پیش',{y:'بیرون'});let s=await C(s1);
 ok(!('یادداشت' in s.vars)&&open(s,'داوری'),'entering the subprocess hides the outer value of a local variable (WDP-3)');
 await doT(s1,'داوری',{y:'داخل'});s=await C(s1);ok(s.vars['یادداشت']==='داخل'&&open(s,'نظر نهایی'),'local value visible inside the subprocess');
 await doT(s1,'نظر نهایی',{y:'داخل ۲'});s=await C(s1);ok(s.vars['یادداشت']==='بیرون'&&open(s,'پس')&&!Object.keys(s.sc||{}).length,'leaving restores the outer value');
 const fg=await pg.evaluate(()=>flattenGraph({nodes:[{id:'s',type:'start'},{id:'sb',type:'sub',label:'ب',local:['x']},{id:'is',type:'start',parent:'sb'},{id:'it',type:'task',parent:'sb',label:'د'},{id:'ie',type:'end',parent:'sb'},{id:'e',type:'end'}],
   edges:[{id:'1',from:'s',to:'sb'},{id:'2',from:'sb',to:'e'},{id:'3',from:'is',to:'it',parent:'sb'},{id:'4',from:'it',to:'ie',parent:'sb'}]}).nodes.find(n=>n.id==='it'));
 ok(fg&&fg.scopes&&fg.scopes[0].local[0]==='x','subprocess local data is carried onto its steps when flattened');
 // WDP-31
 const g1=await st('gl'),g2=await st('gl');
 const r=await pg.evaluate(([a,b])=>{const c1=casesAll().find(x=>x.id===a),c2=casesAll().find(x=>x.id===b),t1=c1.tasks[0],t2=c2.tasks[0];
   const x=lockTake(c1,t1,userById('u1')),y=!lockTake(c2,t2,userById('u2')),hold=lockHolder(c2,t2)&&lockHolder(c2,t2).id===t1.id;lockFree(c1,t1);const z=lockTake(c2,t2,userById('u2'));return {x,y,hold,z};},[g1,g2]);
 ok(r.x&&r.y&&r.hold&&r.z,'global critical section (*name) locks across cases until released (WDP-31)');
 await pg.evaluate(id=>{location.hash='#/task/'+id+'/'+casesAll().find(x=>x.id===id).tasks[0].id;},g1);await pg.waitForTimeout(800);
 ok(/رضا/.test(await pg.textContent('#app')),'task page in the other case shows who holds the shared lock');
 // صفحهٔ پرونده
 await pg.evaluate(id=>{location.hash='#/case/'+id;},a1);await pg.waitForTimeout(800);ok(/فرایند\.شمارنده/.test(await pg.textContent('#app')),'case page shows process data');
 console.log('errs',errs);ok(!errs.length,'no page errors');await b.close();app.close();})();
