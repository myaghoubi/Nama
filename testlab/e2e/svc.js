// وظیفهٔ سرویس (1.26.0؛ workflowpatterns.com): فراخوانی HTTP از پرونده — WDP-15/16/19/20/23/24
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
let got=[],failing=true;
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);
  if(p.startsWith('/api/')){let b='';q.on('data',d=>b+=d);q.on('end',()=>{got.push({p,m:q.method,url:q.url,b,h:q.headers});const J=(o,s=200)=>{r.writeHead(s,{'content-type':'application/json'});r.end(JSON.stringify(o));};
    if(p==='/api/rate')return J({rate:42,nested:{s:'ok'},list:[1,2]});if(p==='/api/order')return J({id:'X1',ok:true,deep:{a:1}});
    if(p==='/api/flaky')return failing?J({error:'down'},503):J({done:'بله'});J({},404);});return;}
  if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.xml':'application/xml'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:950}});
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});});await pg.reload();await pg.waitForTimeout(500);
 await pg.evaluate(()=>{
   DB.set('roles',[{id:'r1',name:'کارشناس',perms:['records','process']}]);DB.set('users',[{id:'u1',name:'علی',username:'a',roles:['کارشناس'],active:true}]);
   Store.forms=[...Store.forms,{id:'fc',title:'بررسی',fields:[{id:'k',label:'نتیجه',type:'text'}]}];
   const T=(id,label)=>({id,type:'task',label,formId:'fc',roles:['کارشناس']}),E=a=>a.map((x,i)=>({id:'e'+i,from:x[0],to:x[1]}));
   const P=(id,sv)=>({id,name:id,status:'active',version:1,xml:blankXml(id,'x'),nodes:[{id:'s',type:'start'},{id:'v',type:'svc',label:'سرویس',...sv},T('t','پس از سرویس'),{id:'e',type:'end'}],edges:E([['s','v'],['v','t'],['t','e']])});
   DB.set('processes',[P('get',{url:'/api/rate?c={کد}',method:'GET',hdr:'X-Key: k-{کد}',out:'نرخ = rate\nوضعیت = nested.s\nفرایند.آخرین نرخ = rate'}),P('post',{url:'/api/order',method:'POST',body:'مبلغ = {مبلغ} * 2\nکد = {کد}'}),P('flaky',{url:'/api/flaky',method:'GET'})]);});
 const st=(pid,vars)=>pg.evaluate(([pid,vars])=>startCase(DB.get('processes',[]).find(p=>p.id===pid),userById('u1'),{vars}).id,[pid,vars||{}]);
 const C=id=>pg.evaluate(id=>JSON.parse(JSON.stringify(casesAll().find(x=>x.id===id))),id);
 const until=async(id,f,ms=5000)=>{for(let i=0;i<ms/100;i++){const c=await C(id);if(f(c))return c;await pg.waitForTimeout(100);}return C(id);};
 const open=(c,l)=>c.tasks.filter(t=>t.status==='open'&&t.label===l).length;
 // pull
 let id=await st('get',{'کد':'A 1'});let c=await until(id,c=>!(c.svcs||[]).length);
 const g0=got.find(x=>x.p==='/api/rate');ok(g0&&g0.url==='/api/rate?c=A%201'&&g0.h['x-key']==='k-A 1','GET with {var} in URL (encoded) and headers');
 ok(c.vars['نرخ']===42&&c.vars['وضعیت']==='ok'&&open(c,'پس از سرویس')===1&&c.tasks.some(t=>t.svc&&t.status==='done'),'response mapped into case data and case continues (WDP-16/20)');
 ok((await pg.evaluate(()=>DB.get('pdata',{}).get))&&(await pg.evaluate(()=>DB.get('pdata',{}).get.vars['آخرین نرخ']))===42,'response written to process data (WDP-24)');
 // push
 id=await st('post',{'مبلغ':10,'کد':'B'});c=await until(id,c=>!(c.svcs||[]).length);
 const g1=got.find(x=>x.p==='/api/order');let body={};try{body=JSON.parse(g1.b);}catch{}
 ok(g1&&g1.m==='POST'&&body['مبلغ']===20&&body['کد']==='B'&&/json/.test(g1.h['content-type']),'POST sends computed case data (WDP-15/19)');
 ok(c.vars.id==='X1'&&c.vars.ok===true&&!('deep' in c.vars)&&open(c,'پس از سرویس')===1,'empty mapping takes top-level scalar keys');
 // error + retry
 id=await st('flaky');c=await until(id,c=>(c.svcs||[]).some(s=>s.err));
 ok(c.status==='open'&&c.svcs[0].err&&/503/.test(c.svcs[0].err)&&!open(c,'پس از سرویس'),'service error recorded; case waits');
 await pg.evaluate(id=>{location.hash='#/case/'+id;},id);await pg.waitForTimeout(800);
 ok(/خطا: پاسخ ۵۰۳|خطا: پاسخ 503/.test(await pg.textContent('#app')),'case page shows the service error');
 failing=false;await pg.click('button:has-text("تلاش دوباره")');c=await until(id,c=>!(c.svcs||[]).length);
 ok(c.vars.done==='بله'&&open(c,'پس از سرویس')===1,'retry succeeds and case continues');
 // اعتبارسنجی
 const v=await pg.evaluate(()=>validateModel({nodes:[{id:'s',type:'start'},{id:'v',type:'svc',label:'س',url:'',method:'GET'},{id:'e',type:'end'}],edges:[{id:'1',from:'s',to:'v'},{id:'2',from:'v',to:'e'}]}).errors.join('|'));
 ok(/آدرس سرویس تعیین نشده/.test(v),'validation: service task without URL');
 // طراح
 await pg.evaluate(()=>{installSample();const all=DB.get('processes',[]);const x=all.find(y=>y.id==='smp_purchase')||all.find(y=>y.nodes.some(n=>n.type==='task'));x.status='draft';DB.set('processes',all);window.__pid=x.id;location.hash='#/process/'+x.id;});await pg.waitForTimeout(2500);
 const sid=await pg.evaluate(()=>{const bp=window.__bpEd,el=bp.get('elementRegistry').filter(e=>e.type==='bpmn:UserTask')[0];const ne=bp.get('bpmnReplace').replaceElement(el,{type:'bpmn:ServiceTask'});bp.get('selection').select(ne);return ne.id;});await pg.waitForTimeout(600);
 await pg.locator('.field:has(.lbl:text-is("آدرس سرویس")) input').fill('https://api.example.com/x/{کد}');await pg.locator('.field:has(.lbl:text-is("آدرس سرویس")) input').dispatchEvent('change');
 await pg.locator('.field:has(.lbl:text-is("روش")) select').selectOption('POST');await pg.waitForTimeout(1500);
 const nd=await pg.evaluate(id=>{const p=DB.get('processes',[]).find(x=>x.id===window.__pid);return (p.draft||p).nodes.find(x=>x.id===id);},sid);
 ok(nd&&nd.type==='svc'&&nd.url==='https://api.example.com/x/{کد}'&&nd.method==='POST','designer: task replaced by a service task with URL and method');
 console.log('errs',errs);ok(!errs.length,'no page errors');await b.close();app.close();})();
