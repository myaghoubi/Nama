// نوار اسکرول خودپنهان (1.85.0): ورود ماوس به کادرِ دارای اسکرول ⇒ نوار ظاهر (بدون رفتن روی خود نوار)؛
// خروج ماوس ⇒ تا ۱ ثانیه می‌ماند، سپس محو می‌شود. کادرهای تودرتو مستقل؛ اسکرول بدون ماوس (لمسی/صفحه‌کلید) هم نشان و بعد پنهان.
// رنگ واقعیِ پیکسل‌های نوار (در راست‌به‌چپ نوار عمودی سمت چپ کادر است) از تصویر صفحه خوانده می‌شود (Chromium بدون --hide-scrollbars).
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const MIME={'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2'};
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':MIME[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch({ignoreDefaultArgs:['--hide-scrollbars']});
 const ctx=await b.newContext({viewport:{width:1100,height:800}});const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));
 await ctx.route('**/fonts.googleapis.com/**',rt=>rt.abort());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY,null,{timeout:20000});
 await pg.evaluate(()=>{DB.set('auth',{on:false});});await pg.reload();await pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY,null,{timeout:20000});
 // دو کادر اسکرول‌دار (یکی تودرتو) روی پس‌زمینهٔ سفید
 await pg.evaluate(()=>{const w=document.createElement('div');w.id='sbw';w.style.cssText='position:fixed;inset:0;z-index:9999;background:#fff;padding:20px';
   w.innerHTML='<div id="A" style="width:300px;height:220px;overflow:auto;background:#fff;border:1px solid #ccc"><div style="height:700px;padding:10px"><div id="N" style="width:200px;height:120px;overflow:auto;background:#fff;border:1px solid #ccc;margin-top:20px"><div style="height:500px"></div></div></div></div>'+
     '<div id="B" style="width:300px;height:220px;overflow:auto;background:#fff;border:1px solid #ccc;margin-top:30px"><div style="height:700px"></div></div><div id="O" style="width:300px;height:80px;margin-top:20px">بیرون</div>';
   document.body.append(w);});
 // میانگین تیرگی ستون نوار (۱۰ پیکسل راست هر کادر)
 const dark=async id=>{const r=await pg.$eval('#'+id,e=>{const b=e.getBoundingClientRect(),rtl=getComputedStyle(e).direction==='rtl';return {x:Math.round(rtl?b.left+3:b.right-9),y:Math.round(b.top+8),h:Math.round(b.height-16)};});
   const buf=await pg.screenshot({clip:{x:r.x,y:r.y,width:6,height:r.h}});
   return pg.evaluate(async d=>{const i=new Image();i.src='data:image/png;base64,'+d;await i.decode();const c=document.createElement('canvas');c.width=i.width;c.height=i.height;const x=c.getContext('2d');x.drawImage(i,0,0);
     const p=x.getImageData(0,0,c.width,c.height).data;let m=0;for(let k=0;k<p.length;k+=4)m=Math.max(m,255-Math.min(p[k],p[k+1],p[k+2]));return m;},buf.toString('base64'));};
 const center=async id=>pg.$eval('#'+id,e=>{const b=e.getBoundingClientRect();return {x:b.left+40,y:b.top+b.height-30};});
 await pg.mouse.move(700,700);await pg.waitForTimeout(1600);
 const d0={A:await dark('A'),B:await dark('B')};
 ok(d0.A<8&&d0.B<8,'پیش از ورود ماوس نوارها پنهان‌اند '+JSON.stringify(d0));
 // ورود ماوس به وسط کادر A (نه روی نوار)
 const ca=await center('A');await pg.mouse.move(ca.x,ca.y+10);await pg.waitForTimeout(250);
 const d1={A:await dark('A'),B:await dark('B'),cls:await pg.$eval('#A',e=>e.classList.contains('sb-on'))};
 ok(d1.cls&&d1.A>25,'ورود ماوس به داخل کادر A: نوار A ظاهر شد (تیرگی '+d1.A+')');
 ok(d1.B<8,'نوار کادر B که ماوس در آن نیست پنهان ماند');
 await pg.screenshot({path:path.join(SHOTS,'sbauto-in.png'),clip:{x:0,y:0,width:400,height:560}});
 // کادر تودرتو: ورود به N ⇒ N و A (هر دو زیر ماوس) نمایان؛ N با ورود به A نمایان نشده بود
 ok(await pg.$eval('#N',e=>!e.classList.contains('sb-on')),'کادر تودرتوی N تا وقتی ماوس واردش نشده نوار ندارد (مستقل از والد)');
 const cn=await pg.$eval('#N',e=>{const b=e.getBoundingClientRect();return {x:b.left+30,y:b.top+40};});await pg.mouse.move(cn.x,cn.y);await pg.waitForTimeout(250);
 ok(await pg.evaluate(()=>N.classList.contains('sb-on')&&A.classList.contains('sb-on')),'ورود به کادر تودرتو: نوار هر دو کادرِ زیر ماوس نمایان');
 // خروج ماوس از همه ⇒ ۵۰۰ms بعد هنوز دیده می‌شود، ۱۶۰۰ms بعد محو شده
 await pg.mouse.move(700,700);await pg.waitForTimeout(500);
 const d2=await dark('A');ok(d2>25,'۰٫۵ ثانیه پس از خروج ماوس نوار هنوز دیده می‌شود ('+d2+')');
 await pg.waitForTimeout(700);const d3=await dark('A');
 await pg.waitForTimeout(500);const d4=await dark('A');
 ok(d3<d2&&d4<8&&!(await pg.$eval('#A',e=>e.classList.contains('sb-on'))),`پس از ۱ ثانیه محو تدریجی و پنهان (${d2} → ${d3} → ${d4})`);
 // بازگشت ماوس در میانهٔ محو ⇒ دوباره کامل
 await pg.mouse.move(ca.x,ca.y);await pg.waitForTimeout(150);await pg.mouse.move(700,700);await pg.waitForTimeout(1150);await pg.mouse.move(ca.x,ca.y);await pg.waitForTimeout(300);
 ok(await dark('A')>25,'بازگشت ماوس در میانهٔ محو: نوار دوباره کامل');
 await pg.mouse.move(700,700);await pg.waitForTimeout(1700);
 // اسکرول بدون ماوس (لمسی/صفحه‌کلید) ⇒ نمایش و ۱ ثانیه بعد محو
 await pg.evaluate(()=>{B.scrollTop=200;});await pg.waitForTimeout(200);const s1=await dark('B');
 await pg.waitForTimeout(1500);const s2=await dark('B');
 ok(s1>25&&s2<8,`اسکرول بدون ماوس: نمایش (${s1}) و سپس پنهان (${s2})`);
 // ماوس روی خود نوار ⇒ رنگ پررنگ‌تر
 const nb=await pg.$eval('#B',e=>{const b=e.getBoundingClientRect(),rtl=getComputedStyle(e).direction==='rtl';return {x:rtl?b.left+6:b.right-6,y:b.top+20,in:rtl?b.left+80:b.right-80};});await pg.mouse.move(nb.in,nb.y);await pg.waitForTimeout(250);const h1=await dark('B');
 await pg.mouse.move(nb.x,nb.y+30);await pg.waitForTimeout(250);const h2=await dark('B');
 ok(h2>=h1&&h1>25,`روی خود دستگیره پررنگ‌تر (${h1} → ${h2})`);
 // اسکرول صفحهٔ اصلی برنامه
 await pg.evaluate(()=>{sbw.remove();});
 ok(await pg.evaluate(()=>!document.querySelector('[class*="sb-show"]')&&typeof SB==='object'),'سازوکار قدیمی sb-show حذف شد');
 ok(!errs.length,'بدون خطای جاوااسکریپت'+(errs.length?': '+errs.join(' | '):''));
 await b.close();app.close();
})().catch(e=>{console.error(e);process.exit(1);});
