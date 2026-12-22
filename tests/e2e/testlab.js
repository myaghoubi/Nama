// آزمون برنامه (1.29.0): صفحهٔ #/tests، اجرای سناریوی آماده داخل برنامه، سناریوی گام‌به‌گام و کد، کپی داده‌ها و دست‌نخوردن داده‌های واقعی
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.xml':'application/xml'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:950}});
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});});await pg.reload();await pg.waitForTimeout(600);
 // دادهٔ واقعی (نشانه)
 await pg.evaluate(()=>{installSample();Store.forms=[...Store.forms,{id:'real1',title:'فرم واقعی من',fields:[{id:'a',label:'الف',type:'text'}]}];localStorage.setItem('fb.marker','واقعی');});
 const realBefore=await pg.evaluate(()=>({forms:Store.forms.length,procs:DB.get('processes',[]).length,cases:casesAll().length}));
 await pg.evaluate(()=>{location.hash='#/tests';});await pg.waitForSelector('.tl-tbl tbody tr');
 const n=await pg.locator('.tl-tbl tbody tr').count(),nm=await pg.evaluate(async()=>(await (await fetch('testlab/manifest.json')).json()).files.length);ok(n===nm&&n>=62,'built-in scenario list shows every test file ('+n+')');
 ok(await pg.isVisible('text=فقط محیط توسعه'),'node-only scenarios are marked');
 ok(await pg.evaluate(()=>[...document.querySelectorAll('#drawer a')].some(a=>a.getAttribute('href')==='#/tests')),'menu has «آزمون برنامه»');
 // اجرای یک سناریوی آماده از ردیف خودش
 await pg.locator('tr[data-tlrow="b:cflow.js"] button:has-text("اجرا")').click();
 await pg.waitForFunction(()=>!TL.running&&TL.results.length===1,null,{timeout:120000});
 let r=await pg.evaluate(()=>TL.results[0]);ok(r.ok&&r.pass>=18,'built-in scenario cflow runs inside the app and passes ('+r.pass+' checks)');
 ok(/✓/.test(await pg.textContent('tr[data-tlrow="b:cflow.js"] .tl-res')),'result shown in the row');
 ok(await pg.evaluate(()=>!!window.PWLite&&!document.querySelector('#tl-host iframe')),'engine loaded on demand; test frames removed after the run');
 // اجرای زنده: سرعت، توقف موقت و تمام‌صفحه
 await pg.evaluate(()=>{location.hash='#/tests/builtin';});await pg.waitForSelector('.tl-tbl');
 await pg.locator('.card .tl-speed').selectOption('300');ok(await pg.evaluate(()=>localStorage.getItem('fbx.tlslow')==='300'&&PWLite.live.slow===300),'speed selector sets slow-motion delay and is remembered');
 await pg.check('#tl-showchk');
 await pg.locator('tr[data-tlrow="b:multires.js"] button:has-text("اجرا")').click();
 await pg.waitForFunction(()=>document.querySelector('#tl-host.show .tl-tb')&&document.querySelector('#tl-host iframe'),null,{timeout:20000});
 ok(await pg.isVisible('#tl-host .tl-tb button:has-text("تمام‌صفحه")'),'live view has a toolbar with full-screen');
 const sc0=await pg.evaluate(()=>document.querySelector('#tl-host .pwl-wrap').getBoundingClientRect().width);
 await pg.click('#tl-host .tl-full');await pg.waitForTimeout(400);
 const full=await pg.evaluate(()=>{const h=document.getElementById('tl-host'),r=h.getBoundingClientRect(),w=document.querySelector('#tl-host .pwl-wrap').getBoundingClientRect().width;return {f:h.classList.contains('full'),w:r.width,h:r.height,ww:w,vw:innerWidth};});
 ok(full.f&&full.w>=full.vw-2&&full.ww>sc0*1.5,'full screen enlarges the live view '+JSON.stringify({sc0,...full}));
 await pg.click('#tl-host .tl-pause');const n0=await pg.evaluate(()=>TL.live);await pg.waitForTimeout(2500);
 ok(await pg.evaluate(()=>PWLite.live.paused)&&await pg.evaluate(()=>TL.running)&&(await pg.textContent('#tl-host .tl-pause'))==='ادامه','pause holds the run');
 await pg.click('#tl-host .tl-pause');await pg.keyboard.press('Escape');await pg.waitForTimeout(200);
 ok(await pg.evaluate(()=>!document.getElementById('tl-host').classList.contains('full')),'Esc leaves full screen');
 await pg.waitForFunction(()=>!TL.running,null,{timeout:120000});r=await pg.evaluate(()=>TL.results[0]);
 ok(r.ok&&r.ms>4000,'slow-motion run still passes ('+r.ms+'ms)');
 await pg.locator('.card .tl-speed').selectOption('0');await pg.uncheck('#tl-showchk');
 // سناریوی گام‌به‌گام
 await pg.evaluate(()=>{DB.set('testScenarios',[...DB.get('testScenarios',[]),{id:'s0',name:'سناریوی تازه',kind:'steps',data:'sample',noauth:true,steps:[]}]);location.hash='#/tests/edit/s0';});await pg.waitForSelector('.tl-steps');
 await pg.evaluate(()=>{const a=DB.get('testScenarios',[]);const sc=a[a.length-1];sc.name='خرید کالا';sc.data='sample';sc.steps=[
   {a:'start',t:'نمونه: درخواست خرید کالا'},
   {a:'task',t:'ثبت درخواست خرید',v:'نام کالا = لپ‌تاپ\nتعداد = 2\nواحد درخواست‌دهنده = فنی\nفوریت = عادی'},
   {a:'taskopen',t:'تأیید رئیس واحد'},{a:'cond',t:'تعداد = 2'},{a:'casest',t:'باز'},
   {a:'go',t:'#/cases'},{a:'see',t:'کارتابل'},{a:'notsee',t:'متنی که نیست ۱۲۳'},
   {a:'go',t:'#/fill/smp_p_req'},{a:'fill',t:'نام کالا',v:'میز'},{a:'fill',t:'فوریت',v:'فوری'},{a:'js',t:"[...document.querySelectorAll('input')].some(i=>i.value==='میز')&&[...document.querySelectorAll('select')].some(x=>x.selectedOptions[0]&&x.selectedOptions[0].textContent==='فوری')",v:'فیلدها پر شدند'},
   {a:'click',t:'سناریوی ناموجود ×'},{a:'see',t:'نباید اجرا شود'}];DB.set('testScenarios',a);window.__sid=sc.id;location.hash='#/tests/mine';});
 await pg.waitForTimeout(300);await pg.evaluate(()=>{location.hash='#/tests/edit/'+window.__sid;});
 await pg.waitForTimeout(500);ok(await pg.locator('.tl-step').count()===14,'step editor shows the steps');
 await pg.click('button:has-text("اجرای سناریو")');await pg.waitForFunction(()=>!TL.running&&TL.results.length===1,null,{timeout:120000});
 r=await pg.evaluate(()=>TL.results[0]);console.log(r.out.replace(/^/gm,'  | '));
 ok(r.pass===12&&r.fails.length===1&&/سناریوی ناموجود/.test(r.fails[0])&&!/نباید اجرا شود/.test(r.out),'steps scenario: engine steps + UI checks pass; a failing step stops the scenario ('+r.pass+'/'+r.fails.length+')');
 // سناریوی کد با کپی داده‌های من
 await pg.evaluate(()=>{const sc={id:'c1',name:'کد با کپی',kind:'code',data:'copy',noauth:true,code:`ok(await page.evaluate(()=>Store.forms.some(f=>f.title==='فرم واقعی من')),'داده‌های من کپی شده');
await page.evaluate(()=>{Store.forms=Store.forms.filter(f=>f.id!=='real1');localStorage.setItem('fb.marker','آزمون');});
ok(await page.evaluate(()=>localStorage.getItem('fb.marker'))==='آزمون','تغییر در محیط آزمون');
await page.click('text=کارتابل و پرونده‌ها');await sleep(400);ok((await bodyText()).includes('کارتابل'),'کلیک روی منو');`};DB.set('testScenarios',[...DB.get('testScenarios',[]),sc]);location.hash='#/tests/mine';});
 await pg.waitForSelector('tr[data-tlrow="u:c1"]');await pg.click('tr[data-tlrow="u:c1"] button:has-text("اجرا")');
 await pg.waitForFunction(()=>!TL.running&&TL.results.length===1,null,{timeout:120000});
 r=await pg.evaluate(()=>TL.results[0]);console.log(r.out.replace(/^/gm,'  | '));ok(r.ok&&r.pass===4,'code scenario with a copy of my data passes');
 const realAfter=await pg.evaluate(()=>({forms:Store.forms.length,procs:DB.get('processes',[]).length,cases:casesAll().length}));
 ok(JSON.stringify(realAfter)===JSON.stringify(realBefore)&&await pg.evaluate(()=>localStorage.getItem('fb.marker'))==='واقعی'&&await pg.evaluate(()=>Store.forms.some(f=>f.id==='real1')),'real data untouched by test runs');
 const left=await pg.evaluate(async()=>{const S=Object.getOwnPropertyDescriptor(Storage.prototype,'length');let n=0;for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(/^o~zt/.test(k||''))n++;}
   const dbs=indexedDB.databases?(await indexedDB.databases()).filter(d=>/@zt/.test(d.name)).map(d=>d.name):[];return {n,dbs};});
 ok(left.n===0&&!left.dbs.length,'test spaces wiped after runs '+JSON.stringify(left));
 // اجرا روی خود برنامه (داده‌های واقعی)
 const before2=await pg.evaluate(()=>casesAll().length);const conf0=await pg.evaluate(()=>String(window.confirm).length);
 await pg.evaluate(()=>{const sc={id:'r1',name:'روی برنامه',kind:'steps',data:'real',steps:[{a:'go',t:'#/cases'},{a:'see',t:'کارتابل'},{a:'start',t:'نمونه: درخواست خرید کالا'},{a:'js',t:'casesAll().some(c=>c.id===window.__tlCase)',v:'پرونده در دادهٔ واقعی ساخته شد'},{a:'click',t:'پیشخوان'},{a:'see',t:'پیشخوان'}]};
   DB.set('testScenarios',[...DB.get('testScenarios',[]),sc]);location.hash='#/tests/runs';});
 await pg.waitForTimeout(300);await pg.evaluate(()=>{location.hash='#/tests/mine';});await pg.waitForSelector('tr[data-tlrow="u:r1"]');let asked='';pg.removeAllListeners('dialog');pg.on('dialog',d=>{asked=d.message();d.accept();});
 await pg.click('tr[data-tlrow="u:r1"] button:has-text("اجرا")');
 await pg.waitForFunction(()=>TL.running,null,{timeout:5000}).catch(()=>{});
 const rbar=await pg.evaluate(()=>{const h=document.getElementById('tl-host');return h&&h.classList.contains('show')&&h.classList.contains('real')&&!h.querySelector('iframe');});
 await pg.waitForFunction(()=>!TL.running,null,{timeout:60000});r=await pg.evaluate(()=>TL.results[0]);console.log(r.out.replace(/^/gm,'  | '));
 ok(/داده‌های واقعی/.test(asked),'running on the real app asks for confirmation first');
 ok(rbar,'real-app run shows the floating control bar (no test frame)');
 ok(r.ok&&r.pass===7,'steps scenario runs on the app itself ('+r.pass+')');
 ok(await pg.evaluate(()=>casesAll().length)===before2+1,'the case it created stays in the real data');
 ok(await pg.evaluate(()=>location.hash)==='#/tests/mine'&&await pg.evaluate(()=>String(window.confirm).length)===conf0,'returns to the starting page; dialog overrides restored');
 // توقف فوری
 await pg.evaluate(()=>{const sc={id:'r2',name:'طولانی',kind:'steps',data:'real',steps:[{a:'go',t:'#/cases'},{a:'wait',t:'20000'},{a:'see',t:'هرگز'}]};DB.set('testScenarios',[...DB.get('testScenarios',[]),sc]);location.hash='#/tests/edit/r2';});
 await pg.waitForSelector('button:has-text("اجرای سناریو")');await pg.click('button:has-text("اجرای سناریو")');await pg.waitForTimeout(1500);
 await pg.click('#tl-host .tl-tb button:has-text("توقف"):not(.tl-pause)');await pg.waitForFunction(()=>!TL.running,null,{timeout:15000});
 r=await pg.evaluate(()=>TL.results[0]);ok(!r.ok&&r.fails.some(l=>/متوقف شد/.test(l))&&r.ms<12000,'stop button aborts the running scenario ('+r.ms+'ms)');
 // گزارش‌ها
 await pg.evaluate(()=>{location.hash='#/tests/runs';});await pg.waitForSelector('text=دانلود HTML');
 ok(await pg.locator('.tbl tbody tr').count()===6,'six runs listed in reports');
 const [dl]=await Promise.all([pg.waitForEvent('download'),pg.locator('button:has-text("دانلود HTML")').first().click()]);
 ok(/test-report-.*\.html$/.test(dl.suggestedFilename()),'HTML report downloads');
 console.log('errs',errs);ok(!errs.length,'no page errors');await b.close();app.close();})();
