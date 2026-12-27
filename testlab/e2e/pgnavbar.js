// نوار پیمایش پورتال (1.88.0): چیدمان از سمت آغاز زبان (راست‌به‌چپ/چپ‌به‌راست)، جای منو، و زیرمنوهای تودرتو
// (کلیک/hover، سطح سوم کنار سطح دوم، Escape و کلیک بیرون، موبایل، ویرایشگر «＋ زیرمنو»)
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const MIME={'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2'};
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':MIME[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1200,height:800}});
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await ctx.route('**/rest/v1/**',rt=>rt.abort());await ctx.route('**/fonts.googleapis.com/**',rt=>rt.abort());
 const boot=async()=>{await pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY,null,{timeout:20000});await pg.waitForTimeout(300);};
 await pg.goto(`http://localhost:${app.address().port}/`);await boot();
 await pg.evaluate(()=>{DB.set('auth',{on:false});});await pg.reload();await boot();
 const NAV={id:'n',t:'navbar',brand:'سازمان نمونه',look:'light',items:[{label:'خانه',kind:'page',pageId:'h'},
   {label:'خدمات',kind:'none',children:[{label:'آموزش',kind:'page',pageId:'p2'},{label:'مشاوره',kind:'none',children:[{label:'حقوقی',kind:'url',url:'https://law.example.ir'},{label:'مالی',kind:'page',pageId:'p3'}]}]},
   {label:'تماس',kind:'url',url:'https://b.example.ir'}]};
 const show=async(nav,w)=>{await pg.setViewportSize({width:w||1200,height:800});await pg.evaluate(n=>{const P=[{id:'h',home:true,title:'خانه',blocks:[n,{id:'t',t:'text',text:'متن خانه'}],layout:[{t:'f',id:'n'},{t:'f',id:'t'}]},
   {id:'p2',title:'آموزش',blocks:[{id:'t2',t:'text',text:'صفحهٔ آموزش'}],layout:[{t:'f',id:'t2'}]},{id:'p3',title:'مالی',blocks:[{id:'t3',t:'text',text:'صفحهٔ مالی'}],layout:[{t:'f',id:'t3'}]}];
   DB.set('portal',P);history.replaceState(null,'','#/site');viewPortalHome('');},nav);await pg.waitForTimeout(300);};
 const R=sel=>pg.$eval(sel,e=>{const r=e.getBoundingClientRect();return {l:r.left,r:r.right,t:r.top,b:r.bottom,w:r.width,h:r.height,cx:r.left+r.width/2,cy:r.top+r.height/2};});
 const visible=sel=>pg.evaluate(sel=>{const e=document.querySelector(sel);if(!e||getComputedStyle(e).display==='none')return false;const r=e.getBoundingClientRect();if(r.width<4)return false;const t=document.elementFromPoint(r.left+r.width/2,r.top+Math.min(14,r.height/2));return !!t&&e.contains(t);},sel);

 // ۰) بالای صفحه‌های پورتال: بدون عنوان سازمان، خط زیر آن و دکمهٔ ورود؛ در زیرصفحه فقط پیوند کوچک «خانه»
 await show(NAV);
 ok(await pg.evaluate(()=>{const p=document.querySelector('.pg-pub');return !p.querySelector('.pg-pub-bar,.pg-pub-brand,.pg-logo')&&p.firstElementChild.classList.contains('pg-page');}),'صفحهٔ خانه: بدون عنوان سازمان و خط زیر آن؛ صفحه از بالای کادر آغاز می‌شود');
 await pg.evaluate(()=>{location.hash='#/site/p2';});await pg.waitForTimeout(300);
 ok(await pg.evaluate(()=>{const b=document.querySelector('.pg-pub .pg-pub-bar-min');return !!b&&!document.querySelector('.pg-pub .pg-pub-brand')&&getComputedStyle(b).borderBottomStyle==='none'&&/خانه/.test(b.textContent);}),'زیرصفحه: فقط پیوند کوچک «خانه» بی‌خط');
 // ۱) راست‌به‌چپ: منو کنار عنوان (سمت راست)، نه رانده‌شده به چپ
 await show(NAV);
 const rtl={nav:await R('.pg-pub .pg-navbar'),brand:await R('.pg-pub .pg-nb-brand'),menu:await R('.pg-pub .pg-nb-menu'),dir:await pg.$eval('.pg-pub .pg-navbar',e=>getComputedStyle(e).direction)};
 ok(rtl.dir==='rtl'&&rtl.brand.r>rtl.nav.cx&&rtl.menu.r<rtl.brand.l&&rtl.brand.l-rtl.menu.r<40,'راست‌به‌چپ: عنوان در راست و منو بلافاصله کنار آن (فاصله '+Math.round(rtl.brand.l-rtl.menu.r)+'px)');
 const order=await pg.$$eval('.pg-pub .pg-nb-menu>li',ls=>ls.map(l=>Math.round(l.getBoundingClientRect().left)));
 ok(order[0]>order[1]&&order[1]>order[2],'ترتیب موردها از راست به چپ');
 await pg.screenshot({path:path.join(SHOTS,'pgnavbar-rtl.png'),clip:{x:0,y:0,width:1200,height:320}});
 // جای منو: انتها / وسط
 await show({...NAV,align:'end'});const e1=await R('.pg-pub .pg-nb-menu'),n1=await R('.pg-pub .pg-navbar');
 ok(e1.l-n1.l<40,'جای منو «انتهای سطر»: منو در سمت چپ نوار');
 await show({...NAV,align:'center'});const c1=await R('.pg-pub .pg-nb-menu'),cn=await R('.pg-pub .pg-navbar');
 ok(Math.abs(c1.cx-cn.cx)<160&&c1.r<(await R('.pg-pub .pg-nb-brand')).l,'جای منو «وسط»');
 // چپ‌به‌راست (رابط انگلیسی)
 await pg.evaluate(()=>{document.documentElement.dir='ltr';});await show(NAV);
 const ltr={nav:await R('.pg-pub .pg-navbar'),brand:await R('.pg-pub .pg-nb-brand'),menu:await R('.pg-pub .pg-nb-menu')};
 ok(ltr.brand.l<ltr.nav.cx&&ltr.menu.l>ltr.brand.r&&ltr.menu.l-ltr.brand.r<40,'چپ‌به‌راست: عنوان در چپ و منو کنار آن');
 await pg.evaluate(()=>{document.documentElement.dir='rtl';});

 // ۲) زیرمنو با کلیک
 await show(NAV);
 ok(!(await visible('.pg-pub .pg-nb-has .pg-nb-sub')),'زیرمنو در آغاز بسته است');
 await pg.click('.pg-pub .pg-nb-menu>li.pg-nb-has>.pg-nb-row>.pg-nb-car');await pg.waitForTimeout(150);
 ok(await visible('.pg-pub .pg-nb-menu>li.pg-nb-has>.pg-nb-sub'),'کلیک روی پیکان «خدمات»: زیرمنو باز و رو (بریده‌نشده)');
 const sub=await R('.pg-pub .pg-nb-menu>li.pg-nb-has>.pg-nb-sub'),par=await R('.pg-pub .pg-nb-menu>li.pg-nb-has');
 ok(sub.t>=par.b-2&&Math.abs(sub.r-par.r)<4,'زیرمنو زیر مورد و هم‌تراز با سمت راست آن');
 ok(await pg.$eval('.pg-pub .pg-nb-menu>li.pg-nb-has>.pg-nb-row>.pg-nb-car',e=>e.getAttribute('aria-expanded'))==='true','aria-expanded=true');
 // سطح سوم کنار سطح دوم (سمت چپ در راست‌به‌چپ)
 await pg.click('.pg-pub .pg-nb-sub li.pg-nb-has>.pg-nb-row>.pg-nb-ptg');await pg.waitForTimeout(150);
 const s3=await R('.pg-pub .pg-nb-sub .pg-nb-sub'),s2=await R('.pg-pub .pg-nb-menu>li.pg-nb-has>.pg-nb-sub');
 ok(await visible('.pg-pub .pg-nb-sub .pg-nb-sub')&&s3.r<=s2.l+8,'سطح سوم («مشاوره» ← حقوقی/مالی) کنار سطح دوم و در سمت چپ آن باز شد');
 ok(await pg.$eval('.pg-pub .pg-nb-sub li.pg-nb-has>.pg-nb-row>.pg-nb-car svg',e=>{const m=new DOMMatrix(getComputedStyle(e).transform);return Math.round(Math.atan2(m.b,m.a)*180/Math.PI)===90;}),'پیکان سطح دوم رو به چپ (سمت باز شدن سطح سوم در راست‌به‌چپ)');
 await pg.screenshot({path:path.join(SHOTS,'pgnavbar-sub.png'),clip:{x:0,y:0,width:1200,height:320}});
 // پیوند درون زیرمنو ⇒ صفحه
 await pg.click('.pg-pub .pg-nb-sub .pg-nb-sub a:has-text("مالی")');await pg.waitForTimeout(300);
 ok(/#\/site\/p3$/.test(pg.url())&&/صفحهٔ مالی/.test(await pg.textContent('#app')),'پیوند «مالی» در زیرمنوی سطح سوم به صفحهٔ مالی رفت');
 // Escape و کلیک بیرون
 await show(NAV);await pg.click('.pg-pub .pg-nb-menu>li.pg-nb-has>.pg-nb-row>.pg-nb-car');await pg.keyboard.press('Escape');await pg.waitForTimeout(100);
 ok(!(await visible('.pg-pub .pg-nb-menu>li.pg-nb-has>.pg-nb-sub')),'Escape زیرمنو را بست');
 await pg.click('.pg-pub .pg-nb-menu>li.pg-nb-has>.pg-nb-row>.pg-nb-car');await pg.mouse.click(600,600);await pg.waitForTimeout(100);
 ok(!(await visible('.pg-pub .pg-nb-menu>li.pg-nb-has>.pg-nb-sub')),'کلیک بیرون زیرمنو را بست');
 // hover روی رایانه
 const hp=await R('.pg-pub .pg-nb-menu>li.pg-nb-has>.pg-nb-row');await pg.mouse.move(hp.cx,hp.cy);await pg.waitForTimeout(150);
 ok(await visible('.pg-pub .pg-nb-menu>li.pg-nb-has>.pg-nb-sub'),'بردن ماوس روی «خدمات» زیرمنو را باز می‌کند');
 await pg.mouse.move(600,600);await pg.waitForTimeout(100);
 // ۳) موبایل: ☰ و زیرمنوی درون‌خطی
 await show(NAV,390);
 ok(!(await visible('.pg-pub .pg-nb-menu')),'موبایل: منو پشت ☰');
 await pg.click('.pg-pub .pg-nb-tg');await pg.waitForTimeout(100);
 await pg.click('.pg-pub .pg-nb-menu>li.pg-nb-has>.pg-nb-row>.pg-nb-car');await pg.waitForTimeout(150);
 const ms=await pg.$eval('.pg-pub .pg-nb-menu>li.pg-nb-has>.pg-nb-sub',e=>({pos:getComputedStyle(e).position,disp:getComputedStyle(e).display}));
 ok(ms.pos==='static'&&ms.disp!=='none'&&await visible('.pg-pub .pg-nb-menu>li.pg-nb-has>.pg-nb-sub a'),'موبایل: زیرمنو زیر همان مورد (درون‌خطی) باز شد');
 await pg.screenshot({path:path.join(SHOTS,'pgnavbar-mobile.png')});
 await pg.setViewportSize({width:1200,height:800});

 // ۴) ویرایشگر: «＋ زیرمنو»، سرگروه بدون پیوند، جای منو
 await pg.evaluate(()=>{DB.set('portal',[{id:'h',home:true,title:'خانه',blocks:[{id:'n',t:'navbar',brand:'',look:'light',items:[{label:'خدمات',kind:'none'}]}],layout:[{t:'f',id:'n'}]},{id:'p2',title:'آموزش',blocks:[],layout:[]}]);
   window.__B=JSON.parse(JSON.stringify(portalPages()[0].blocks[0]));portalBlockEdit(window.__B,o=>{window.__OK=o;},{page:portalPages()[0]});});
 await pg.waitForSelector('dialog[open] .pg-nb-ed');
 await pg.click('dialog[open] .pg-nb-addsub');await pg.waitForTimeout(100);
 ok(await pg.$$eval('dialog[open] .pg-nb-ed .pg-ed-row',r=>r.length)===2&&await pg.$('dialog[open] .pg-nb-lv1')!==null,'«＋ زیرمنو» یک ردیف تورفته زیر مورد افزود');
 await pg.evaluate(()=>{const r=document.querySelector('dialog[open] .pg-nb-lv1');r.querySelector('input').value='آموزش';r.querySelector('input').dispatchEvent(new Event('input'));
   const s=[...r.querySelectorAll('select:not(.pg-to)')].pop();s.value='p2';s.dispatchEvent(new Event('change'));});
 await pg.click('dialog[open] .pg-nb-lv1 .pg-nb-addsub');await pg.waitForTimeout(100); // زیرمنوی سطح سوم خالی ⇒ هنگام ذخیره حذف می‌شود
 ok(await pg.$('dialog[open] .pg-nb-lv2 .pg-nb-addsub')===null,'سطح سوم دکمهٔ «＋ زیرمنو» ندارد (حداکثر سه سطح)');
 await pg.selectOption('dialog[open] [data-k="align"]','end');
 await pg.evaluate(()=>[...document.querySelectorAll('dialog[open] .dlg-foot .btn')].find(x=>x.textContent.trim()==='ذخیره').click());await pg.waitForTimeout(200);
 const sv=await pg.evaluate(()=>({ok:window.__OK,items:window.__B.items,al:window.__B.align}));
 ok(sv.ok&&sv.al==='end'&&sv.items.length===1&&sv.items[0].kind==='none'&&sv.items[0].children.length===1&&sv.items[0].children[0].pageId==='p2'&&!sv.items[0].children[0].children,'ذخیره: سرگروه «خدمات» بدون پیوند با زیرمنوی «آموزش»؛ زیرمنوی خالی حذف شد؛ جای منو «انتها»');
 ok(!errs.length,'بدون خطای جاوااسکریپت'+(errs.length?': '+errs.slice(0,3).join(' | '):''));
 await b.close();app.close();
})().catch(e=>{console.error(e);process.exit(1);});
