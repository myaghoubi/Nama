// پورتال (1.82.0): آکاردئون در چیدمان، نوار پیمایش و پیوند در محتوا، منبع دادهٔ رکوردهای فرم برای زبانه/آکاردئون/نوار پیمایش، انتخاب نقطه/ناحیه برای نقشه
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:950}});
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await ctx.route('**/tile.openstreetmap.org/**',rt=>rt.fulfill({status:204,body:''}));
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY,null,{timeout:20000});
 await pg.evaluate(()=>{DB.set('auth',{on:false});});await pg.reload();await pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY,null,{timeout:20000});
 await pg.evaluate(()=>{const F=(id,l,t)=>({id,label:l,type:t||'text'});
   Store.forms=[{id:'news',title:'اخبار',fields:[F('t','عنوان'),F('d','شرح','textarea'),F('u','آدرس'),F('c','دسته')]}];
   setRecords('news',[1,2,3,4].map(i=>({id:'r'+i,createdAt:i,data:{t:'خبر '+i,d:'متن '+i,u:'https://example.com/'+i,c:i%2?'فرد':'زوج'}})));
   orgPut({id:'o1',name:'سازمان'});ORG_ID='o1';DB.set('portal',[]);});
 const tap=async(sel)=>{const bb=await pg.$eval(sel,el=>{el.scrollIntoView({block:'center'});const r=el.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};});await pg.mouse.move(bb.x,bb.y);await pg.mouse.down();await pg.mouse.up();await pg.waitForTimeout(200);};
 const dlgBtn=t=>pg.evaluate(t=>{const d=[...document.querySelectorAll('dialog[open]')].pop();[...d.querySelectorAll('.btn')].find(x=>x.textContent.trim()===t).click();},t);
 const txt=()=>pg.evaluate(()=>document.querySelector('#app').innerText);

 // ۱) جعبه‌ابزار
 await pg.evaluate(()=>{const p=portalNewPage('خانه',true);portalSave([p]);portalDesigner(p,[]);});await pg.waitForTimeout(300);
 const keys=await pg.evaluate(()=>[...document.querySelectorAll('.fd-pi')].map(b=>b.dataset.k));
 ok(['acc','tabs','navbar','hlink','map'].every(k=>keys.includes(k)),'جعبه‌ابزار: آکاردئون/زبانه در چیدمان و نوار پیمایش/پیوند در محتوا');

 // ۲) آکاردئون دستی در بوم با ناحیه‌های رها کردن
 await tap('.fd-pi[data-k="acc"]');
 const L=()=>pg.evaluate(()=>portalPages()[0].layout);
 ok(await pg.evaluate(()=>{const n=portalPages()[0].layout[0];return n.t==='tabs'&&n.style==='acc'&&n.tabs.length===2;})&&await pg.$('.fd-canvas .fl-acc details[open] .fd-zone')!==null,'آکاردئون (tabs با style:acc) افزوده شد و بخش‌هایش ناحیهٔ رها کردن دارند');
 // محتوا داخل بخش دوم
 await pg.evaluate(()=>document.querySelectorAll('.fd-canvas .fl-acc .fd-zone .fd-ph')[1].click());await pg.waitForTimeout(150);
 await tap('.fd-pi[data-k="text"]');await pg.waitForTimeout(150);await pg.keyboard.type('داخل بخش دوم');await pg.evaluate(()=>document.activeElement.blur());await pg.waitForTimeout(250);
 ok(await pg.evaluate(()=>portalPages()[0].layout[0].tabs[1].items.length===1),'بلوک متن درون بخش دوم آکاردئون قرار گرفت');

 // ۳) ویژگی‌ها: تبدیل به منبع رکوردها
 await pg.evaluate(()=>document.querySelector('.fd-canvas>.fd-zone>.fd-blk>.fd-bar button[aria-label="ویرایش"]').click());await pg.waitForTimeout(200);
 ok(await pg.evaluate(()=>{const d=document.querySelector('dialog[open]');return !!d.querySelector('[data-k=style]')&&!!d.querySelector('[data-k=src]')&&d.querySelector('[data-k=multi]').closest('.pg-ed-list').offsetParent!==null;}),'گفتگوی آکاردئون: نوع، منبع و گزینه‌های آکاردئون');
 await pg.evaluate(()=>{const d=document.querySelector('dialog[open]');const s=d.querySelector('[data-k=src]');s.value='rec';s.dispatchEvent(new Event('change'));
   const f=d.querySelector('[data-k=form]');f.value='news';f.dispatchEvent(new Event('change'));});await pg.waitForTimeout(100);
 await pg.evaluate(()=>{const d=document.querySelector('dialog[open]');d.querySelector('[data-k=title]').value='t';d.querySelector('input[data-f=d]').checked=true;
   d.querySelector('[data-k=sort]').value='t';d.querySelector('[data-k=dir]').value='asc';d.querySelector('[data-k=limit]').value='3';});
 await dlgBtn('تأیید');await pg.waitForTimeout(200);
 const n0=(await L())[0];
 ok(n0.src&&n0.src.formId==='news'&&n0.src.titleF==='t'&&JSON.stringify(n0.src.bodyF)==='["d"]'&&n0.src.limit===3,'منبع دادهٔ رکوردها ذخیره شد');
 ok(JSON.stringify(await pg.evaluate(()=>[...document.querySelectorAll('.fd-canvas .pg-srcchips .pg-chip')].map(x=>x.textContent)))==='["خبر 1","خبر 2","خبر 3"]','بوم: پیش‌نمایش عنوان بخش‌ها از رکوردها (مرتب صعودی، حداکثر ۳)');
 ok((await L())[0].tabs[1].items.length===1,'محتوای دستی قبلی حفظ شد (برای بازگشت به حالت دستی)');

 // ۴) نمای عمومی: آکاردئون رکوردی + رفتار تک‌بخشی
 await pg.evaluate(()=>{const p=portalPages()[0];p.blocks.push({id:'ta',t:'text',text:'الف'},{id:'tb',t:'text',text:'ب'});
   p.layout.push({t:'tabs',style:'acc',open:0,tabs:[{title:'بخش الف',items:[{t:'f',id:'ta'}]},{title:'بخش ب',items:[{t:'f',id:'tb'}]}]},
     {t:'tabs',style:'acc',multi:true,open:-1,tabs:[{title:'چندتایی ۱',items:[]},{title:'چندتایی ۲',items:[]}]},
     {t:'tabs',tabs:[{title:'x',items:[]}],src:{formId:'news',titleF:'t',bodyF:['d'],fF:'c',fV:'زوج',dir:'desc'}});
   portalSave([p]);location.hash='#/x';location.hash='#/o1';});await pg.waitForTimeout(400);
 const acc=await pg.evaluate(()=>[...document.querySelectorAll('.pg-page>.fl-acc')].map(a=>[...a.querySelectorAll(':scope>details')].map(d=>({t:d.querySelector('summary').textContent,o:d.open}))));
 ok(JSON.stringify(acc[0].map(x=>x.t))==='["خبر 1","خبر 2","خبر 3"]'&&acc[0][0].o&&!acc[0][1].o,'آکاردئون رکوردی در نمای عمومی، بخش اول باز');
 ok((await txt()).includes('متن 1'),'بدنهٔ بخش، فیلدهای انتخاب‌شدهٔ رکورد را نشان می‌دهد');
 await pg.evaluate(()=>{const a=document.querySelectorAll('.pg-page>.fl-acc')[1];a.querySelectorAll('summary')[1].click();});await pg.waitForTimeout(150);
 ok(await pg.evaluate(()=>{const d=document.querySelectorAll('.pg-page>.fl-acc')[1].querySelectorAll(':scope>details');return !d[0].open&&d[1].open;}),'آکاردئون عادی: باز کردن یک بخش بقیه را می‌بندد');
 await pg.evaluate(()=>{const a=document.querySelectorAll('.pg-page>.fl-acc')[2];a.querySelectorAll('summary')[0].click();a.querySelectorAll('summary')[1].click();});await pg.waitForTimeout(150);
 ok(await pg.evaluate(()=>{const d=document.querySelectorAll('.pg-page>.fl-acc')[2].querySelectorAll(':scope>details');return d[0].open&&d[1].open;}),'آکاردئون «چند بخش هم‌زمان»: هر دو باز می‌مانند (و هیچ‌کدام در آغاز باز نبود)');
 ok(JSON.stringify(await pg.evaluate(()=>[...document.querySelectorAll('.pg-page>.fl-tabs .fl-tab')].map(x=>x.textContent)))==='["خبر 4","خبر 2"]','زبانه‌های رکوردی با پالایش «زوج» و ترتیب نزولی');
 // داده‌ها زنده‌اند
 await pg.evaluate(()=>{setRecords('news',[...recordsOf('news'),{id:'r6',createdAt:6,data:{t:'خبر 6',d:'متن 6',c:'زوج'}}]);location.hash='#/x';location.hash='#/o1';});await pg.waitForTimeout(300);
 ok((await pg.evaluate(()=>[...document.querySelectorAll('.pg-page>.fl-tabs .fl-tab')].map(x=>x.textContent)))[0]==='خبر 6','رکورد تازه بی‌درنگ در زبانه‌ها دیده می‌شود');

 // ۵) انتشار: عکس لحظه‌ای برای بازدیدکنندهٔ بدون فرم + به‌روزرسانی آینه با تغییر رکوردها
 const snap=await pg.evaluate(async()=>{const s=await pgSnapPages(portalPages());const n=s[0].layout.find(x=>x.src&&x.style==='acc');return {n:n._snap.length,t:n._snap[0].title,b:n._snap[0].body,orig:!portalPages()[0].layout[0]._snap};});
 ok(snap.n===3&&snap.t==='خبر 1'&&JSON.stringify(snap.b)==='[["شرح","متن 1"]]'&&snap.orig,'pgSnapPages عکس لحظه‌ای رکوردها را به رونوشت انتشار ضمیمه می‌کند (دادهٔ محلی دست‌نخورده)');
 const remote=await pg.evaluate(async()=>{const data=await pgSnapPages(portalPages());const keep=Store.forms;Store.forms=[];
   window.dirRpc=async(fn,a)=>fn==='fb_portal_get'&&a.o==='other_org'?data:null;location.hash='#/other_org';await new Promise(r=>setTimeout(r,400));
   const t=[...document.querySelectorAll('.pg-page>.fl-acc')][0];const r={titles:t?[...t.querySelectorAll('summary')].map(x=>x.textContent):[],body:document.querySelector('#app').innerText.includes('متن 1')};Store.forms=keep;return r;});
 ok(JSON.stringify(remote.titles)==='["خبر 1","خبر 2","خبر 3"]'&&remote.body,'بازدیدکنندهٔ بدون فرم/رکورد: آکاردئون از عکس لحظه‌ای آینه نمایش داده می‌شود');
 const pushed=await pg.evaluate(()=>{let n=0;const keep=window.portalSchedulePush;window.portalSchedulePush=()=>{n++;};
   Store.forms=[...Store.forms,{id:'other',title:'دیگر',fields:[]}];n=0;setRecords('news',recordsOf('news').slice());const a=n;setRecords('other',[]);const b2=n;window.portalSchedulePush=keep;return [a,b2];});
 ok(pushed[0]===1&&pushed[1]===1,'تغییر رکوردهای فرمِ منبع، انتشار دوبارهٔ آینه را زمان‌بندی می‌کند (فرم نامرتبط نه)');

 // ۶) نوار پیمایش و پیوند
 await pg.evaluate(()=>{const p=portalPages()[0];p.blocks.push(
     {id:'nb',t:'navbar',brand:'برند',look:'primary',items:[{label:'صفحهٔ دوم',kind:'page',pageId:'p2'},{label:'سایت',kind:'url',url:'https://example.com',newTab:true}]},
     {id:'nr',t:'navbar',brand:'اخبار',src:{formId:'news',titleF:'t',linkF:'u',dir:'asc',limit:2},newTab:true},
     {id:'hl',t:'hlink',text:'سامانه',url:'https://lms.example.com',newTab:true,look:'primary'});
   p.layout.unshift({t:'f',id:'nb'},{t:'f',id:'nr'},{t:'f',id:'hl'});
   portalSave([p,{id:'p2',title:'دوم',blocks:[{id:'q',t:'text',text:'صفحهٔ دوم پورتال'}],layout:[{t:'f',id:'q'}]}]);location.hash='#/x';location.hash='#/o1';});await pg.waitForTimeout(350);
 const nav=await pg.evaluate(()=>{const n=document.querySelectorAll('.pg-navbar');return {n:n.length,a:[...n[0].querySelectorAll('.pg-nb-a')].map(a=>[a.textContent,a.getAttribute('href'),a.target||'']),r:[...n[1].querySelectorAll('.pg-nb-a')].map(a=>[a.textContent,a.getAttribute('href')]),cls:n[0].className};});
 ok(nav.n===2&&nav.cls.includes('pg-nb-primary')&&nav.a[1][1]==='https://example.com'&&nav.a[1][2]==='_blank','نوار پیمایش دستی: برند، ظاهر و پیوند بیرونی در زبانهٔ تازه');
 ok(JSON.stringify(nav.r)==='[["خبر 1","https://example.com/1"],["خبر 2","https://example.com/2"]]','نوار پیمایش از رکوردها: برچسب و پیوند از فیلدها');
 await pg.evaluate(()=>[...document.querySelectorAll('.pg-navbar .pg-nb-a')].find(a=>a.textContent==='صفحهٔ دوم').click());await pg.waitForTimeout(300);
 ok(await pg.evaluate(()=>location.hash)==='#/o1/p2'&&(await txt()).includes('صفحهٔ دوم پورتال'),'مورد «صفحهٔ پورتال» در نوار پیمایش به زیرصفحه می‌رود');
 await pg.evaluate(()=>{location.hash='#/o1';});await pg.waitForTimeout(250);
 const hl=await pg.evaluate(()=>{const a=[...document.querySelectorAll('.pg-page a')].find(x=>x.textContent.includes('سامانه'));return [a.getAttribute('href'),a.target,a.rel,a.className];});
 ok(hl[0]==='https://lms.example.com'&&hl[1]==='_blank'&&/noopener/.test(hl[2])&&/btn primary/.test(hl[3]),'پیوند: آدرس، زبانهٔ تازه با noopener و ظاهر دکمهٔ پررنگ');
 ok(await pg.evaluate(()=>pgSafeUrl('javascript:alert(1)')===''&&pgSafeUrl('//evil.com')===''&&pgSafeUrl('example.com/x')==='https://example.com/x'&&pgSafeUrl('mailto:a@b.c')==='mailto:a@b.c'&&pgSafeUrl('#/o1/p2')==='#/o1/p2'),'pgSafeUrl آدرس‌های خطرناک را رد و آدرس بی‌طرح را https می‌کند');
 // موبایل: منو پشت ☰
 await pg.setViewportSize({width:400,height:900});await pg.waitForTimeout(250);
 const mb=async()=>pg.evaluate(()=>{const n=document.querySelector('.pg-navbar');return {tg:getComputedStyle(n.querySelector('.pg-nb-tg')).display!=='none',menu:getComputedStyle(n.querySelector('.pg-nb-menu')).display!=='none'};});
 const m1=await mb();await pg.evaluate(()=>document.querySelector('.pg-navbar .pg-nb-tg').click());await pg.waitForTimeout(150);const m2=await mb();
 ok(m1.tg&&!m1.menu&&m2.menu,'موبایل: منوی نوار پیمایش پشت دکمهٔ ☰ جمع و با آن باز می‌شود');
 await pg.setViewportSize({width:1300,height:950});await pg.waitForTimeout(150);
 ok((await mb()).menu&&!(await mb()).tg,'دسکتاپ: منو باز و دکمهٔ ☰ پنهان');

 // ۷) نقشه: انتخابگرِ فیلد موقعیت (نقطه/ناحیه)، سازگاری lat/lng قدیمی
 await pg.evaluate(()=>{window.__pick=null;window.openMapPicker=(cur,cb)=>{window.__pick=cur;cb({k:'polygon',c:[[35.70,51.38],[35.71,51.40],[35.69,51.41]],a:'محدوده'});};
   const b={id:'m',t:'map',lat:35.7,lng:51.4,zoom:12,label:''};window.__mb=b;portalBlockEdit(b,ok=>{window.__mok=ok;});});await pg.waitForTimeout(200);
 ok(await pg.evaluate(()=>document.querySelector('dialog[open] .pg-geoinfo').textContent.includes('نقطه')),'بلوک نقشهٔ قدیمی (lat/lng) به‌صورت نقطه شناخته شد');
 await pg.evaluate(()=>document.querySelector('dialog[open] .pg-mappick').click());await pg.waitForTimeout(100);
 ok(await pg.evaluate(()=>window.__pick&&window.__pick.k==='point'&&document.querySelector('dialog[open] .pg-geoinfo').textContent.includes('چندضلعی')),'دکمهٔ «انتخاب روی نقشه» همان انتخابگرِ فیلد موقعیت را با مقدار فعلی باز می‌کند');
 await dlgBtn('ذخیره');await pg.waitForTimeout(150);
 ok(await pg.evaluate(()=>window.__mok&&__mb.geo.k==='polygon'&&__mb.geo.c.length===3&&!('lat' in __mb)),'ناحیهٔ انتخاب‌شده ذخیره شد (lat/lng قدیمی حذف)');
 const mapOk=await pg.evaluate(async()=>{const el=portalBlockEl(__mb,{});document.querySelector('#app').append(el);await new Promise(r=>setTimeout(r,600));return {leaf:!!el.querySelector('.leaflet-container'),poly:!!el.querySelector('path.leaflet-interactive')};});
 ok(mapOk.leaf&&mapOk.poly,'نقشهٔ عمومی ناحیه را به‌صورت چندضلعی رسم می‌کند');

 // ۸) فرم‌ها هم آکاردئون را رندر می‌کنند (fdRender)
 ok(await pg.evaluate(()=>{const el=h('div',{},fdRender([{t:'tabs',style:'acc',tabs:[{title:'یک',items:[]},{title:'دو',items:[]}]}],()=>null));return el.querySelectorAll('.fl-acc>details').length===2;}),'fdRender گونهٔ آکاردئون را رندر می‌کند');

 ok(errs.length===0,'بدون خطای جاوااسکریپت'+(errs.length?': '+errs.join(' | '):''));
 await pg.screenshot({path:path.join(SHOTS,'portalcomp.png')}).catch(()=>{});
 await b.close();app.close();
})();
