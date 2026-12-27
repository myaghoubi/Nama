// 1.123.0: وظایف چندگانهٔ موازی و ترتیبی (Multi-Instance) در موتور فرایند
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..');
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.svg':'image/svg+xml','.png':'image/png'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:950}});await ctx.route('**/fonts.googleapis.com/**',r=>r.abort());await ctx.addInitScript(()=>{try{localStorage.setItem('fb.sample','1');}catch{}});
 const pg=await ctx.newPage(),errs=[],J=(f,a)=>pg.evaluate(f,a);pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await J(()=>{DB.set('auth',{on:false});});await pg.reload();await pg.waitForTimeout(500);
 await J(()=>{
  DB.set('roles',[{id:'r1',name:'داور',perms:['records']}]);DB.set('users',['علی','بهار','پویا'].map((n,i)=>({id:'u'+(i+1),name:n,username:'u'+i,roles:['داور'],active:true})));
  Store.forms=[{id:'fl',title:'قلم',fields:[{id:'nm',label:'نام قلم',type:'text'},{id:'q',label:'مقدار',type:'number'}]},
   {id:'fo',title:'سفارش',fields:[{id:'it',label:'اقلام',type:'subform',subformId:'fl',multiple:true},{id:'n',label:'تعداد داور',type:'number'},{id:'us',label:'اعضا',type:'user',multiple:true}]},
   {id:'fc',title:'نظر',fields:[{id:'k',label:'رأی',type:'radio',options:['موافق','مخالف']},{id:'s',label:'امتیاز',type:'number'},{id:'nm',label:'نام قلم',type:'text'}]}];
  window.PP={};window.mk=(id,mi,x={})=>{const n={id:'t1',type:'task',label:'داوری',formId:'fc',roles:['داور'],mi,...(x.node||{})};
   DB.set('processes',[...DB.get('processes',[]).filter(p=>p.id!==id),{id,name:id,status:'active',version:1,xml:blankXml(id,'x'),nodes:[{id:'s',type:'start'},{id:'t0',type:'task',label:'ثبت',formId:'fo',roles:['داور']},n,{id:'t2',type:'task',label:'بعدی',formId:'fc',roles:['داور']},{id:'e',type:'end'},...(x.nodes||[])],
    edges:[{id:'1',from:'s',to:'t0'},{id:'2',from:'t0',to:'t1'},{id:'3',from:'t1',to:'t2'},{id:'4',from:'t2',to:'e'},...(x.edges||[])]}]);};
  window.go=(id,d)=>{const c=startCase(DB.get('processes',[]).find(p=>p.id===id),userById('u1'));completeTask(c,c.tasks[0],userById('u1'),d||{});return c.id;};
  window.C=id=>casesAll().find(x=>x.id===id);window.op=id=>C(id).tasks.filter(t=>t.status==='open');
  window.doT=(id,i,d,how)=>{const c=C(id),t=c.tasks.filter(t=>t.status==='open')[i];how?how(c,t):completeTask(c,t,userById('u2'),d||{});};});
 // موازی، تعداد ثابت
 let r=await J(()=>{mk('p1',{seq:false,src:'count',count:3});const id=go('p1');const a=op(id).map(t=>t.label);doT(id,0,{k:'موافق',s:5});doT(id,0,{k:'مخالف',s:3});const mid=op(id).length,st=C(id).tasks.some(t=>t.nodeId==='t2');doT(id,0,{k:'موافق',s:4});const v=C(id).vars;return {a,mid,st,open:op(id).map(t=>t.nodeId),v,mi:C(id).mi};});
 ok(r.a.length===3&&/۱ از ۳/.test(r.a[0]),'سه نمونهٔ هم‌زمان '+r.a.join('|'));ok(r.mid===1&&!r.st,'تا پایان همهٔ نمونه‌ها ادامه نمی‌دهد');ok(r.open.join()==='t2'&&!Object.keys(r.mi).length,'مسیر بعد فقط یک بار طی می‌شود');
 ok(r.v['تعداد موافق در رأی']===2&&r.v['مجموع امتیاز']===12&&r.v['میانگین امتیاز']===4&&r.v['رأی'].join()==='موافق,مخالف,موافق','نتایج جمع می‌شوند '+JSON.stringify(r.v));
 // ترتیبی روی زیرفرم
 r=await J(()=>{mk('p2',{seq:true,src:'field',field:'اقلام'},{node:{pre:'شمارهٔ نمونه >= 1',prefill:true}});const id=go('p2',{it:[{nm:'میز',q:2},{nm:'صندلی',q:8}]});const o=[],step=()=>o.push(op(id).map(t=>t.label+(t.wait?'!':'')).join(','));step();const mv=miCaseVars(C(id),op(id)[0])['نام قلم'];doT(id,0,{k:'موافق'});step();const mv2=miCaseVars(C(id),op(id)[0])['نام قلم'];doT(id,0,{k:'موافق'});step();return {o,mv,mv2,v:C(id).vars};});
 ok(r.o.length===3&&!r.o[0].includes(',')&&/۱ از ۲/.test(r.o[0])&&/۲ از ۲/.test(r.o[1])&&r.o[2]==='بعدی','ترتیبی: یکی پس از دیگری '+JSON.stringify(r.o));ok(r.mv==='میز'&&r.mv2==='صندلی'&&!('نام قلم' in r.v)&&r.v['اقلام'].length===2,'فیلدهای قلم جاری فقط برای همان نمونه');ok(r.v['رأی']==='موافق','مقدار یکسان ساده می‌ماند');
 // عدد، صفر، کاربران
 r=await J(()=>{mk('p3',{seq:false,src:'field',field:'تعداد داور'});const a=go('p3',{n:4}),z=go('p3',{n:0});mk('p4',{seq:false,src:'users'});const u=go('p4');mk('p5',{seq:false,src:'field',field:'اعضا'});const w=go('p5',{us:['u1','u3']});return {a:op(a).length,z:op(z).map(t=>t.nodeId).join(),u:op(u).map(t=>t.assignee).join(),w:op(w).map(t=>t.assignee).join()};});
 ok(r.a===4,'فیلد عددی = تعداد');ok(r.z==='t2','صفر نمونه ⇒ عبور');ok(r.u==='u1,u2,u3','هر کاندیدا یک نمونه');ok(r.w==='u1,u3','هر کاربر انتخاب‌شده یک نمونه');
 // تکمیل زودهنگام
 r=await J(()=>{mk('p6',{seq:false,src:'count',count:5,until:'n',need:2});const id=go('p6');doT(id,0,{k:'موافق'});doT(id,0,{k:'موافق'});mk('p7',{seq:true,src:'count',count:5,until:'cond',cond:'تعداد مخالف در رأی >= 1'});const q=go('p7');doT(q,0,{k:'موافق'});const m=op(q)[0].nodeId;doT(q,0,{k:'مخالف'});return {o:op(id).map(t=>t.nodeId).join(),x:C(id).tasks.filter(t=>t.status==='cancelled').length,m,q:op(q).map(t=>t.nodeId).join(),n:C(q).tasks.length};});
 ok(r.o==='t2'&&r.x===3,'پس از ۲ نمونه بقیه لغو');ok(r.m==='t1'&&r.q==='t2'&&r.n===4,'شرط تکمیل در ترتیبی');
 // رد، لغو، ویرایش دوباره
 r=await J(()=>{const u=userById('u1');const id=go('p1');doT(id,0,null,(c,t)=>taskSkip(c,t,u));doT(id,0,null,(c,t)=>taskCancel(c,t,u));doT(id,0,{k:'مخالف',s:1});const a=op(id).map(t=>t.nodeId).join();const c=C(id),t=c.tasks.find(x=>x.nodeId==='t1'&&x.status==='done');taskRedo(c,t,u,{k:'موافق',s:9});const v=C(id).vars;const z=go('p1');for(let i=0;i<3;i++)doT(z,0,null,(c,t)=>taskCancel(c,t,u));return {a,k:v['رأی'],n:v['تعداد موافق در رأی'],s:v['مجموع امتیاز'],z:C(z).status};});
 ok(r.a==='t2','رد و لغو نمونه‌ها شمرده می‌شوند');ok(r.k==='موافق'&&r.n===1&&r.s===9,'ویرایش دوباره نتایج را به‌روز می‌کند');ok(r.z==='completed','لغو همه ⇒ پایان مسیر');
 // تایمر مرزی برای کل فعالیت
 r=await J(()=>{const T=c=>({nodes:[{id:'b',type:'boundary',host:'t1',dur:10,cancel:c,label:'مهلت'}],edges:[{id:'9',from:'b',to:'t2'}]});mk('p8',{seq:false,src:'count',count:3},T(true));const id=go('p8'),n=C(id).timers.length;doT(id,0,{k:'موافق'});timersTick(Date.now()+11*6e4);mk('p9',{seq:true,src:'count',count:2},T(true));const q=go('p9');doT(q,0,{});doT(q,0,{});return {n,o:op(id).map(t=>t.nodeId).join(),x:C(id).tasks.filter(t=>t.status==='cancelled').length,q:C(q).timers.length,mi:Object.keys(C(id).mi).length};});
 ok(r.n===1&&r.o==='t2'&&r.x===2&&!r.mi,'یک مهلت برای کل نمونه‌ها '+JSON.stringify(r));ok(r.q===0,'با پایان عادی تایمر برداشته می‌شود');
 // انتخاب معوق: خواهر و برادرهای یک گروه همدیگر را لغو نمی‌کنند
 r=await J(()=>{const N=[{id:'s',type:'start'},{id:'g',type:'evgw'},{id:'t1',type:'task',label:'داوری',formId:'fc',roles:['داور'],mi:{seq:false,src:'count',count:2}},{id:'t3',type:'task',label:'انصراف',formId:'fc',roles:['داور']},{id:'e',type:'end'}],E=[['s','g'],['g','t1'],['g','t3'],['t1','e'],['t3','e']].map(([f,t],i)=>({id:'x'+i,from:f,to:t}));
   const p={id:'pe',name:'pe',xml:blankXml('pe','x'),status:'active',nodes:N,edges:E};DB.set('processes',[...DB.get('processes',[]),p]);const a=startCase(p,null).id;doT(a,0,{});const m=op(a).map(t=>t.nodeId).join();doT(a,0,{});const z=startCase(p,null).id;doT(z,2,{});return {m,a:C(a).status,z:C(z).status,mi:Object.keys(C(z).mi).length};});
 ok(r.m==='t1'&&r.a==='completed','انتخاب معوق با وظیفهٔ چندگانه');ok(r.z==='completed'&&!r.mi,'گزینهٔ دیگر کل گروه را کنار می‌گذارد');
 // خودکار، فراخوانی فرایند (هم‌زمان و پشت سر هم)
 r=await J(()=>{const s={nodes:[]};mk('pa',{seq:true,src:'field',field:'اقلام'},{node:{type:'auto',calc:'دوبرابر = {مقدار} * 2'}});const id=go('pa',{it:[{nm:'الف',q:2},{nm:'ب',q:5}]});
   const child={xml:blankXml('ch','x'),id:'ch',name:'زیر',status:'active',nodes:[{id:'s',type:'start'},{id:'a',type:'auto',calc:'خروجی = {مقدار} + 1'},{id:'e',type:'end'}],edges:[{id:'1',from:'s',to:'a'},{id:'2',from:'a',to:'e'}]};
   const ch2={xml:blankXml('ch2','x'),id:'ch2',name:'زیر۲',status:'active',nodes:[{id:'s',type:'start'},{id:'a',type:'task',label:'کار زیر',formId:'fc',roles:['داور']},{id:'e',type:'end'}],edges:[{id:'1',from:'s',to:'a'},{id:'2',from:'a',to:'e'}]};DB.set('processes',[...DB.get('processes',[]),child,ch2]);
   mk('pc',{seq:false,src:'field',field:'اقلام'},{node:{type:'call',proc:'ch'}});const c1=go('pc',{it:[{nm:'الف',q:2},{nm:'ب',q:5}]});mk('pd',{seq:true,src:'field',field:'اقلام'},{node:{type:'call',proc:'ch2'}});const c2=go('pd',{it:[{nm:'الف',q:2},{nm:'ب',q:5}]});
   const kids=()=>casesAll().filter(x=>x.callParent&&x.callParent.case===c2);const k1=kids().length,nm=kids()[0].vars['نام قلم'];doT(kids()[0].id,0,{k:'موافق'});const k2=kids().length;doT(kids().find(x=>x.status==='open').id,0,{k:'مخالف'});
   return {a:C(id).vars['دوبرابر'],ao:op(id).map(t=>t.nodeId).join(),c:C(c1).vars['خروجی'],co:op(c1).map(t=>t.nodeId).join(),it:C(c1).vars['اقلام'].length,k1,k2,nm,d:op(c2).map(t=>t.nodeId).join(),dv:C(c2).vars['رأی'],e:C(c1).error};});
 ok(r.a.join()==='4,10'&&r.ao==='t2','وظیفهٔ خودکار چندگانه '+r.a);ok(r.c.join()==='3,6'&&r.co==='t2'&&r.it===2,'فراخوانی موازی؛ اقلام تکراری نمی‌شود '+JSON.stringify(r));ok(r.k1===1&&r.k2===2&&r.nm==='الف'&&r.d==='t2'&&r.dv.join()==='موافق,مخالف','فراخوانی ترتیبی');
 // سرویس
 await ctx.route('**/svc/**',x=>x.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ans:decodeURIComponent(x.request().url().split('/').pop())+'!'})}));
 const sid=await J(()=>{mk('ps',{seq:false,src:'field',field:'اقلام'},{node:{type:'svc',url:'/svc/{نام قلم}',method:'GET'}});return go('ps',{it:[{nm:'a',q:1},{nm:'b',q:1}]});});await pg.waitForTimeout(700);
 r=await J(id=>({v:C(id).vars.ans,o:op(id).map(t=>t.nodeId).join(),st:C(id).status,e:C(id).error}),sid);ok([].concat(r.v).sort().join()==='a!,b!'&&r.o==='t2','وظیفهٔ سرویس چندگانه '+JSON.stringify(r));
 // صفحهٔ انجام وظیفه و پیش‌پر شدن از قلم
 const h=await J(()=>{const id=go('p2',{it:[{nm:'میز',q:2},{nm:'صندلی',q:8}]});location.hash='#/task/'+id+'/'+op(id)[0].id;return id;});await pg.waitForSelector('.mi-item',{timeout:3000});ok(/نمونهٔ ۱ از ۲/.test(await pg.textContent('.mi-item'))&&/میز/.test(await pg.textContent('.mi-item')),'اطلاعات نمونه در صفحهٔ وظیفه');ok(await pg.$$eval('input',a=>a.some(x=>x.value==='میز')),'پیش‌پر از قلم جاری');
 ok(await J(id=>pstatsCompute(DB.get('processes',[]).find(p=>p.id==='p1')).steps.filter(s=>/داوری/.test(s.label)).length,h)===1,'تحلیل فرایند نمونه‌ها را یک مرحله می‌شمارد');
 const st=await J(()=>casesAll().filter(c=>c.status==='error').map(c=>c.processId+':'+c.error));ok(!st.length,'هیچ پرونده‌ای خطا ندارد '+st);
 ok(!errs.length,'بدون خطای صفحه '+errs.slice(0,2));await b.close();app.close();})().catch(e=>{console.error('FAIL',e);process.exit(1);});
