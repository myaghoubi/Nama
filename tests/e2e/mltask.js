// مدل یادگیر وظایف (1.33.0): ثبت نمونه‌ها، آموزش چند مدل برای هر فیلد، گزارش خطا در طراح، سنجش زنده، دستیار کاربر و انجام خودکار با بازگشت به کاربر
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.xml':'application/xml'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:950}});
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});});await pg.reload();await pg.waitForTimeout(500);
 await pg.evaluate(()=>{
   DB.set('roles',[{id:'r1',name:'کارشناس',perms:['records','process']}]);DB.set('users',[{id:'u1',name:'علی',username:'a',roles:['کارشناس'],active:true}]);
   Store.forms=[...Store.forms,{id:'fa',title:'بررسی',fields:[{id:'t',label:'نوع',type:'select',options:['عادی','فوری'],required:true},{id:'m',label:'مبلغ نهایی',type:'number',required:true},{id:'d',label:'شرح',type:'text'}]},{id:'fb',title:'پایان',fields:[{id:'k',label:'نتیجه',type:'text'}]}];
   const E=a=>a.map((x,i)=>({id:'e'+i,from:x[0],to:x[1]}));
   const P={id:'pm',name:'یادگیری',status:'active',version:1,nodes:[{id:'s',type:'start',x:60,y:100},{id:'A',type:'task',label:'بررسی',formId:'fa',roles:['کارشناس'],x:200,y:100},{id:'B',type:'task',label:'پایان کار',formId:'fb',roles:['کارشناس'],x:380,y:100},{id:'e',type:'end',x:540,y:100}],edges:E([['s','A'],['A','B'],['B','e']])};P.xml=legacyToXml(P).replace(/N_/g,'');DB.set('processes',[P]);});
 // ۱) جمع‌آوری داده: ۶۰ پرونده با قاعدهٔ «گروه ب ⇒ فوری» و «مبلغ نهایی = ۲ × مقدار»
 await pg.evaluate(()=>{const p=DB.get('processes',[])[0],u=userById('u1');
   for(let i=0;i<60;i++){const g=['الف','ب','ج'][i%3],q=10+((i*7)%50);const c=startCase(p,u,{vars:{'گروه':g,'مقدار':q,'کد':'K'+i}});const cc=casesAll().find(x=>x.id===c.id),t=cc.tasks.find(t=>t.status==='open');
     completeTask(cc,t,u,{t:g==='ب'?'فوری':'عادی',m:q*2,d:'یادداشت شمارهٔ '+i+' با متن متفاوت '+Math.random().toString(36).slice(2,8)});}});
 const D=await pg.evaluate(()=>DB.get('mlData',{})['pm|A']);
 ok(D&&D.ex.length===60&&D.ex[0].x['گروه']&&D.ex[0].y.t&&!('نوع' in D.ex[0].x),'stage 1: one training example per completed task (case data before the task → form values)');
 ok(await pg.evaluate(()=>!DB.get('mlData',{})['pm|B']),'tasks not yet done have no data');
 // ۲) گزارش خطا در طراح و آموزش
 await pg.evaluate(()=>{const all=DB.get('processes',[]);all[0].status='draft';DB.set('processes',all);location.hash='#/process/pm';});await pg.waitForTimeout(2500);
 await pg.click('button:has-text("گزارش خطای مدل‌ها")');await pg.waitForSelector('.ml-rep');
 ok(/۶۰ نمونه|60 نمونه/.test(await pg.textContent('.ml-rep'))&&/هنوز آموزش ندیده/.test(await pg.textContent('.ml-rep')),'report lists each task with its example count');
 await pg.locator('.ml-task:has-text("بررسی") button:has-text("آموزش")').first().click();
 await pg.waitForSelector('.ml-tbl',{timeout:120000});
 const M=await pg.evaluate(()=>{const m=DB.get('mlModels',{})['pm|A'];return {n:m.n,f:Object.fromEntries(Object.entries(m.fields).map(([k,F])=>[k,{kind:F.kind,best:F.best,why:F.why,err:F.models?Object.fromEntries(Object.entries(F.models).map(([a,b])=>[a,Math.round(b.err*100)])):null}]))};});
 console.log(JSON.stringify(M));
 ok(M.f.t.kind==='cls'&&Object.keys(M.f.t.err).length>=5&&M.f.t.err[M.f.t.best]<=5&&M.f.t.err.base>=25,'classification field: several models compared; best has low error, baseline high');
 ok(M.f.m.kind==='reg'&&M.f.m.err[M.f.m.best]<=5,'numeric field: best model error ≤5% (found the ×2 rule)');
 ok(M.f.d.kind==='skip'&&/متن آزاد/.test(M.f.d.why),'free-text field is reported as not learnable');
 const cells=await pg.locator('.ml-tbl tbody tr').first().locator('td.ml-cell').count();ok(cells>=5,'report table shows each model’s error per field');
 // ۳) دستیار کاربر
 await pg.locator('.ml-task:has-text("بررسی") select').first().selectOption('assist');
 await pg.keyboard.press('Escape');
 const id1=await pg.evaluate(()=>startCase(DB.get('processes',[])[0],userById('u1'),{vars:{'گروه':'ب','مقدار':21}}).id);
 const tid=await pg.evaluate(id=>casesAll().find(x=>x.id===id).tasks.find(t=>t.status==='open').id,id1);
 await pg.evaluate(([c,t])=>{location.hash='#/task/'+c+'/'+t;},[id1,tid]);await pg.waitForTimeout(900);
 const sug=await pg.evaluate(()=>({b:document.querySelectorAll('.ml-badge').length,sel:[...document.querySelectorAll('select')].map(s=>s.selectedOptions[0]&&s.selectedOptions[0].textContent).join('|'),num:[...document.querySelectorAll('input[type=number],input[inputmode=decimal],input')].map(i=>i.value).join('|'),note:!!document.querySelector('.ml-note')}));
 console.log(JSON.stringify(sug));ok(sug.b>=2&&sug.note&&/فوری/.test(sug.sel)&&/42/.test(toEn(sug.num)),'assist mode: form pre-filled with predictions and marked');
 function toEn(s){return String(s).replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d));}
 // سنجش زنده: کاربر همان مقدار را ثبت می‌کند
 await pg.evaluate(([c,t])=>{const cc=casesAll().find(x=>x.id===c),tt=cc.tasks.find(x=>x.id===t);completeTask(cc,tt,userById('u1'),{t:'فوری',m:42});},[id1,tid]);
 const live=await pg.evaluate(()=>DB.get('mlModels',{})['pm|A'].live);ok(live&&live.t&&Object.values(live.t).some(v=>v.n===1),'stage 3: live agreement recorded per model when a user completes the task');
 // ۴) انجام خودکار
 await pg.evaluate(()=>mlCfgSet('pm|A',{mode:'auto',thr:.8}));
 const id2=await pg.evaluate(()=>startCase(DB.get('processes',[])[0],userById('u1'),{vars:{'گروه':'الف','مقدار':30}}).id);await pg.waitForTimeout(800);
 let c2=await pg.evaluate(id=>JSON.parse(JSON.stringify(casesAll().find(x=>x.id===id))),id2);const A=c2.tasks.find(t=>t.nodeId==='A');
 ok(A.status==='done'&&A.doneBy.id==='__ml'&&A.byModel&&c2.vars['نوع']==='عادی'&&c2.vars['مبلغ نهایی']==60&&c2.tasks.some(t=>t.nodeId==='B'&&t.status==='open'),'auto mode: task done by the model and the process continues');
 ok(await pg.evaluate(()=>DB.get('mlData',{})['pm|A'].ex.length)===61,'model-made completions are not added as training data');
 // فیلد الزامی که مدل پر نمی‌کند ⇒ بازگشت به کاربر
 await pg.evaluate(()=>{const c=mlCfgOf('pm|A');mlCfgSet('pm|A',{off:{...c.off,m:true}});});
 const id3=await pg.evaluate(()=>startCase(DB.get('processes',[])[0],userById('u1'),{vars:{'گروه':'ج','مقدار':12}}).id);await pg.waitForTimeout(800);
 const c3=await pg.evaluate(id=>JSON.parse(JSON.stringify(casesAll().find(x=>x.id===id))),id3);const A3=c3.tasks.find(t=>t.nodeId==='A');
 ok(A3.status==='open'&&A3.mlTry&&/مبلغ نهایی/.test(A3.mlTry.why),'auto mode falls back to the user when a required field cannot be filled confidently');
 // آستانهٔ بالاتر از اطمینان ⇒ بازگشت
 await pg.evaluate(()=>mlCfgSet('pm|A',{off:{},thr:1,pick:{t:'base'}}));
 const id4=await pg.evaluate(()=>startCase(DB.get('processes',[])[0],userById('u1'),{vars:{'گروه':'ب','مقدار':33}}).id);await pg.waitForTimeout(800);
 const c4=await pg.evaluate(id=>JSON.parse(JSON.stringify(casesAll().find(x=>x.id===id))),id4);ok(c4.tasks.find(t=>t.nodeId==='A').status==='open','prediction below the confidence threshold keeps the task for the user');
 // مدل انتخابی مدیر
 await pg.evaluate(()=>mlCfgSet('pm|A',{thr:.5,pick:{t:'base'}}));
 const p5=await pg.evaluate(()=>startCase(DB.get('processes',[])[0],userById('u1'),{vars:{'گروه':'ب','مقدار':5}}).id);await pg.waitForTimeout(800);
 const last=await pg.evaluate(id=>{const c=casesAll().find(x=>x.id===id);return {v:c.vars['نوع'],by:(c.tasks.find(t=>t.nodeId==='A').byModel||{}).models};},p5);console.log(JSON.stringify(last));
 ok(last.by&&last.by.t==='base'&&last.v==='عادی','admin-picked model is used for the field (baseline → most frequent)');
 console.log('errs',errs);ok(!errs.length,'no page errors');await b.close();app.close();})();
