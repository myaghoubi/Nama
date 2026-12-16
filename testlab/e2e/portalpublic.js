// نمای عمومی پورتال برای بازدیدکنندهٔ بدون عضویت (رفع 1.80.0): شناسهٔ سازمان نامک است (gu، hr_training)، نه UUID.
// همه چیز با «ورود فعال و کاربرِ واردنشده» آزموده می‌شود تا اگر مسیر به صفحهٔ ورود بیفتد، آزمون آن را ببیند.
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.xml':'application/xml'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:950}});
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 const base=`http://localhost:${app.address().port}/`;
 // دستگاه تازه: ورود فعال، هیچ نشست و هیچ عضویتی؛ پاسخ پایگاه اصلی (Supabase: rpc/fb_portal_get) در سطح شبکه شبیه‌سازی می‌شود
 const MIR={gu:[{id:'h1',home:true,title:'صفحهٔ اصلی',blocks:[{id:'b1',t:'text',text:'به پورتال دانشگاه خوش آمدید'},{id:'b2',t:'link',pageId:'h2',label:'محصولات'}],layout:[{t:'f',id:'b1'},{t:'f',id:'b2'}]},
                  {id:'h2',title:'محصولات',blocks:[{id:'b3',t:'text',text:'فهرست محصولات'}],layout:[{t:'f',id:'b3'}]}],
            hr_training:[{id:'x',home:true,title:'آموزش',rows:[{cols:[{w:12,b:{t:'text',text:'پورتال قدیمی نسخهٔ ۱'}}]}]}],
            pouyasystem:[]};
 const RPC=[];
 await ctx.route('**/rest/v1/rpc/fb_portal_get',async rt=>{let o='';try{o=JSON.parse(rt.request().postData()||'{}').o;}catch{}RPC.push(o);
   const hasKey=!!rt.request().headers()['apikey'];
   await rt.fulfill({status:200,contentType:'application/json',body:JSON.stringify(hasKey&&Object.prototype.hasOwnProperty.call(MIR,o)?MIR[o]:null)});});
 await pg.goto(base);await pg.waitForTimeout(300);
 await pg.evaluate(async()=>{const c=await makeCred('adminpass1');DB.set('users',[{id:'ua',name:'مدیر',username:'admin',roles:['مدیر کل'],active:true,...c}]);DB.set('auth',{on:true});clearSession();});
 await pg.reload();await pg.waitForTimeout(400);
 ok(await pg.evaluate(()=>authOn()&&!currentUser()&&!ORG_ID&&!orgList().length),'پیش‌شرط: ورود فعال، کاربر وارد نشده، دستگاه عضو هیچ سازمانی نیست');
 ok(await pg.$('.login')!==null,'پیش‌شرط: صفحهٔ اصلی صفحهٔ ورود است');

 const go=async hs=>{await pg.evaluate(h=>{location.hash=h;},hs);await pg.waitForTimeout(350);};
 const txt=()=>pg.evaluate(()=>document.querySelector('#app').innerText);

 // ۱) همان باگ گزارش‌شده: #/gu (شناسهٔ نامکی) باید پورتال را نشان دهد، نه صفحهٔ ورود
 await go('#/gu');
 ok(await pg.$('.login')===null&&await pg.$('.pg-pub .pg-page')!==null,'#/gu روی دستگاه غیرعضو پورتال را نشان می‌دهد، نه صفحهٔ ورود');
 ok((await txt()).includes('به پورتال دانشگاه خوش آمدید'),'صفحهٔ پیش‌فرض پورتال از آینهٔ عمومی خوانده شد');
 ok(RPC.includes('gu'),'درخواست rpc/fb_portal_get با شناسهٔ gu (با کلید anon) به پایگاه اصلی رفت');
 // لینک درون پورتال ⇒ زیرصفحه با همان شناسهٔ سازمان
 await pg.evaluate(()=>[...document.querySelectorAll('.pg-pub a')].find(a=>a.textContent.includes('محصولات')).click());await pg.waitForTimeout(350);
 ok(await pg.evaluate(()=>location.hash)==='#/gu/h2'&&(await txt()).includes('فهرست محصولات')&&await pg.$('.login')===null,'لینک داخلی به #/gu/h2 رفت و زیرصفحه بدون ورود نمایش داده شد');
 // بارگذاری مستقیم آدرس عمومی (بازدید اول از بیرون)
 await pg.goto(base+'#/gu/h2');await pg.waitForTimeout(500);
 ok(await pg.$('.login')===null&&(await txt()).includes('فهرست محصولات'),'باز کردن مستقیم آدرس زیرصفحه پورتال را نشان می‌دهد');
 // شناسهٔ دارای _ و دادهٔ نسخهٔ ۱
 await go('#/hr_training');
 ok(await pg.$('.login')===null&&(await txt()).includes('پورتال قدیمی نسخهٔ ۱'),'شناسهٔ دارای «_» و دادهٔ آینهٔ نسخهٔ ۱ هم نمایش داده می‌شود');
 // سازمان موجود بدون پورتال ⇒ پیام، نه ورود
 await go('#/pouyasystem');
 ok(await pg.$('.login')===null&&(await txt()).includes('پورتالی منتشر نکرده'),'سازمانِ بدون پورتال پیام «پورتالی منتشر نکرده» می‌دهد');
 // شناسهٔ ناموجود ⇒ مسیریابی عادی (صفحهٔ ورود)
 await go('#/no_such_org');
 ok(await pg.$('.login')!==null,'شناسهٔ ناموجود به مسیریابی عادی (صفحهٔ ورود) برمی‌گردد');
 // مسیرهای خودِ برنامه هرگز پورتال تفسیر نمی‌شوند
 RPC.length=0;
 for(const r of ['#/forms','#/settings','#/signup','#/update']){await go('#/x-none');await go(r);}
 ok(!RPC.some(x=>['forms','settings','signup','update'].includes(x)),'مسیرهای برنامه (forms/settings/signup/update) پورتال تفسیر نشدند');
 await go('#/forms');ok(await pg.$('.login')!==null,'#/forms بدون ورود همان صفحهٔ ورود است');

 // ۲) هر case در route() باید در APP_ROUTES باشد (جلوگیری از برخورد مسیرهای آینده با شناسهٔ سازمان)
 const src=fs.readFileSync(path.join(path.resolve(__dirname,'../..'),'js/18-sysmenu.js'),'utf8');
 const body=src.slice(src.indexOf('function route('),src.indexOf('\n}\n',src.indexOf('function route('))),cases=[...new Set([...body.matchAll(/case '([a-z0-9_-]+)'/g)].map(m=>m[1]))];
 const missing=await pg.evaluate(cs=>cs.filter(c=>!portalReservedSeg(c)),cases);
 ok(cases.length>20&&!missing.length,'همهٔ '+cases.length+' مسیر route() رزرو شده‌اند'+(missing.length?' — جاافتاده: '+missing.join(','):''));
 ok(await pg.evaluate(()=>portalReservedSeg('forms')&&portalReservedSeg('portal')&&!portalReservedSeg('gu')&&!portalRouteSeg('Gu')&&!portalRouteSeg('a/b')&&portalRouteSeg('hr_training')),'portalReservedSeg/portalRouteSeg درست کار می‌کنند');

 // ۳) دستگاهِ عضو چند سازمان: فقط سازمانِ جاری از دادهٔ محلی؛ سازمان دیگرِ فهرست از آینهٔ عمومی
 await pg.evaluate(()=>{orgPut({id:'gu',name:'دانشگاه'});orgPut({id:'mine',name:'سازمان من'});ORG_ID='mine';
   DB.set('portal',[{id:'m1',home:true,title:'محلی',blocks:[{id:'q',t:'text',text:'محتوای محلی سازمان من'}],layout:[{t:'f',id:'q'}]}]);});RPC.length=0;
 await go('#/x-none');await go('#/mine');
 ok((await txt()).includes('محتوای محلی سازمان من')&&!RPC.includes('mine'),'سازمانِ جاری از دادهٔ محلی و بدون درخواست به سرور');
 await go('#/gu');
 ok((await txt()).includes('به پورتال دانشگاه')&&!(await txt()).includes('محتوای محلی'),'سازمانِ دیگرِ فهرست عضویت از آینهٔ عمومی خوانده می‌شود، نه دادهٔ محلی');
 // سازمان جاری با پورتال محلیِ خالی (هنوز همگام نشده) ⇒ آینهٔ عمومی
 await pg.evaluate(()=>{ORG_ID='gu';DB.set('portal',[]);});await go('#/x-none');await go('#/gu');
 ok((await txt()).includes('به پورتال دانشگاه'),'سازمان جاری با پورتال محلی خالی از آینهٔ عمومی می‌خواند');

 // ۴) ساخت سازمان با شناسهٔ مسیرِ برنامه رد می‌شود (منطق اعتبارسنجی)
 ok(await pg.evaluate(()=>portalReservedSeg('reports')&&portalReservedSeg('cases')),'شناسه‌های رزرو (مثل reports) برای سازمان تازه پذیرفته نمی‌شوند');

 ok(errs.length===0,'بدون خطای جاوااسکریپت'+(errs.length?': '+errs.join(' | '):''));
 await pg.screenshot({path:path.join(SHOTS,'portalpublic.png')}).catch(()=>{});
 await b.close();app.close();
})();
