// 1.121.0: بارگذاری فونت در «ظاهر و زبان»، فهرست و پیش‌فرض TinyMCE، فونت جداگانهٔ محتواهای پورتال و انتشار فونت برای بازدیدکننده
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..');
const MIME={'.js':'text/javascript','.html':'text/html','.css':'text/css','.svg':'image/svg+xml'};
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':MIME[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch(),errs=[];const FX=path.join(ROOT,'tests/fixtures/');
 const mk=async vp=>{const ctx=await b.newContext({viewport:vp||{width:1300,height:900}});await ctx.route('**/rest/v1/**',r=>r.abort());await ctx.route('**/fonts.googleapis.com/**',r=>r.abort());await ctx.addInitScript(()=>{try{localStorage.setItem('fb.sample','1');}catch{}});const pg=await ctx.newPage();pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());await pg.goto(`http://localhost:${app.address().port}/`);await pg.waitForFunction(()=>KV_READY);return pg;};
 const pg=await mk(),J=(f,a)=>pg.evaluate(f,a),W=n=>pg.waitForTimeout(n),shot=n=>process.env.SHOT?pg.screenshot({path:process.env.SHOT+'/'+n+'.png'}):null;
 await J(()=>{DB.set('auth',{on:false});});await pg.reload();await pg.waitForFunction(()=>KV_READY);
 const fam=(p,s)=>p.$eval(s,e=>getComputedStyle(e).fontFamily.split(',')[0].replace(/"/g,''));
 // ---- ۱) بارگذاری
 await J(()=>{location.hash='#/settings';});await pg.waitForSelector('.font-card');
 ok(await pg.locator('.font-it').count()===9&&await pg.locator('.font-it.on .font-nm').textContent()==='وزیرمتن','کارت فونت با فونت‌های برنامه');
 await pg.setInputFiles('.font-file',[FX+'AzmoonFa-Regular.ttf']);await pg.waitForSelector('.font-msg.ok');
 let F=await J(()=>DB.get('fonts',[]).map(x=>({fam:x.fam,w:x.w,fmt:x.fmt,size:x.size})));const raw=fs.statSync(FX+'AzmoonFa-Regular.ttf').size;
 ok(F.length===1&&F[0].fam==='Azmoon Fa'&&F[0].w==='400'&&F[0].fmt==='woff'&&F[0].size<raw,'TTF با نام و وزن خودش و فشرده به WOFF: '+raw+' ⇒ '+F[0].size);
 await pg.setInputFiles('.font-file',[FX+'AzmoonFa-Bold.ttf']);await W(500);F=await J(()=>DB.get('fonts',[]).map(x=>x.w));ok(F.join()==='400,700'&&await pg.locator('.font-it').count()===10,'ضخیم به همان خانواده افزوده شد');
 await pg.setInputFiles('.font-file',[FX+'AzmoonFa-Bold.ttf']);await W(500);ok(await J(()=>DB.get('fonts',[]).length)===2,'بارگذاری دوباره جایگزین می‌شود');
 await pg.setInputFiles('.font-file',{name:'x.ttf',mimeType:'font/ttf',buffer:Buffer.alloc(500,7)});await pg.waitForSelector('.font-msg.err');ok(/معتبر نیست/.test(await pg.textContent('.font-msg'))&&await J(()=>DB.get('fonts',[]).length)===2,'فایل نامعتبر رد می‌شود');
 const wd=await J(async()=>{await Promise.all([document.fonts.load('400 40px "Azmoon Fa"','ا'),document.fonts.load('700 40px "Azmoon Fa"','ا')]);const m=w=>{const s=document.createElement('span');s.style.cssText=`position:absolute;font:${w} 100px "Azmoon Fa"`;s.textContent='ااا';document.body.append(s);const r=s.getBoundingClientRect().width;s.remove();return Math.round(r);};return [m(400),m(700)];});ok(wd.join()==='270,360','هر وزن با فایل خودش نمایش داده می‌شود '+wd);
 const w2=await J(async()=>{const r=await fetch('fonts/BHoma.woff2'),x=await fontRead(new File([await r.arrayBuffer()],'B_Nazanin-Bold.woff2'));return [x.fam,x.fmt];});ok(w2.join()==='B Nazanin,woff2','WOFF2: نام از نام فایل '+w2);
 // ---- ۲) انتخاب
 await pg.click('.font-pick[data-k="Azmoon Fa"]');ok(await fam(pg,'body')==='Azmoon Fa'&&await J(()=>DB.get('settings',{}).font==='Azmoon Fa'&&fontDefault()==='Azmoon Fa'),'انتخاب فونت بی‌درنگ اعمال می‌شود');await shot('fonts');
 await pg.click('main button.primary:has-text("ذخیره")');ok(await J(()=>DB.get('settings',{}).font)==='Azmoon Fa','ذخیرهٔ تنظیمات دیگر فونت را عوض نمی‌کند');
 await pg.reload();await pg.waitForFunction(()=>KV_READY);await W(300);ok(await fam(pg,'body')==='Azmoon Fa','پس از باز کردن دوباره');
 // ---- ۳) محتواهای پورتال
 await J(()=>{const p=portalNewPage('خانه',true);p.blocks=[{id:'t',t:'text',text:'الف‌نمونه'},{id:'r',t:'rich',html:'<p>ب‌نمونه</p>'},{id:'u',t:'text',text:'بی‌تنظیم'}];p.layout=[{t:'row',cols:[{w:12,items:[{t:'f',id:'t'}]}]},{t:'f',id:'r'},{t:'f',id:'u'},{t:'heading',text:'سرتیتر'}];portalSave([p]);portalDesigner(portalPages()[0],[]);});
 const sty=async tx=>{const i=await pg.$$eval('.fd-blk',(a,tx)=>{const m=a.filter(x=>x.textContent.includes(tx)||[...x.querySelectorAll('textarea')].some(t=>t.value.includes(tx))).pop();return a.indexOf(m);},tx);await pg.locator('.fd-blk').nth(i).locator('.fd-style').first().click();await pg.waitForSelector('.pg-bg-font');};
 await sty('الف‌نمونه');ok(await pg.locator('.pg-bg-font option').count()===11,'همهٔ فونت‌ها در پنجرهٔ زمینه');await pg.selectOption('.pg-bg-font','B Titr');ok(await fam(pg,'.pg-bg-pvcol')==='B Titr','پیش‌نمایش پنجره');await shot('fontdlg');await pg.click('.pg-bg-ok');await W(300);
 ok(await J(()=>JSON.stringify(portalPages()[0].blocks[0].st))==='{"font":"B Titr"}','فقط فونت ذخیره می‌شود، بدون فاصلهٔ ناخواسته');
 await sty('ب‌نمونه');await pg.selectOption('.pg-bg-font','B Homa');await pg.click('.pg-bg-ok');await W(300);
 await sty('سرتیتر');await pg.selectOption('.pg-bg-font','B Esfehan');await pg.check('.pg-bg-on');await pg.click('.pg-bg-ok');await W(300);
 await sty('سرتیتر');await pg.click('.pg-bg-clear');await W(300);ok(await J(()=>JSON.stringify(portalPages()[0].layout[3].st))==='{"font":"B Esfehan"}','«بدون زمینه» فونت را نگه می‌دارد');
 // TinyMCE
 await pg.click('.fd-canvas .pg-inl-rich');await pg.waitForSelector('.tox-tinymce .tox-mbtn',{timeout:15000});await W(900);
 ok(await J(()=>getComputedStyle(tinymce.activeEditor.getBody()).fontFamily.split(',')[0].replace(/"/g,''))==='B Homa','ویرایشگر با فونت همان محتوا');
 await pg.click('.tox-tbtn--bespoke[data-mce-name=fontfamily]');await pg.waitForSelector('.tox-tinymce-aux .tox-collection__item');const it=await pg.$$eval('.tox-tinymce-aux .tox-collection__item',a=>a.map(x=>x.textContent.trim()));
 ok(it[0]==='B Homa هما (پیش‌فرض)'&&['وزیرمتن','نوتو نسخ','ایران‌سنس','ایران‌یکان','B Titr تیتر','Azmoon Fa','فونت سیستم','Arial'].every(x=>it.includes(x)),'همهٔ فونت‌های «ظاهر و زبان» در فهرست: '+it.slice(0,11).join('، '));await shot('fonttiny');
 await pg.keyboard.press('Escape');await pg.click('.pg-inl-bar button');await W(400);
 await J(()=>{const P=portalPages();delete P[0].blocks[1].st;portalSave(P);portalDesigner(portalPages()[0],[]);});await pg.click('.fd-canvas .pg-inl-rich');await pg.waitForSelector('.tox-tinymce .tox-mbtn',{timeout:15000});await W(900);
 const tb=await J(async()=>{const d=tinymce.activeEditor.getDoc();await d.fonts.ready;return [getComputedStyle(d.body).fontFamily.split(',')[0].replace(/"/g,''),[...d.fonts].some(x=>/Azmoon/.test(x.family)&&x.status==='loaded'),document.querySelector('.tox-tbtn--bespoke[data-mce-name=fontfamily]').textContent];});ok(tb[0]==='Azmoon Fa'&&tb[1]&&/Azmoon Fa/.test(tb[2]),'پیش‌فرض ویرایشگر: فونت «ظاهر و زبان» (بارگذاری‌شده درون ویرایشگر) '+tb.join('، '));await pg.click('.pg-inl-bar button');await W(300);
 // فونت صفحه
 await pg.click('.pg-pagebg');await pg.waitForSelector('.pg-bg-font');await pg.selectOption('.pg-bg-font','ایران‌یکان');await pg.click('.pg-bg-ok');await W(300);ok(await fam(pg,'.fd-canvas .pg-inl-rich')==='IRANYekan Local'&&await fam(pg,'.fd-canvas .fd-head')==='Azmoon Fa','بوم: فونت صفحه فقط روی محتوا');
 await J(()=>{const P=portalPages();P[0].bg={};portalSave(P);location.hash='#/site';});await W(700);
 const S=async p=>p.evaluate(()=>{const f=e=>getComputedStyle(e).fontFamily.split(',')[0].replace(/"/g,'');const x=t=>[...document.querySelectorAll('.pg-text,.pg-rich p,.fl-h')].find(e=>e.textContent.trim()===t);return ['الف‌نمونه','ب‌نمونه','بی‌تنظیم','سرتیتر'].map(t=>f(x(t)));});
 let s=await S(pg);ok(s.join()==='B Titr,Azmoon Fa,Azmoon Fa,B Esfehan','نمای پورتال: هر محتوا با فونت خودش '+s);await shot('fontsite');
 // ---- ۴) بازدیدکننده بدون داده و فونت محلی
 const T=await J(async()=>{const P=portalPages();P[0].blocks[2].st={font:'Azmoon Fa'};portalSave(P);return JSON.stringify(await pgSnapPages(portalPages()));});ok((JSON.parse(T).find(x=>x.id==='__pub').pub.fonts||[]).length===2,'فونت به‌کاررفته منتشر می‌شود');
 {const v=await mk();await v.evaluate(t=>{const o=dirRpc;dirRpc=async(n,a)=>n==='fb_portal_get'?JSON.parse(t):o(n,a);location.hash='#/orgx';},T);await v.waitForTimeout(1000);s=await S(v);ok(s.join()==='B Titr,Azmoon Fa,Azmoon Fa,B Esfehan'&&await v.evaluate(async()=>{await document.fonts.ready;return [...document.fonts].some(x=>/Azmoon/.test(x.family)&&x.status==='loaded');}),'بازدیدکننده همان فونت‌ها را می‌بیند '+s);
  await v.evaluate(()=>{location.hash='#/login';});await v.waitForTimeout(500);ok(await fam(v,'body')==='Vazirmatn Local','بیرون از پورتال فونت خود دستگاه');await v.context().close();}
 // ---- ۵) همگام‌سازی، حذف
 ok(await J(()=>SB_COLLS.includes('fonts')&&[...sbLocal().keys()].filter(k=>/^fonts\//.test(k)).length===3).catch(()=>J(()=>SB_COLLS.includes('fonts'))),'در همگام‌سازی');
 await J(()=>{location.hash='#/settings';});await pg.waitForSelector('.font-del');await pg.click('.font-del');await W(300);ok(await J(()=>DB.get('fonts',[]).filter(x=>x.data).length===0&&DB.get('settings',{}).font==='وزیرمتن')&&await fam(pg,'body')==='Vazirmatn Local','حذف فونت ⇒ بازگشت به وزیرمتن');
 await J(()=>{location.hash='#/site';});await W(500);s=await S(pg);ok(s[2]==='Vazirmatn Local','محتوای با فونت حذف‌شده ⇒ پیش‌فرض');
 await pg.setViewportSize({width:390,height:800});await J(()=>{location.hash='#/settings';});await W(500);ok(await J(()=>document.documentElement.scrollWidth<=391),'موبایل بی‌سرریز');await pg.locator('.font-card').scrollIntoViewIfNeeded();await shot('fontmob');
 ok(!errs.length,'بدون خطای صفحه '+errs.slice(0,2).join(' | '));await b.close();app.close();})().catch(e=>{console.error('FAIL',e);process.exit(1);});
