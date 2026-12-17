// پورتال در نشانی اصلی (1.85.0): ورود فعال و کاربر واردنشده ⇒ اگر پورتال سازمانِ این دستگاه صفحه دارد، نشانی ریشه پورتال را نشان می‌دهد
// و صفحهٔ ورود در #/login است؛ بدون صفحه ⇒ ریشه همان ورود. پس از ورود به داشبورد، و پس از خروج دوباره پورتال.
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const MIME={'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2'};
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':MIME[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const base=`http://localhost:${app.address().port}/`;const b=await chromium.launch();
 const ctx=await b.newContext({viewport:{width:1200,height:850}});const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));
 await ctx.route('**/rest/v1/**',rt=>rt.abort());await ctx.route('**/fonts.googleapis.com/**',rt=>rt.abort());
 // پس از KV_READY، مسیریابی نخست پس از rmBoot (ناهمگام) انجام می‌شود؛ تا رسم صفحهٔ ورود یا پورتال صبر شود (زیر بار CI بیش از ۳۵۰ms)
 const boot=async()=>{await pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY,null,{timeout:20000});await pg.waitForFunction(()=>!!document.querySelector('#app .login, #app .pg-pub, #app .bar'),null,{timeout:20000});await pg.waitForTimeout(150);};
 await pg.goto(base);await boot();
 await pg.evaluate(async()=>{const c=await makeCred('adminpass1');DB.set('users',[{id:'ua',name:'مدیر',username:'admin',roles:['مدیر کل'],active:true,...c}]);DB.set('auth',{on:true});DB.set('portal',[]);clearSession();});
 await pg.goto(base+'#/');await pg.reload();await boot();
 ok(await pg.$('.login')!==null&&await pg.$('.pg-pub')===null,'پورتال بدون صفحه: نشانی اصلی همان صفحهٔ ورود است');
 ok(await pg.$('.login-site')===null,'بدون پورتال پیوند «بازگشت به صفحهٔ اصلی» در ورود نیست');
 // افزودن صفحه به پورتال سازمانِ همین دستگاه (سازمان پیش‌فرض)
 await pg.evaluate(()=>{const P=[{id:'h1',home:true,title:'خانه',blocks:[{id:'t1',t:'text',text:'به سایت ما خوش آمدید'},{id:'l1',t:'link',pageId:'h2',label:''},{id:'lg',t:'login',label:'ورود کارکنان',look:'plain',align:'center',icon:true}],layout:[{t:'f',id:'t1'},{t:'f',id:'l1'},{t:'f',id:'lg'}]},
   {id:'h2',title:'دربارهٔ ما',blocks:[{id:'t2',t:'text',text:'متن دربارهٔ ما'}],layout:[{t:'f',id:'t2'}]}];DB.set('portal',P);});
 await pg.reload();await boot();
 ok(await pg.$('.pg-pub')!==null&&await pg.$('.login')===null&&/به سایت ما خوش آمدید/.test(await pg.textContent('#app')),'پورتال صفحه دارد: نشانی اصلی (#/) پورتال را به‌جای ورود نشان می‌دهد');
 ok(await pg.$('.pg-pub-bar .pg-login')===null,'نوار بالای پورتال دکمهٔ ثابت ورود ندارد');
 ok(await pg.$eval('.pg-pub .pg-page .pg-login',a=>a.getAttribute('href')==='#/login'&&/ورود کارکنان/.test(a.textContent)&&!a.classList.contains('primary')&&getComputedStyle(a.parentElement).justifyContent==='center'),'محتوای «ورود به سیستم» در جای خودش در صفحه: متن، ظاهر و جای‌گیری دلخواه و نشانی #/login');
 await pg.screenshot({path:path.join(SHOTS,'rootportal-home.png')});
 // پیمایش به صفحهٔ دوم ⇒ #/site/h2 و دکمهٔ خانه
 await pg.click('.pg-pub a:has-text("دربارهٔ ما"), .pg-pub button:has-text("دربارهٔ ما")');await pg.waitForTimeout(300);
 ok(/#\/site\/h2$/.test(pg.url())&&/متن دربارهٔ ما/.test(await pg.textContent('#app')),'پیمایش در پورتال اصلی: #/site/h2');
 await pg.click('.pg-pub-bar a:has-text("خانه")');await pg.waitForTimeout(300);
 ok(/به سایت ما خوش آمدید/.test(await pg.textContent('#app')),'دکمهٔ «خانه» به صفحهٔ اصلی پورتال برگشت');
 // ورود
 await pg.click('.pg-page .pg-login');await pg.waitForTimeout(300);
 ok(/#\/login$/.test(pg.url())&&await pg.$('.login input[autocomplete=username]')!==null,'#/login صفحهٔ ورود را نشان می‌دهد');
 ok(await pg.$('.login-site a[href="#/"]')!==null,'صفحهٔ ورود پیوند «بازگشت به صفحهٔ اصلی» دارد');
 await pg.fill('.login input[autocomplete=username]','admin');await pg.fill('.login input[type=password]','adminpass1');await pg.click('.login .btn.primary');await pg.waitForTimeout(700);
 ok(await pg.evaluate(()=>!!currentUser())&&await pg.$('.pg-pub')===null&&await pg.$('.login')===null&&/#\/$/.test(pg.url()),'پس از ورود: داشبورد برنامه در #/ (نه پورتال)');
 // کاربر واردشده: همان محتوا «رفتن به برنامه» به #/ می‌شود
 await pg.evaluate(()=>{location.hash='#/site';});await pg.waitForTimeout(300);
 ok(await pg.$eval('.pg-page .pg-login',a=>a.getAttribute('href')==='#/'&&/رفتن به برنامه/.test(a.textContent)),'کاربر واردشده: «رفتن به برنامه» به‌جای ورود');
 // پورتال برای کاربر واردشده هم در #/site در دسترس است
 await pg.evaluate(()=>{location.hash='#/site/h2';});await pg.waitForTimeout(300);
 ok(/متن دربارهٔ ما/.test(await pg.textContent('#app')),'کاربر واردشده هم #/site/<صفحه> را می‌بیند');
 // خروج ⇒ نشانی اصلی دوباره پورتال
 await pg.evaluate(()=>{location.hash='#/';});await pg.waitForTimeout(200);await pg.evaluate(()=>logout());await pg.waitForTimeout(400);
 ok(await pg.$('.pg-pub')!==null&&await pg.$('.login')===null,'پس از خروج: نشانی اصلی دوباره پورتال');
 // نشانی‌های دیگر برنامه بدون ورود همچنان صفحهٔ ورود
 await pg.evaluate(()=>{location.hash='#/forms';});await pg.waitForTimeout(300);
 ok(await pg.$('.login')!==null,'#/forms بدون ورود ⇒ صفحهٔ ورود (نه پورتال)');
 // حذف همهٔ صفحه‌ها ⇒ ریشه دوباره ورود
 await pg.evaluate(()=>{DB.set('portal',[]);location.hash='#/';route();});await pg.waitForTimeout(300);
 ok(await pg.$('.login')!==null&&await pg.$('.pg-pub')===null,'حذف صفحه‌ها ⇒ نشانی اصلی دوباره صفحهٔ ورود');
 // ورود غیرفعال: نشانی اصلی همان داشبورد (پورتال جای آن را نمی‌گیرد)
 await pg.evaluate(()=>{DB.set('portal',[{id:'h1',home:true,title:'خانه',blocks:[],layout:[]}]);DB.set('auth',{on:false});location.hash='#/';route();});await pg.waitForTimeout(300);
 ok(await pg.$('.pg-pub')===null,'ورود غیرفعال: نشانی اصلی داشبورد است، نه پورتال');
 // طراح: ابزار «ورود به سیستم» و پنجرهٔ تنظیم آن؛ هشدار صفحهٔ مدیریت وقتی هیچ صفحه پیوند ورود ندارد
 await pg.evaluate(()=>{DB.set('auth',{on:false});DB.set('portal',[{id:'h1',home:true,title:'خانه',blocks:[],layout:[]}]);location.hash='#/portal';});await pg.waitForTimeout(400);
 ok(await pg.$('.pg-nologin')!==null,'صفحهٔ «پورتال سازمان»: هشدار نبود پیوند ورود');
 await pg.evaluate(()=>portalDesigner(portalPages()[0],[]));await pg.waitForTimeout(300);
 ok(await pg.$('.fd-pi[data-k="login"]')!==null,'جعبه‌ابزار طراح: محتوای «ورود به سیستم»');
 await pg.evaluate(()=>document.querySelector('.fd-pi[data-k="login"]').scrollIntoView());await pg.click('.fd-pi[data-k="login"]');await pg.waitForSelector('dialog[open] [data-k="look"]');
 await pg.fill('dialog[open] [data-k="label"]','ورود اعضا');await pg.selectOption('dialog[open] [data-k="look"]','link');await pg.selectOption('dialog[open] [data-k="align"]','end');
 await pg.evaluate(()=>[...document.querySelectorAll('dialog[open] .dlg-foot .btn')].find(x=>x.textContent.trim()==='ذخیره').click());await pg.waitForTimeout(300);
 ok(await pg.evaluate(()=>{const b=portalPages()[0].blocks.find(x=>x.t==='login');return b&&b.label==='ورود اعضا'&&b.look==='link'&&b.align==='end';}),'محتوای ورود با متن، ظاهر «پیوند متنی» و جای‌گیری چپ ذخیره شد');
 await pg.evaluate(()=>viewPortal());await pg.waitForTimeout(200);
 ok(await pg.$('.pg-nologin')===null,'با افزودن پیوند ورود، هشدار برداشته شد');
 // شبکهٔ کند: ماژول پورتال دیرتر از آمادگی IndexedDB برسد ⇒ نخستین مسیریابی باید منتظر بماند (پیش‌تر صفحهٔ ورود می‌آمد)
 {const c2=await b.newContext({viewport:{width:1000,height:700},serviceWorkers:'block'});const p2=await c2.newPage();
  await c2.route('**/fonts.googleapis.com/**',rt=>rt.abort());await c2.route('**/rest/v1/**',rt=>rt.abort());
  let slow=false;await c2.route('**/js/28-portal.js',async rt=>{if(slow)await new Promise(r=>setTimeout(r,1800));await rt.continue();}); // پیش از نخستین بارگذاری تا از حافظهٔ نهان نیاید
  await p2.goto(base);await p2.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY,null,{timeout:20000});
  await p2.evaluate(async()=>{const c=await makeCred('adminpass1');DB.set('users',[{id:'ua',name:'مدیر',username:'admin',roles:['مدیر کل'],active:true,...c}]);DB.set('auth',{on:true});clearSession();
    DB.set('portal',[{id:'h1',home:true,title:'خانه',blocks:[{id:'t1',t:'text',text:'پورتال با شبکهٔ کند'}],layout:[{t:'f',id:'t1'}]}]);});
  slow=true;
  await p2.reload();await p2.waitForFunction(()=>!!document.querySelector('#app .login, #app .pg-pub'),null,{timeout:20000});await p2.waitForTimeout(200);
  ok(await p2.$('.pg-pub')!==null&&/پورتال با شبکهٔ کند/.test(await p2.textContent('#app')),'شبکهٔ کند (ماژول پورتال ۱٫۸ ثانیه دیرتر): نشانی اصلی باز هم پورتال را نشان می‌دهد، نه صفحهٔ ورود');
  await c2.close();}
 ok(!errs.length,'بدون خطای جاوااسکریپت'+(errs.length?': '+errs.join(' | '):''));
 await b.close();app.close();
})().catch(e=>{console.error(e);process.exit(1);});
