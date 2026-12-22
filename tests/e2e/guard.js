// نگهبان یکپارچگی، اطلاعات تماس و دامنهٔ مجاز سرور (1.55.0)
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.xml':'application/xml'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:950}});
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});});await pg.reload();await pg.waitForTimeout(500);
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});});await pg.reload();await pg.waitForTimeout(1600);
 const igtxt=await (await fetch(`http://localhost:${app.address().port}/js/ig.js`)).text();
 const dist=/__IG=\{/.test(igtxt); // فهرست یکپارچگی پرشده = نسخهٔ منتشرشده
 console.log('build:',dist?'dist-nama (obfuscated)':'source','| guard globals:',await pg.evaluate(()=>typeof guardSha));
 // اطلاعات تماس در «دربارهٔ برنامه»
 await pg.evaluate(()=>{location.hash='#/about';});await pg.waitForTimeout(500);
 const C=await pg.evaluate(()=>{const c=document.querySelector('.about-contact');return c?{txt:c.textContent,tel:!!c.querySelector('.gc-tel'),mail:!!c.querySelector('a[href^="mailto:"]'),telHref:c.querySelector('a[href^="tel:"]')?.getAttribute('href')}:null;});
 ok(C&&C.tel&&C.mail&&/۰۹۱۱۱۷۷۷۰۸۱|09111777081/.test(C.txt)&&/Mehdi\.yaghoubi@gmail\.com/.test(C.txt),'About → Contact shows the phone and email '+JSON.stringify(C&&C.txt));
 ok(C&&/tel:09111777081/.test(C.telHref||''),'phone is a tel: link');
 // یکپارچگی: برنامه دستکاری تشخیص داده نشده (source: خاموش؛ dist: هش‌ها می‌خوانند)
 ok(await pg.evaluate(()=>!self.__TAMPER&&licState()!=='tamper'),'integrity OK: not flagged as tampered');
 // ۱۲ کلیک پیاپی روی ایکون تلفن ⇒ پنجرهٔ دامنهٔ مجاز سرور
 await pg.evaluate(()=>{const t=document.querySelector('.gc-tel');for(let i=0;i<12;i++)t.dispatchEvent(new MouseEvent('click',{bubbles:true}));});
 await pg.waitForTimeout(400);
 const dlg=await pg.evaluate(()=>{const d=[...document.querySelectorAll('dialog[open]')].pop();return d?{t:d.textContent,inp:!!d.querySelector('input'),allow:!!d.querySelector('.gc-allow')}:null;});
 ok(dlg&&/دامنه/.test(dlg.t)&&dlg.allow,'12 clicks on the phone open the allowed-domain dialog '+(dlg&&dlg.t.slice(0,40)));
 ok(await pg.evaluate(()=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());const t=document.querySelector('.gc-tel');for(let i=0;i<5;i++)t.dispatchEvent(new MouseEvent('click',{bubbles:true}));return !document.querySelector('dialog[open]');}),'fewer than 12 clicks do nothing');
 // شبیه‌سازی دستکاری (توابع نگهبان در هر دو نسخه سراسری‌اند)
 if(await pg.evaluate(()=>typeof guardSha==='function'&&typeof GSALT!=='undefined')){
   const T=await pg.evaluate(async()=>{self.__TAMPER=null;GUARD_DONE=false;self.__IG={'js/26-guard.js':'00deadbeef'};self.__IGK=await guardSha(GSALT+guardCanon(self.__IG));
     await guardIntegrity();return {tamper:!!self.__TAMPER,state:licState(),guard:licGuard('forms'),blocked:licRouteBlocked('builder','new')};});
   ok(T.tamper&&T.state==='tamper','tampered sensitive file ⇒ licState «tamper»');
   ok(T.guard===false&&T.blocked===true,'tamper locks design (licGuard false, design routes blocked)');
   await pg.evaluate(()=>{self.__TAMPER=null;self.__IG=null;GUARD_DONE=true;});
   // کلید بد در فهرست یکپارچگی هم دستکاری است
   const T2=await pg.evaluate(async()=>{self.__TAMPER=null;GUARD_DONE=false;self.__IG={'x':'y'};self.__IGK='wrongkey';await guardIntegrity();return !!self.__TAMPER;});
   ok(T2,'a forged integrity key (IGK) is detected as tampering');
   await pg.evaluate(()=>{self.__TAMPER=null;self.__IG=null;GUARD_DONE=true;});
 }
 if(dist){
   const raw=await (await fetch(`http://localhost:${app.address().port}/js/26-guard.js`)).text();
   ok(!/09111777081|Mehdi\.yaghoubi/.test(raw)&&/_0x/.test(raw),'dist: guard module is obfuscated (contact hidden, names hexadecimal)');
   ok(/__IG=\{/.test(igtxt),'dist: integrity list is populated (hashes verified at load)');
 }
 ok(!errs.length,'no page errors '+errs.join(' | '));
 await b.close();app.close();
})();
