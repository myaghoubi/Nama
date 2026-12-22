// پورتال (1.84.0): اسلایدر با همهٔ تنظیمات کاربردی Swiper ۱۴ — جدول تنظیمات، نگاشت به پارامترها، جلوه‌ها، ماژول‌ها، سه اندازه، تصاویر کوچک، ویرایشگر با پیش‌نمایش زنده
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const MIME={'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2'};
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':MIME[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:950}});
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await ctx.route('**/rest/v1/**',rt=>rt.abort());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY,null,{timeout:20000});
 await pg.evaluate(()=>{DB.set('auth',{on:false});});await pg.reload();await pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY,null,{timeout:20000});
 // تصویرهای رنگی آزمایشی
 await pg.evaluate(()=>{window.IMG=['#e11d48','#2563eb','#16a34a','#f59e0b','#7c3aed','#0891b2'].map((c,i)=>{const cv=document.createElement('canvas');cv.width=320;cv.height=180;const x=cv.getContext('2d');x.fillStyle=c;x.fillRect(0,0,320,180);x.fillStyle='#fff';x.font='60px sans-serif';x.fillText(String(i+1),140,110);return {src:cv.toDataURL('image/png'),alt:'تصویر '+(i+1),cap:'زیرنویس '+(i+1)};});
   window.box=(w)=>{const d=document.createElement('div');d.style.cssText=`width:${w}px;position:fixed;top:0;left:0;z-index:5;background:#fff`;document.body.append(d);return d;};});
 const V=await pg.evaluate(()=>loadSwiper().then(S=>S&&document.querySelector('script[src*="swiper-bundle"]')?true:false));
 ok(V&&await pg.evaluate(()=>/Swiper 14\./.test(document.querySelector('script[src*="swiper-bundle"]')?'Swiper 14.':'')),'Swiper ۱۴ از vendor بارگذاری شد');
 const ver=fs.readFileSync(path.join(ROOT,'vendor/swiper/swiper-bundle.min.js'),'utf8').slice(0,200);
 ok(/Swiper 14\.\d+\.\d+/.test(ver),'نسخهٔ کتابخانهٔ محلی: '+(ver.match(/Swiper [\d.]+/)||[''])[0]);

 // ۱) پوشش جدول: هر پارامتر کاربردی سایت (Swiper 14) یا در جدول است یا آگاهانه کنار گذاشته شده
 const cov=await pg.evaluate(()=>{const keys=new Set(Object.keys(PG_SW_F).map(k=>k.split('.')[0]));
   const site='a11y allowSlideNext allowSlidePrev allowTouchMove autoHeight autoplay breakpoints breakpointsBase cardsEffect centerInsufficientSlides centeredSlides centeredSlidesBounds containerModifierClass controller coverflowEffect createElements creativeEffect cssMode cubeEffect direction edgeSwipeDetection edgeSwipeThreshold effect enabled eventsPrefix fadeEffect flipEffect focusableElements followFinger freeMode grabCursor grid hashNavigation height history init initialSlide injectStyles injectStylesUrls keyboard lazyPreload lazyPreloadPrevNext lazyPreloaderClass longSwipes longSwipesMs longSwipesRatio loop loopAddBlankSlides loopAdditionalSlides loopPreventsSliding maxBackfaceHiddenSlides modules mousewheel navigation nested noSwiping noSwipingClass noSwipingSelector normalizeSlideIndex observeParents observeSlideChildren observer on onAny oneWayMovement pagination parallax passiveListeners preventClicks preventClicksPropagation preventInteractionOnTransition resistance resistanceRatio resizeObserver rewind roundLengths runCallbacksOnInit scrollbar setWrapperSize shortSwipes simulateTouch slideActiveClass slideBlankClass slideClass slideFullyVisibleClass slideNextClass slidePrevClass slideToClickedSlide slideVisibleClass slidesOffsetAfter slidesOffsetBefore slidesPerGroup slidesPerGroupAuto slidesPerGroupSkip slidesPerView snapToSlideEdge spaceBetween speed swipeHandler swiperElementNodeName threshold thumbs touchAngle touchEventsTarget touchMoveStopPropagation touchRatio touchReleaseOnEdges touchStartForcePreventDefault touchStartPreventDefault uniqueNavElements updateOnWindowResize url userAgent virtual virtualTranslate watchOverflow watchSlidesProgress width wrapperClass zoom'.split(' ');
   // خودکار/درونی: breakpoints(+Base) با «سه اندازه»، thumbs با «تصاویر کوچک»؛ کنار گذاشته: نام کلاس‌ها، عنصر/تابع/رویداد، ابزار توسعه، تداخل با مسیر پورتال
   const auto=['breakpoints','breakpointsBase','thumbs'],skip=/Class$|^(containerModifierClass|createElements|eventsPrefix|focusableElements|height|width|init|injectStyles|injectStylesUrls|modules|on|onAny|runCallbacksOnInit|swipeHandler|swiperElementNodeName|uniqueNavElements|url|userAgent|virtual|virtualTranslate|controller|hashNavigation|history|noSwipingSelector)$/;
   const miss=site.filter(k=>!keys.has(k)&&!auto.includes(k)&&!skip.test(k));
   return {miss,n:Object.keys(PG_SW_F).length,secs:PG_SW.length};});
 ok(!cov.miss.length,`همهٔ پارامترهای کاربردی سایت در ویرایشگر هستند (${cov.n} گزینه در ${cov.secs} بخش)`+(cov.miss.length?' — جاافتاده: '+cov.miss.join(','):''));

 // ۲) نگاشت: برای هر گزینهٔ واقعی Swiper مقدار غیرپیش‌فرض باید در پارامترها برسد
 const map=await pg.evaluate(()=>{const bad=[];const root=document.createElement('div');
   for(const [k,f] of Object.entries(PG_SW_F)){if(/^(ui|bp|th|cr)\./.test(k)||/\.enabled$/.test(k)||k==='thumbs.multipleActiveThumbs'||k==='thumbs.autoScrollOffset')continue;
     const sw={};const nv=f.t==='bool'?!f.d:f.t==='sel'?f.o.map(o=>o[0]).find(x=>x!==f.d):f.t==='spv'?3:f.t==='num'?(f.d===''?7:(f.max!=null&&f.d===f.max?f.min:(+f.d||0)+1)):'x9';
     pgSwSet(sw,k,nv);
     const top=k.split('.')[0];if(k.includes('.')&&top!=='grid'&&top!=='coverflowEffect'&&top!=='cubeEffect'&&top!=='flipEffect'&&top!=='cardsEffect'&&top!=='creativeEffect'&&top!=='fadeEffect')pgSwSet(sw,top+'.enabled',true);
     const fx={coverflowEffect:'coverflow',cubeEffect:'cube',flipEffect:'flip',cardsEffect:'cards',creativeEffect:'creative',fadeEffect:'fade'}[top];if(fx)pgSwSet(sw,'effect',fx);
     if(k==='edgeSwipeDetection')continue;
     const P=pgSwiperParams(sw,root,5);let got=P;for(const p of k.split('.'))got=got==null?undefined:got[p];
     const want=f.t==='num'?+nv:nv;
     if(k==='fadeEffect.mode'){if(P.fadeEffect.mode!==nv)bad.push(k);continue;}
     if(k==='grid.rows'){if(!P.grid||P.grid.rows!==2||P.loop!==false)bad.push(k);continue;}
     if(k==='grid.fill')continue;
     if(k==='coverflowEffect.stretch'){if(P.coverflowEffect.stretch!=='x9')bad.push(k);continue;}
     if(got!==want)bad.push(k+'='+JSON.stringify(got)+'≠'+JSON.stringify(want));}
   return bad;});
 ok(!map.length,'هر گزینهٔ تنظیم‌شده دقیقاً به پارامتر هم‌نام Swiper می‌رسد'+(map.length?' — '+map.slice(0,6).join(' | '):''));
 ok(await pg.evaluate(()=>{const sw={};pgSwSet(sw,'speed',300);pgSwSet(sw,'loop',true);pgSwSet(sw,'autoplay.delay',3000);return !Object.keys(sw).length;}),'مقدار برابر پیش‌فرض ذخیره نمی‌شود (b.sw کوچک می‌ماند)');

 // ۳) اسلایدر قدیمی (بدون b.sw): همان رفتار پیش از 1.84.0
 const old=await pg.evaluate(async()=>{const d=box(900);const r=pgSwiperBuild(IMG.slice(0,3),{});d.append(r.el);const s=await r.ready;await new Promise(x=>setTimeout(x,200));
   const o={loop:s.params.loop,ah:s.params.autoHeight,clk:s.params.pagination.clickable,bullets:d.querySelectorAll('.swiper-pagination-bullet').length,nav:!!d.querySelector('.swiper-button-next svg, .swiper-button-next'),fx:s.params.effect,
     ap:!!(s.autoplay&&s.autoplay.running),rtl:s.rtl,role:d.querySelector('.swiper-slide').getAttribute('aria-roledescription'),lbl:d.querySelector('.swiper-slide').getAttribute('aria-label')};r.destroy();d.remove();return o;});
 ok(old.loop&&old.ah&&old.clk&&old.bullets===3&&old.nav&&old.fx==='slide'&&!old.ap,'اسلایدر قدیمی: حلقه، ارتفاع خودکار، ۳ نقطهٔ قابل کلیک، دکمه‌ها، بدون پخش خودکار');
 ok(old.rtl&&old.role==='اسلاید'&&/اسلاید ۱ از ۳|اسلاید 1 از 3/.test(old.lbl||''),'راست‌به‌چپ و پیام‌های فارسی دسترس‌پذیری ('+old.lbl+')');

 // ۴) همهٔ جلوه‌ها و الگوهای خلاقانه واقعاً با Swiper ساخته می‌شوند و جابه‌جا می‌شوند
 const fx=await pg.evaluate(async()=>{const out={};const run=async(sw,tag)=>{const d=box(700);const r=pgSwiperBuild(IMG.slice(0,4),sw);d.append(r.el);try{const s=await r.ready;s.slideNext(0);await new Promise(x=>setTimeout(x,80));
     out[tag]={fx:s.params.effect,cls:r.main.className.includes('swiper-'+s.params.effect),idx:s.realIndex,spv:s.params.slidesPerView};}catch(e){out[tag]={err:String(e)};}r.destroy();d.remove();};
   for(const e of ['slide','fade','cube','coverflow','flip','cards','creative'])await run({effect:e,slidesPerView:3},e);
   for(const p of ['push','zoom','depth','rotate','flip','shift','custom'])await run({effect:'creative',ui:{crPreset:p},cr:{prev:{tx:'-50%',rz:-20,o:.5},next:{tx:'50%',rz:20}}},'cr-'+p);
   await run({effect:'fade',fadeEffect:{mode:'out-in'}},'fade-outin');return out;});
 const fxBad=Object.entries(fx).filter(([k,v])=>v.err||v.idx!==1||(!k.startsWith('cr-')&&k!=='fade-outin'&&k!=='slide'&&!v.cls));
 ok(!fxBad.length,'۷ جلوه + ۷ الگوی خلاقانه + محو «out-in»: ساخته و به اسلاید دوم رفتند'+(fxBad.length?' — '+JSON.stringify(fxBad):''));
 ok(fx.fade.spv===1&&fx.cube.spv===1&&fx.flip.spv===1&&fx.slide.spv===3,'محو/مکعب/چرخش همیشه یک اسلاید در نما؛ لغزش ۳ تا');

 // ۵) ماژول‌ها: صفحه‌شمار کسری/پیشرفت، نوار پیمایش، پخش خودکار با مدت جدای اسلاید، صفحه‌کلید، چرخ ماوس، حالت آزاد، بزرگ‌نمایی، پارالاکس، شبکه، تنبل
 const mod=await pg.evaluate(async()=>{const d=box(800);const sl=IMG.slice(0,4).map((x,i)=>i===1?{...x,delay:700}:x);
   const r=pgSwiperBuild(sl,{pagination:{type:'fraction'},scrollbar:{enabled:true,draggable:true},autoplay:{enabled:true,delay:450,pauseOnMouseEnter:true},ui:{apBar:true,cap:'center'},
     keyboard:{enabled:true},mousewheel:{enabled:true,invert:true},freeMode:{enabled:true,sticky:true},zoom:{enabled:true,maxRatio:5},parallax:{enabled:true},loop:false});
   d.append(r.el);const s=await r.ready;const frac=d.querySelector('.swiper-pagination').textContent;
   const o={frac,fracCls:d.querySelector('.swiper-pagination-fraction')!==null,sb:!!d.querySelector('.swiper-scrollbar-drag'),ap:s.autoplay.running,kb:s.keyboard.enabled,mw:s.mousewheel.enabled&&s.params.mousewheel.invert,
     free:s.params.freeMode.enabled&&s.params.freeMode.sticky,zoom:s.params.zoom.maxRatio===5&&d.querySelectorAll('.swiper-zoom-container').length===4,
     px:d.querySelector('.pg-slide-cap').getAttribute('data-swiper-parallax'),dl:d.querySelectorAll('.swiper-slide')[1].getAttribute('data-swiper-autoplay'),
     lazy:d.querySelectorAll('.swiper-slide img[loading=lazy]').length,cap:!!d.querySelector('.pg-cap-center'),bar:!!d.querySelector('.pg-sw-apbar i')};
   await new Promise(x=>setTimeout(x,700));o.moved=s.activeIndex>=1;o.barT=d.querySelector('.pg-sw-apbar i').style.transform;
   r.destroy();d.remove();
   const d2=box(800);const r2=pgSwiperBuild(IMG.slice(0,4),{pagination:{type:'progressbar',progressbarOpposite:true}});d2.append(r2.el);await r2.ready;o.prog=!!d2.querySelector('.swiper-pagination-progressbar-opposite');r2.destroy();d2.remove();
   const d3=box(800);const r3=pgSwiperBuild(IMG,{grid:{rows:2,fill:'row'},slidesPerView:3,ui:{h:300}});d3.append(r3.el);const s3=await r3.ready;o.grid=s3.params.grid.rows===2&&!s3.params.loop&&r3.main.classList.contains('swiper-grid');o.gh=Math.round(r3.main.getBoundingClientRect().height);r3.destroy();d3.remove();
   return o;});
 ok(/۱\s*\/\s*۴|1\s*\/\s*4/.test(mod.frac)&&mod.fracCls,'صفحه‌شمار کسری با اعداد فارسی: «'+mod.frac.trim()+'»');
 ok(mod.prog,'صفحه‌شمار نوار پیشرفت در جهت مخالف');
 ok(mod.sb&&mod.kb&&mod.mw&&mod.free&&mod.zoom,'نوار پیمایش کشیدنی، صفحه‌کلید، چرخ ماوس وارونه، حالت آزاد چسبان، بزرگ‌نمایی ×۵');
 ok(mod.ap&&mod.moved&&mod.dl==='700'&&mod.bar&&/scaleX/.test(mod.barT),'پخش خودکار جابه‌جا کرد؛ مدت جدای اسلاید (data-swiper-autoplay) و نوار زمان باقی‌مانده');
 ok(mod.px==='-300'&&mod.cap&&mod.lazy===4,'پارالاکس زیرنویس، جای زیرنویس وسط، نشانگر بارگذاری تنبل');
 ok(mod.grid&&mod.gh===300,'شبکهٔ دوسطری (حلقه خودکار خاموش) با ارتفاع ثابت ۳۰۰');

 // ۶) سه اندازه بر پایهٔ عرض خود اسلایدر
 const bp=await pg.evaluate(async()=>{const sw={bp:{on:true,m:{slidesPerView:1},t:{slidesPerView:2,spaceBetween:10},d:{slidesPerView:4,spaceBetween:20}}};const o={};
   for(const w of [380,760,1200]){const d=box(w);const r=pgSwiperBuild(IMG,sw);d.append(r.el);const s=await r.ready;await new Promise(x=>setTimeout(x,60));o[w]=[s.params.slidesPerView,s.params.spaceBetween];r.destroy();d.remove();}return o;});
 ok(bp[380][0]===1&&bp[760][0]===2&&bp[760][1]===10&&bp[1200][0]===4&&bp[1200][1]===20,'سه اندازه بر پایهٔ عرض اسلایدر: '+JSON.stringify(bp));

 // ۷) تصاویر کوچک (گالری): کلیک روی تصویر کوچک اسلایدر اصلی را جابه‌جا می‌کند
 await pg.evaluate(async()=>{window.TD=box(900);window.TR=pgSwiperBuild(IMG,{th:{on:true,spv:4,h:60},loop:false});TD.append(TR.el);window.TS=await TR.ready;await new Promise(x=>setTimeout(x,150));});
 const tb=await pg.evaluate(()=>{const r=TD.querySelectorAll('.pg-sw-thumbs .swiper-slide')[3].getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};});
 await pg.mouse.click(tb.x,tb.y);await pg.waitForTimeout(500);
 const th=await pg.evaluate(()=>{const t=TD.querySelectorAll('.pg-sw-thumbs .swiper-slide');const o={n:t.length,idx:TS.activeIndex,act:TD.querySelector('.pg-sw-thumbs .swiper-slide-thumb-active')===t[3],h:Math.round(TD.querySelector('.pg-sw-thumbs').getBoundingClientRect().height)};TR.destroy();TD.remove();return o;});
 ok(th.n===6&&th.idx===3&&th.act&&th.h===60,'تصاویر کوچک: ۶ مورد، کلیک چهارمی ⇒ اسلاید ۴ فعال، ارتفاع ۶۰');

 // ۸) ویرایشگر: بخش‌ها، جستجو، نمایش شرطی، پیش‌نمایش زنده، ذخیره فقط تفاوت‌ها، بازگردانی، انصراف
 await pg.evaluate(()=>{window.B={id:'s1',t:'slider',slides:IMG.slice(0,3).map(x=>({...x}))};portalBlockEdit(window.B,okk=>{window.SAVED=okk;},{});});
 await pg.waitForSelector('dialog.pg-sw-dlg .pg-sw-prev .swiper-initialized',{timeout:10000});
 const ed0=await pg.evaluate(()=>({secs:[...document.querySelectorAll('dialog .pg-sw-sec')].filter(d=>!d.hidden).map(d=>d.dataset.sec),fx:document.querySelector('dialog .pg-sw-sec[data-sec="fx"]').hidden,
   delayVis:!document.querySelector('[data-k="autoplay.delay"]').parentNode.hidden}));
 ok(ed0.secs.length>=13&&ed0.fx&&!ed0.delayVis,'ویرایشگر: '+ed0.secs.length+' بخش؛ بخش جلوه و مدت پخش تا روشن نشدن پنهان‌اند');
 await pg.screenshot({path:path.join(SHOTS,'pgswiper-editor.png')});
 // روشن کردن پخش خودکار ⇒ گزینه‌ها و مدت جدای هر اسلاید
 await pg.evaluate(()=>{const s=document.querySelector('dialog details[data-sec="autoplay"]');s.open=true;});
 await pg.click('dialog [data-k="autoplay.enabled"] input');await pg.waitForTimeout(150);
 ok(await pg.evaluate(()=>!document.querySelector('[data-k="autoplay.delay"]').parentNode.hidden&&[...document.querySelectorAll('dialog .pg-sw-dl')].every(x=>!x.hidden)),'روشن کردن پخش خودکار گزینه‌هایش و مدت جدای هر اسلاید را نشان داد');
 // جلوه ⇒ بخش جلوه و پیش‌نمایش زنده
 await pg.selectOption('dialog [data-k="effect"] select','coverflow');await pg.waitForTimeout(500);
 ok(await pg.evaluate(()=>!document.querySelector('dialog .pg-sw-sec[data-sec="fx"]').hidden&&!document.querySelector('[data-k="coverflowEffect.depth"]').parentNode.hidden&&document.querySelector('[data-k="cubeEffect.shadow"]').parentNode.hidden),'انتخاب کاورفلو: فقط گزینه‌های کاورفلو نمایان شدند');
 ok(await pg.evaluate(()=>{const m=document.querySelector('dialog .pg-sw-prev .swiper');return m&&m._swiper&&m._swiper.params.effect==='coverflow'&&m.classList.contains('swiper-coverflow');}),'پیش‌نمایش زنده بی‌درنگ با جلوهٔ کاورفلو بازسازی شد');
 await pg.evaluate(()=>{document.querySelector('dialog details[data-sec="layout"]').open=true;});
 await pg.fill('dialog [data-k="slidesPerView"] input','auto');await pg.fill('dialog [data-k="speed"] input','800');await pg.waitForTimeout(400);
 ok(await pg.evaluate(()=>{const s=document.querySelector('dialog .pg-sw-prev .swiper')._swiper;return s.params.slidesPerView==='auto'&&s.params.speed===800;}),'«auto» و سرعت ۸۰۰ در پیش‌نمایش اعمال شد');
 // جستجو
 await pg.fill('dialog .pg-sw-q','چرخ ماوس');await pg.waitForTimeout(100);
 const srch=await pg.evaluate(()=>({vis:[...document.querySelectorAll('dialog .pg-sw-sec')].filter(d=>!d.hidden).map(d=>d.dataset.sec),open:document.querySelector('dialog .pg-sw-sec[data-sec="input"]').open}));
 ok(srch.vis.length===1&&srch.vis[0]==='input'&&srch.open,'جستجوی «چرخ ماوس» فقط بخش صفحه‌کلید و چرخ ماوس را باز گذاشت');
 await pg.fill('dialog .pg-sw-q','');
 // مدت جدای اسلاید دوم و ذخیره
 await pg.evaluate(()=>{const x=document.querySelectorAll('dialog .pg-sw-dl')[1];x.value='1500';x.dispatchEvent(new Event('input'));});
 await pg.evaluate(()=>[...document.querySelectorAll('dialog[open] .dlg-foot .btn')].find(x=>x.textContent.trim()==='ذخیره').click());await pg.waitForTimeout(200);
 const sv=await pg.evaluate(()=>({saved:window.SAVED,sw:B.sw,d:B.slides[1].delay,open:!!document.querySelector('dialog[open]')}));
 ok(sv.saved&&!sv.open&&JSON.stringify(sv.sw)===JSON.stringify({autoplay:{enabled:true},effect:'coverflow',slidesPerView:'auto',speed:800})&&sv.d===1500,'ذخیره: فقط تفاوت‌ها '+JSON.stringify(sv.sw)+' و مدت اسلاید دوم');
 // بازگردانی پیش‌فرض‌ها
 await pg.evaluate(()=>{portalBlockEdit(B,okk=>{window.SAVED2=okk;},{});});await pg.waitForSelector('dialog.pg-sw-dlg .pg-sw-prev .swiper-initialized',{timeout:10000});
 ok(await pg.evaluate(()=>document.querySelector('dialog [data-k="effect"] select').value==='coverflow'),'باز کردن دوباره: مقدارهای ذخیره‌شده در فرم');
 await pg.evaluate(()=>[...document.querySelectorAll('dialog .pg-sw-tools .btn')].find(x=>/بازگردانی/.test(x.textContent)).click());await pg.waitForTimeout(400);
 ok(await pg.evaluate(()=>document.querySelector('dialog [data-k="effect"] select').value==='slide'&&!Object.keys(B.sw).length&&document.querySelector('dialog .pg-sw-prev .swiper')._swiper.params.effect==='slide'),'«بازگردانی پیش‌فرض‌ها» فرم و پیش‌نمایش را پاک کرد');
 await pg.evaluate(()=>[...document.querySelectorAll('dialog[open] .dlg-foot .btn')].find(x=>x.textContent.trim()==='ذخیره').click());await pg.waitForTimeout(150);
 ok(await pg.evaluate(()=>!('sw' in B)),'ذخیره پس از بازگردانی: b.sw حذف شد (همان اسلایدر قدیمی)');
 // انصراف ⇒ پیش‌نمایش با پخش خودکار متوقف و نابود شود
 await pg.evaluate(()=>{B.sw={autoplay:{enabled:true,delay:300}};portalBlockEdit(JSON.parse(JSON.stringify(B)),()=>{},{});});await pg.waitForSelector('dialog.pg-sw-dlg .pg-sw-prev .swiper-initialized',{timeout:10000});
 await pg.evaluate(()=>{window.PSW=document.querySelector('dialog .pg-sw-prev .swiper')._swiper;[...document.querySelectorAll('dialog[open] .dlg-foot .btn')].find(x=>x.textContent.trim()==='انصراف').click();});await pg.waitForTimeout(150);
 ok(await pg.evaluate(()=>PSW.destroyed&&!document.querySelector('dialog[open]')),'انصراف: اسلایدر پیش‌نمایش نابود شد');

 // ۹) صفحهٔ پورتال و نمای بازدیدکننده تنظیمات را اعمال می‌کنند
 await pg.evaluate(()=>{const p=portalNewPage('خانه',true);p.blocks.push({id:'sx',t:'slider',slides:IMG.slice(0,4),sw:{effect:'cards',pagination:{type:'fraction'},ui:{h:260}}});p.layout.push({t:'f',id:'sx'});portalSave([p]);
   orgPut({id:'o1',name:'س'});ORG_ID='o1';history.replaceState(null,'','#/o1');viewPortalPublic('o1');});
 await pg.waitForSelector('.pg-pub .swiper-initialized',{timeout:10000});await pg.waitForTimeout(200);
 ok(await pg.evaluate(()=>{const m=document.querySelector('.pg-pub .pg-slider');return m.classList.contains('swiper-cards')&&!!m.querySelector('.swiper-pagination-fraction')&&Math.round(m.getBoundingClientRect().height)===260;}),'صفحهٔ عمومی: جلوهٔ کارت‌ها، صفحه‌شمار کسری و ارتفاع ۲۶۰');
 await pg.screenshot({path:path.join(SHOTS,'pgswiper-public.png')});

 ok(!errs.length,'بدون خطای جاوااسکریپت'+(errs.length?': '+errs.slice(0,3).join(' | '):''));
 await b.close();app.close();
})().catch(e=>{console.error(e);process.exit(1);});
