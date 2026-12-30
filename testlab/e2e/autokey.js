// 1.188.0: کلید با افزایش خودکار
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..');
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.svg':'image/svg+xml','.png':'image/png'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:950}});
 await ctx.route('**/fonts.googleapis.com/**',r=>r.abort());await ctx.route('**/rest/v1/**',r=>r.abort());
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 const go=async hs=>{await pg.evaluate(h=>{location.hash='#/x';location.hash=h;},hs);await pg.waitForTimeout(700);};
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{DB.set('auth',{on:false});localStorage.setItem('fbx.fdmode','0');});await pg.reload();await pg.waitForTimeout(600);
 await pg.evaluate(()=>{DB.set('forms',[{id:'p',title:'اشخاص',fields:[{id:'no',label:'شماره',type:'number'},{id:'nm',label:'نام',type:'text'}]}]);DB.set('records',{p:[]});});
 // ---- ویرایشگر فیلد
 await pg.evaluate(()=>{const f=Store.forms[0];openFieldEditor(f,f.fields[0],x=>{Store.forms=Store.forms.map(y=>({...y,fields:y.fields.map(z=>z.id===x.id?x:z)}));});});
 await pg.waitForSelector('dialog[open] .fdb-det');await pg.click('dialog[open] .fdb-det>summary');
 ok(await pg.locator('dialog[open] .fdb-auto').count()===0,'no auto option before the field is a key');
 await pg.selectOption('dialog[open] .fdb-uq','key');await pg.check('dialog[open] .fdb-auto');await pg.fill('dialog[open] .fdb-start','100');
 await pg.screenshot({path:(process.env.SHOTS||'/tmp')+'/autokey-edit.png'});
 await pg.click('dialog[open] .btn.primary');await pg.waitForTimeout(300);
 const f=await pg.evaluate(()=>Store.forms[0].fields[0]);ok(f.key&&f.auto&&f.autoStart===100&&!f.required,'saved '+JSON.stringify(f));
 // ---- ثبت و ویرایش
 const save=async name=>{await pg.locator('#app .form-fields input').first().fill(name);await pg.click('#app .btn.primary:has-text("ذخیره")');await pg.waitForTimeout(400);};
 const nos=()=>pg.evaluate(()=>recordsOf('p').map(r=>r.data.no));
 await go('#/fill/p');ok(await pg.locator('#app .auto-field').count()===1&&await pg.locator('#app .form-fields input').count()===1,'auto field is read-only');
 await save('الف');await go('#/fill/p');await save('ب');ok(JSON.stringify(await nos())==='[100,101]','numbers assigned from start: '+JSON.stringify(await nos()));
 const id=await pg.evaluate(()=>recordsOf('p')[0].id);await go('#/fill/p/'+id);await save('الف ۲');ok(JSON.stringify(await nos())==='[100,101]','editing keeps the number');
 const R=await pg.evaluate(()=>{const F=Store.forms[0],v=validateData(F,{nm:'x'}),ai=aiRecData(F,recordsOf('p')[0].data,{'نام':'y'});
   return {bot:!v.error,ai:ai.no,keep:autoNum(F,{no:7},recordsOf('p'),true).no,fresh:autoNum(F,{no:7},recordsOf('p')).no,txt:autoNum({id:'t',fields:[{id:'c',type:'text',key:true,auto:true}]},{},[{data:{c:'۴'}},{data:{c:'A9'}}]).c,
     build:aiFieldBuild({label:'ک',type:'number',key:true,auto:true})};});
 ok(R.bot,'bot validation does not require the auto key');ok(R.ai===100,'assistant edit keeps the number');ok(R.keep===7&&R.fresh===102,'imported value kept, user value replaced');ok(R.txt==='5','text key continues numerically');ok(R.build.auto&&!R.build.required,'assistant can build an auto key');
 // ---- عبارت باقاعده: فقط بخش عددی زیاد می‌شود
 const X=await pg.evaluate(()=>{const f=(re,o={})=>({id:'c',label:'ک',type:'text',key:true,auto:true,re,...o}),R=v=>v.map(c=>({data:{c}}));
   return {a:autoNext(f('^ST-\\d{4}$'),[]),b:autoNext(f('^ST-\\d{4}$'),R(['ST-0007','XX-0100'])),c:autoNext(f('^1405/\\d+/A$',{autoStart:50}),R(['1405/۶۰/A'])),d:autoNext(f('^[0-9]{3}$'),R(['009'])),
     n:autoNext(f('^\\d{5}$',{type:'number'}),[]),full:autoNext(f('^A\\d$'),R(['A9'])),bad:['^\\d{4}-\\d{3}$','^[A-Z]\\d+$','^abc$','^(a|b)\\d$'].map(r=>autoNext(f(r),[]))};});
 ok(X.a==='ST-0001'&&X.b==='ST-0008'&&X.c==='1405/61/A'&&X.d==='010'&&X.n===10000,'pattern numbers '+JSON.stringify(X));ok(X.full===''&&X.bad.every(v=>v===''),'exhausted or unsupported pattern gives no number');
 await pg.evaluate(()=>{DB.set('forms',[{id:'p',title:'کالا',fields:[{id:'no',label:'کد',type:'text'},{id:'nm',label:'نام',type:'text'}]}]);DB.set('records',{p:[]});const f=Store.forms[0];openFieldEditor(f,f.fields[0],x=>{Store.forms=Store.forms.map(y=>({...y,fields:y.fields.map(z=>z.id===x.id?x:z)}));});});
 await pg.waitForSelector('dialog[open] .fdb-det');await pg.click('dialog[open] .fdb-det>summary');await pg.selectOption('dialog[open] .fdb-uq','key');await pg.check('dialog[open] .fdb-auto');
 await pg.click('dialog[open] .re-det>summary');await pg.locator('dialog[open] .re-det input[type=text]').first().fill('^ST-\\d{4}$');await pg.waitForTimeout(200);
 ok(await pg.textContent('dialog[open] .fdb-next bdi')==='ST-0001','editor previews the next number');
 await pg.screenshot({path:(process.env.SHOTS||'/tmp')+'/autokey-re.png'});await pg.click('dialog[open] .btn.primary');await pg.waitForTimeout(300);
 ok(await pg.evaluate(()=>Store.forms[0].fields[0].re)==='^ST-\\d{4}$','pattern is kept with auto-increment');
 await go('#/fill/p');await save('الف');await go('#/fill/p');await save('ب');ok(JSON.stringify(await nos())==='["ST-0001","ST-0002"]','saved with pattern: '+JSON.stringify(await nos()));
 console.log('errs',errs);ok(!errs.length,'no page errors');await b.close();app.close();})().catch(e=>{console.error(e);process.exit(1);});
