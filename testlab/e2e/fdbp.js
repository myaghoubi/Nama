// فرم‌ساز (1.81.0): عرض مستقل ستون‌ها برای دسکتاپ/تبلت/موبایل، سرریز به سطر بعد، پیش‌نمایش سه اندازه، و سازگاری فرم‌های قدیمی
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:950}});
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY,null,{timeout:20000});
 await pg.evaluate(()=>{DB.set('auth',{on:false});localStorage.setItem('fbx.fdmode','1');
   const F=(id,l)=>({id,label:l,type:'text'});
   Store.forms=[{id:'fo',title:'فرم قدیمی',fields:[F('a','الف'),F('b','ب'),F('c','ج')],layout:[{t:'row',cols:[{w:4,items:[{t:'f',id:'a'}]},{w:4,items:[{t:'f',id:'b'}]},{w:4,items:[{t:'f',id:'c'}]}]}]},
     {id:'fn',title:'فرم تازه',fields:[F('x','ایکس'),F('y','وای')],layout:[{t:'row',cols:[{w:8,wt:5,wm:6,items:[{t:'f',id:'x'}]},{w:8,wt:7,wm:6,items:[{t:'f',id:'y'}]}]}]}];});
 await pg.reload();await pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY,null,{timeout:20000});
 const spans=()=>pg.evaluate(()=>[...document.querySelectorAll('.form-fields .fl-row>.fl-col')].map(c=>getComputedStyle(c).gridColumnStart));
 const tops=()=>pg.evaluate(()=>[...document.querySelectorAll('.form-fields .fl-row>.fl-col')].map(c=>Math.round(c.getBoundingClientRect().top)));
 const at=async(w,hs)=>{await pg.setViewportSize({width:w,height:950});await pg.evaluate(h=>{location.hash='#/x';location.hash=h;},hs);await pg.waitForTimeout(350);};

 // ۱) فرم قدیمی (فقط w): رفتار قبلی حفظ می‌شود
 await at(1300,'#/fill/fo');ok(JSON.stringify(await spans())==='["span 4","span 4","span 4"]','فرم قدیمی دسکتاپ: ۴/۴/۴');
 await at(800,'#/fill/fo');ok(JSON.stringify(await spans())==='["span 6","span 6","span 6"]','فرم قدیمی تبلت: ستون‌های ≤۵ ⇒ ۶ (مثل قبل)');
 await at(400,'#/fill/fo');ok(JSON.stringify(await spans())==='["span 12","span 12","span 12"]','فرم قدیمی موبایل: تمام‌عرض (مثل قبل)');
 // ۲) فرم با عرض‌های جدا
 await at(1300,'#/fill/fn');ok(JSON.stringify(await spans())==='["span 8","span 8"]','دسکتاپ: ۸ و ۸');
 let t=await tops();ok(t[1]>t[0]+5,'دسکتاپ: جمع ۱۶>۱۲ ⇒ ستون دوم به سطر بعد رفت (ستون کناری کوچک نشد)');
 await at(800,'#/fill/fn');ok(JSON.stringify(await spans())==='["span 5","span 7"]','تبلت: ۵ و ۷');t=await tops();ok(t[0]===t[1],'تبلت: هر دو در یک سطر');
 await at(400,'#/fill/fn');ok(JSON.stringify(await spans())==='["span 6","span 6"]','موبایل: ۶ و ۶ (دو ستون کنار هم)');t=await tops();ok(t[0]===t[1],'موبایل: هر دو در یک سطر');

 // ۳) فرم‌ساز: سوییچ سه اندازه، گریپ مستقل، فقط اندازهٔ جاری تغییر می‌کند
 await at(1300,'#/builder/fo');
 ok(await pg.evaluate(()=>document.querySelectorAll('.fd-bpsw button').length===3&&document.querySelectorAll('.fd-canvas .fd-row .fd-resize-i').length===3),'فرم‌ساز: سوییچ دسکتاپ/تبلت/موبایل و گریپ برای هر ستون');
 const L=()=>pg.evaluate(()=>document.querySelector('.fd-canvas>.fd-zone').__items.find(n=>n.t==='row').cols.map(c=>[fdColW(c,'d'),fdColW(c,'t'),fdColW(c,'m')]));
 const drag=async(ci,units)=>{const g=await pg.$$eval('.fd-canvas>.fd-zone>.fd-blk>.fd-row>.fl-col>.fd-resize-i',(els,i)=>{const r=els[i].getBoundingClientRect(),row=els[i].closest('.fd-row').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2,u:row.width/12};},ci);
   await pg.mouse.move(g.x,g.y);await pg.mouse.down();await pg.mouse.move(g.x-g.u*units,g.y,{steps:8});await pg.mouse.up();await pg.waitForTimeout(250);};
 const l0=await L();await drag(0,2.1);const l1=await L();
 ok(l1[0][0]===6&&l1[1][0]===4&&l1[2][0]===4&&l1[0][1]===l0[0][1]&&l1[0][2]===l0[0][2],'دسکتاپ: ستون اول ۴→۶ و ستون‌های کناری بی‌تغییر ('+JSON.stringify(l1)+')');
 await pg.evaluate(()=>document.querySelector('.fd-bpsw button[data-bp="m"]').click());await pg.waitForTimeout(200);
 ok(await pg.evaluate(()=>document.querySelector('.fd-canvas').classList.contains('pg-bp-m')),'حالت موبایل در بوم');
 await drag(1,-6.1); // RTL: لبهٔ پایانی ستون سمت چپ است؛ کشیدن به راست = باریک‌تر
 const l2=await L();ok(l2[1][2]===6&&l2[1][0]===4&&l2[0][2]===12,'موبایل: فقط عرض موبایل ستون دوم ۱۲→۶ ('+JSON.stringify(l2)+')');
 // ۴) پیش‌نمایش سه اندازه
 await pg.evaluate(()=>[...document.querySelectorAll('.fd-head .btn')].find(b=>b.textContent.includes('پیش‌نمایش')).click());await pg.waitForTimeout(300);
 const pv=async k=>{await pg.evaluate(k=>document.querySelector('dialog[open] .fd-bpsw button[data-bp="'+k+'"]').click(),k);await pg.waitForTimeout(150);
   return pg.evaluate(()=>[...document.querySelectorAll('dialog[open] .fl-row>.fl-col')].map(c=>getComputedStyle(c).gridColumnStart));};
 ok(JSON.stringify(await pv('d'))==='["span 6","span 4","span 4"]'&&JSON.stringify(await pv('t'))==='["span 6","span 6","span 6"]'&&JSON.stringify(await pv('m'))==='["span 12","span 6","span 12"]','پیش‌نمایش فرم: عرض‌های هر سه اندازه بدون تغییر اندازهٔ پنجره');
 await pg.evaluate(()=>document.querySelector('dialog[open]').close());
 // ذخیره و نمایش واقعی
 await pg.evaluate(()=>[...document.querySelectorAll('.fd-save .btn')][0].click());await pg.waitForTimeout(400);
 ok(await pg.evaluate(()=>{const c=getForm('fo').layout[0].cols;return c[0].w===6&&c[1].wm===6;}),'عرض‌ها با فرم ذخیره شدند');
 await at(400,'#/fill/fo');ok(JSON.stringify(await spans())==='["span 12","span 6","span 12"]','نمایش واقعی موبایل با عرض‌های ذخیره‌شده');
 // ۵) کارت‌ها (طراح بدون نقطه‌شکست) دست نخورده
 ok(await pg.evaluate(()=>typeof crdKit==='undefined'||!crdKit({items:[],layout:[]}).bp),'طراح کارت‌ها همچنان بدون حالت نقطه‌شکست');
 ok(errs.length===0,'بدون خطای جاوااسکریپت'+(errs.length?': '+errs.join(' | '):''));
 await b.close();app.close();
})();
