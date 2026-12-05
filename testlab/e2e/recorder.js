// ضبط و پخش سناریو (1.32.0): دکمهٔ «ضبط سناریو»، نوار کوچک بالای برنامه (توقف/شروع مجدد/بررسی/پایان)، ضبط کلیک و فیلدها، ادامه پس از بارگذاری، خروج و ورود دوباره، پخش روی خود برنامه و ادامهٔ پخش پس از بارگذاری
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.xml':'application/xml'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:950}});
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 const base=`http://localhost:${app.address().port}/`;
 await pg.goto(base);await pg.evaluate(async()=>{localStorage.setItem('fb.sample','1');installSample();const c=await makeCred('1234');DB.set('roles',[{id:'r1',name:'مدیر کل',perms:superRole().perms}]);DB.set('users',[{id:'u1',name:'مدیر',username:'admin',roles:['مدیر کل'],active:true,...c}]);DB.set('auth',{on:true});});
 await pg.reload();await pg.waitForTimeout(700);
 const login=async()=>{await pg.fill('input[autocomplete=username]','admin');await pg.fill('input[type=password]','1234');await pg.click('button:has-text("ورود")');await pg.waitForTimeout(800);};
 await login();ok(await pg.evaluate(()=>!!currentUser()),'signed in');
 // شروع ضبط
 await pg.evaluate(()=>{location.hash='#/tests/mine';});await pg.waitForSelector('.tl-recbtn');
 ok(await pg.locator('#tl-btns button').count()<=2&&await pg.isVisible('.tl-recbtn'),'only the «record scenario» button creates scenarios');
 await pg.click('.tl-recbtn');await pg.waitForSelector('#tl-rec');
 ok(await pg.locator('#tl-rec .tl-ib').count()===3&&await pg.isVisible('#tl-rec .tl-ib[title="توقف ضبط"]')&&await pg.isVisible('#tl-rec .tl-ib.stop'),'minimal recording bar with pause / check / finish');
 // کارها
 await pg.evaluate(()=>{location.hash='#/fill/smp_p_req';});await pg.waitForTimeout(700);
 const f=n=>`.field:has(.lbl:text-is("${n}")) input`;
 await pg.fill(f('نام کالا'),'میز اداری');await pg.keyboard.press('Tab');
 await pg.selectOption('.field:has(.lbl:text-is("فوریت")) select',{label:'فوری'});
 await pg.click('#tl-rec .tl-ib[title^="افزودن بررسی"]');await pg.click('.pg-title, h1, h2');
 // توقف: کارهای این فاصله ضبط نمی‌شوند
 await pg.click('#tl-rec .tl-ib[title="توقف ضبط"]');ok(await pg.isVisible('#tl-rec .tl-ib[title="شروع مجدد ضبط"]'),'pause shows «resume»');
 await pg.fill(f('تعداد'),'99');await pg.keyboard.press('Tab');
 await pg.click('#tl-rec .tl-ib[title="شروع مجدد ضبط"]');
 await pg.fill(f('تعداد'),'3');await pg.keyboard.press('Tab');
 await pg.fill(f('واحد درخواست‌دهنده'),'اداری');await pg.keyboard.press('Tab');
 await pg.click('button:has-text("ذخیره")');await pg.waitForTimeout(600);ok(await pg.evaluate(()=>recordsOf('smp_p_req').length)===1,'form saved while recording');
 // بستن و باز کردن برنامه
 await pg.reload();await pg.waitForTimeout(900);ok(await pg.isVisible('#tl-rec'),'recording continues after the app is reloaded');
 // خروج و ورود دوباره
 await pg.click('.dr-foot button');await pg.waitForTimeout(700);ok(await pg.evaluate(()=>!currentUser()),'signed out during recording');
 await login();
 await pg.evaluate(()=>{location.hash='#/cases';});await pg.waitForTimeout(500);
 await pg.click('#tl-rec .tl-ib.stop');await pg.waitForSelector('dialog[open] input');await pg.fill('dialog[open] input','خرید میز');await pg.click('dialog[open] button:has-text("ذخیره")');
 await pg.waitForTimeout(700);
 const sc=await pg.evaluate(()=>DB.get('testScenarios',[]).find(x=>x.name==='خرید میز'));
 const kinds=sc.steps.map(s=>s.a+(s.a==='rset'?':'+(s.d.lbl||s.d.ph||s.d.type):'')).join(' ');console.log(kinds);
 ok(sc&&sc.kind==='rec'&&sc.data==='real','saved as a recorded scenario that runs on the app itself');
 ok(/rset:نام کالا/.test(kinds)&&/rset:فوریت/.test(kinds)&&/ see /.test(' '+kinds+' ')&&!sc.steps.some(s=>s.v==='99'),'field values, check step recorded; actions while paused skipped');
 const pwStep=sc.steps.find(s=>s.a==='rset'&&s.secret);ok(pwStep&&pwStep.v===''&&!JSON.stringify(sc).includes('1234'),'password recorded as a secret without its value');
 ok(sc.steps.some(s=>s.a==='dlg'&&s.v===true)&&sc.steps.some(s=>s.a==='rclick'&&s.d.text==='ورود'),'sign-out confirmation and sign-in click recorded');
 ok(await pg.evaluate(()=>location.hash.startsWith('#/tests/edit/'))&&(await pg.locator('.tl-step').count())===sc.steps.length,'editor lists the recorded events');
 ok(!(await pg.isVisible('#tl-rec')),'recording bar gone after finishing');
 // پخش روی خود برنامه
 const rcount=()=>pg.evaluate(()=>recordsOf('smp_p_req').length);
 const r0=await rcount();

 await pg.click('button:has-text("اجرای سناریو")');await pg.waitForSelector('dialog[open] input[type=password]');await pg.fill('dialog[open] input[type=password]','1234');await pg.click('dialog[open] button:has-text("ادامه")');
 await pg.waitForSelector('#tl-rec.play');ok(await pg.isVisible('#tl-rec.play .tl-ib.stop'),'playback bar with pause/stop/speed');
 await pg.waitForFunction(()=>!localStorage.getItem('fbo.tlplay')&&!document.getElementById('tl-rec'),null,{timeout:90000});await pg.waitForTimeout(500);
 let run=await pg.evaluate(()=>DB.get('testRuns',[])[0]);console.log(run.res[0].out.replace(/^/gm,'  | '));
 ok(run.kind==='rec'&&run.res[0].ok,'recorded scenario replays successfully on the app ('+run.res[0].pass+' steps)');
 ok(await pg.evaluate(()=>!!currentUser()),'signed back in during playback with the secret password');
 const r1=await rcount();console.log('records',r0,r1);ok(r1===r0+1,'the recorded form submission happened again in real data');
 // ادامهٔ پخش پس از بارگذاری دوباره
 await pg.evaluate(id=>{location.hash='#/tests/edit/'+id;},sc.id);await pg.waitForTimeout(500);
 await pg.click('button:has-text("اجرای سناریو")');await pg.waitForSelector('dialog[open] input[type=password]');await pg.fill('dialog[open] input[type=password]','1234');await pg.click('dialog[open] button:has-text("ادامه")');
 await pg.waitForFunction(()=>{const p=JSON.parse(localStorage.getItem('fbo.tlplay')||'null');return p&&p.i>=4;},null,{timeout:30000});
 await pg.reload();await pg.waitForTimeout(500);ok(await pg.isVisible('#tl-rec.play'),'playback bar back after reload');
 await pg.waitForFunction(()=>!localStorage.getItem('fbo.tlplay'),null,{timeout:90000});await pg.waitForTimeout(500);
 run=await pg.evaluate(()=>DB.get('testRuns',[])[0]);ok(run.res[0].ok,'playback resumed after the reload and finished ('+run.res[0].pass+')');
 // توقف پخش
 await pg.evaluate(id=>{location.hash='#/tests/edit/'+id;},sc.id);await pg.waitForTimeout(500);
 await pg.click('button:has-text("اجرای سناریو")');await pg.fill('dialog[open] input[type=password]','1');await pg.click('dialog[open] button:has-text("ادامه")');
 await pg.waitForSelector('#tl-rec.play');await pg.click('#tl-rec .tl-ib.stop');
 await pg.waitForFunction(()=>!localStorage.getItem('fbo.tlplay'),null,{timeout:20000});
 run=await pg.evaluate(()=>DB.get('testRuns',[])[0]);ok(run.stopped&&!run.res[0].ok,'stop button ends playback');
 console.log('errs',errs);ok(!errs.length,'no page errors');await b.close();app.close();})();
