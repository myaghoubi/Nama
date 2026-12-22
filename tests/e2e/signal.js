// سیگنال بین پرونده‌ها (1.19.0؛ workflowpatterns.com): گذرا WCP-23، ماندگار WCP-24، داده پرونده به پرونده WDP-14، ارسال از بیرون WDP-21، در انتخاب معوق
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..');
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.xml':'application/xml'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:950}});
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});});await pg.reload();await pg.waitForTimeout(500);
 await pg.evaluate(()=>{
   DB.set('roles',[{id:'r1',name:'کارشناس',perms:['records','process']}]);DB.set('users',[{id:'u1',name:'علی',username:'a',roles:['کارشناس'],active:true}]);
   Store.forms=[...Store.forms,{id:'fo',title:'سفارش',fields:[{id:'n',label:'شماره سفارش',type:'text'}]},{id:'fk',title:'کار',fields:[{id:'k',label:'نظر',type:'text'}]}];
   const X=id=>({xml:blankXml(id,'x'),status:'active',version:1});const T=(id,label,f)=>({id,type:'task',label,formId:f||'fk',roles:['کارشناس']});
   DB.set('processes',[
     {id:'wait',name:'انبار',...X('wait'),nodes:[{id:'s',type:'start'},{id:'w',type:'sigc',signal:'پرداخت شد'},T('t','ارسال کالا'),{id:'e',type:'end'}],edges:[{id:'1',from:'s',to:'w'},{id:'2',from:'w',to:'t'},{id:'3',from:'t',to:'e'}]},
     {id:'pay',name:'مالی',...X('pay'),nodes:[{id:'s',type:'start'},T('t','ثبت پرداخت','fo'),{id:'g',type:'sigt',signal:'پرداخت شد',payload:'سفارش پرداخت‌شده = {شماره سفارش}'},{id:'e',type:'end'}],edges:[{id:'1',from:'s',to:'t'},{id:'2',from:'t',to:'g'},{id:'3',from:'g',to:'e'}]},
     {id:'payp',name:'مالی ماندگار',...X('payp'),nodes:[{id:'s',type:'start'},{id:'g',type:'sigt',signal:'پرداخت شد',persist:true},{id:'e',type:'end'}],edges:[{id:'1',from:'s',to:'g'},{id:'2',from:'g',to:'e'}]},
     {id:'dc',name:'انتخاب',...X('dc'),nodes:[{id:'s',type:'start'},{id:'g',type:'evgw'},{id:'w',type:'sigc',signal:'لغو مشتری'},T('t','انجام کار'),{id:'e',type:'end'},{id:'e2',type:'end'}],edges:[{id:'1',from:'s',to:'g'},{id:'2',from:'g',to:'w'},{id:'3',from:'g',to:'t'},{id:'4',from:'w',to:'e2'},{id:'5',from:'t',to:'e'}]}]);});
 const st=pid=>pg.evaluate(pid=>startCase(DB.get('processes',[]).find(p=>p.id===pid),userById('u1')).id,pid);
 const G=id=>pg.evaluate(id=>JSON.parse(JSON.stringify(casesAll().find(x=>x.id===id))),id);
 const w1=await st('wait'),w2=await st('wait');let c=await G(w1);ok(c.status==='open'&&c.waits.length===1&&!c.tasks.length,'case waits at signal catch event');
 const p1=await st('pay');await pg.evaluate(id=>{const c=casesAll().find(x=>x.id===id);completeTask(c,c.tasks[0],userById('u1'),{n:'S-77'});},p1);
 c=await G(w1);const c2=await G(w2);ok(c.waits.length===0&&c.vars['سفارش پرداخت‌شده']==='S-77'&&c.tasks.some(t=>t.label==='ارسال کالا')&&c2.tasks.some(t=>t.label==='ارسال کالا'),'signal from another case resumes all waiting cases with data (WCP-23, WDP-14)');
 ok((await G(p1)).status==='completed','sender continues without waiting');
 // گذرا: کسی منتظر نیست ⇒ از دست می‌رود
 const p2=await st('pay');await pg.evaluate(id=>{const c=casesAll().find(x=>x.id===id);completeTask(c,c.tasks[0],userById('u1'),{n:'S-78'});},p2);
 const w3=await st('wait');ok((await G(w3)).waits.length===1,'transient signal with no receiver is lost');
 // ماندگار
 await pg.evaluate(id=>{const c=casesAll().find(x=>x.id===id);c.waits=[];c.status='cancelled';saveCase(c);},w3);
 await st('payp');ok((await pg.evaluate(()=>DB.get('sigq',[]).length))===1,'persistent signal kept when nobody waits');
 const w4=await st('wait');c=await G(w4);ok(!(c.waits||[]).length&&c.tasks.some(t=>t.label==="ارسال کالا")&&(await pg.evaluate(()=>DB.get('sigq',[]).length))===0,'next waiting case consumes the persistent signal (WCP-24)');
 // انتخاب معوق با سیگنال
 const d1=await st('dc');c=await G(d1);ok(c.waits.length===1&&c.waits[0].dc&&c.tasks[0].dc,'signal can be an alternative of a deferred choice');
 await pg.evaluate(()=>signalSend('لغو مشتری',{},{by:'test'}));c=await G(d1);ok(c.status==='completed'&&c.tasks[0].status==='cancelled','signal wins the deferred choice and withdraws the task');
 // ارسال از رابط (WDP-21)
 const w5=await st('wait');await pg.evaluate(()=>{location.hash='#/cases/all';});await pg.waitForTimeout(700);
 await pg.click('button:has-text("ارسال سیگنال")');await pg.waitForTimeout(300);
 await pg.locator('dialog[open] input[type=text]').fill('پرداخت شد');await pg.locator('dialog[open] textarea').fill('مبلغ = 1200');await pg.click('dialog[open] button:has-text("ارسال")');await pg.waitForTimeout(500);
 c=await G(w5);ok(!c.waits.length&&c.vars['مبلغ']===1200,'admin sends a signal with data from the cases page (WDP-21)');
 ok(await pg.evaluate(()=>validateModel({nodes:[{id:'s',type:'start'},{id:'t',type:'task',label:'x',formId:'fk',roles:['کارشناس']},{id:'w',type:'sigc',signal:''},{id:'e',type:'end'}],edges:[{id:'1',from:'s',to:'t'},{id:'2',from:'t',to:'w'},{id:'3',from:'w',to:'e'}]}).errors.some(e=>/نام سیگنال/.test(e))),'validation requires a signal name');
 console.log('errs',errs);ok(!errs.length,'no page errors');await b.close();app.close();})();
