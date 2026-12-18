// 1.92.0: فیلد موقعیت با دو حالت نمایش — «نقشه در کادر» (مقداردهی همان‌جا با کلیک روی نقشه) و «آدرس» (دکمهٔ باز کردن نقشه درون کادر آدرس)
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.svg':'image/svg+xml','.png':'image/png'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1200,height:950}});
 await ctx.route('**/fonts.googleapis.com/**',r=>r.abort());await ctx.route('**/*openstreetmap.org/**',r=>r.abort()); // کاشی/نامین در دسترس نیست
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 const go=async hs=>{await pg.evaluate(h=>{location.hash=h;},hs);await pg.waitForTimeout(700);};
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});});await pg.reload();await pg.waitForTimeout(600);
 await pg.evaluate(()=>{DB.set('forms',[...DB.get('forms',[]),{id:'gm',title:'محل‌ها',fields:[{id:'n',label:'نام',type:'text'},
   {id:'m',label:'نقشهٔ محل',type:'geo',geoView:'map',mapH:280},{id:'a',label:'آدرس محل',type:'geo'}]}]);});
 // ویرایشگر فیلد: انتخاب حالت نمایش
 await go('#/builder/gm');
 const ed=await pg.evaluate(()=>{const d=JSON.parse(JSON.stringify(getForm('gm')));let out=null;openFieldEditor(d,d.fields[2],nf=>{out=nf;});const dl=document.querySelector('dialog[open]'),s=dl.querySelector('.geo-view-sel');
   const opts=[...s.options].map(o=>o.textContent);s.value='map';s.dispatchEvent(new Event('change'));const hIn=[...dl.querySelectorAll('label.row')].find(l=>/ارتفاع نقشه/.test(l.textContent));
   hIn.querySelector('input').value='350';hIn.querySelector('input').dispatchEvent(new Event('input'));[...dl.querySelectorAll('button')].find(x=>x.textContent==='ذخیره').click();return {opts,out};});
 ok(ed.opts.length===2&&/نمایش آدرس/.test(ed.opts[0])&&/نقشه در کادر/.test(ed.opts[1])&&ed.out&&ed.out.geoView==='map'&&ed.out.mapH===350,'field editor: two display modes; «map in box» saved with its height');
 // پر کردن فرم
 await go('#/fill/gm');
 const mf=pg.locator('#app .field:has-text("نقشهٔ محل")');
 await pg.waitForSelector('#app .geo-inline .leaflet-container',{timeout:10000});
 ok(await mf.locator('.geo-inline .leaflet-container').count()===1&&Math.round((await mf.locator('.geo-map').boundingBox()).height)===280&&await mf.locator('.geo-sbar input').count()===1&&await mf.locator('.geo-tools .geo-clear').count()===1,'map mode: the map is inside the field (280px) with search, «my location» and clear');
 const box=await mf.locator('.geo-map').boundingBox();
 await pg.mouse.click(box.x+box.width/2+40,box.y+box.height/2+20);await pg.waitForTimeout(400);
 const v1=await pg.evaluate(()=>{const ui=document.querySelector('#app .geo-inline');return ui&&ui.querySelector('.geo-info').textContent;});
 ok(/نقطه:/.test(v1)&&await mf.locator('.leaflet-marker-icon').count()===1,'a click on the inline map sets a point right there ('+v1+')');
 await pg.fill('#app .field:has-text("نام") input','دفتر مرکزی');
 // حالت آدرس: دکمهٔ نقشه درون کادر
 const af=pg.locator('#app .field:has-text("آدرس محل")');
 const inside=await af.evaluate(f=>{const i=f.querySelector('.geo-addr-in'),bt=f.querySelector('.geo-open');if(!i||!bt)return false;const a=i.getBoundingClientRect(),c=bt.getBoundingClientRect();return c.left>=a.left&&c.right<=a.right&&c.top>=a.top&&c.bottom<=a.bottom;});
 ok(inside&&await af.locator('.leaflet-container').count()===0,'address mode: no map in the form; the «open map» button sits inside the address box');
 await af.locator('.geo-open').click();await pg.waitForSelector('dialog[open] .leaflet-container',{timeout:10000});await pg.waitForTimeout(300);
 const db=await pg.locator('dialog[open] .geo-map').boundingBox();await pg.mouse.click(db.x+db.width/2,db.y+db.height/2);await pg.waitForTimeout(300);
 await pg.fill('dialog[open] .geo-addr-ta','خیابان آزادی، پلاک ۱۰');
 await pg.click('dialog[open] button:text-is("ثبت")');await pg.waitForTimeout(300);
 ok(await af.locator('.geo-addr-in').inputValue()==='خیابان آزادی، پلاک ۱۰'&&/نقطه:/.test(await af.locator('.geo-addr-in').getAttribute('title')),'after choosing on the map, the box shows the address (coordinates in its tooltip)');
 await pg.screenshot({path:SHOTS+'/geoview-fill.png',fullPage:true});
 await pg.click('#app button:text-is("ذخیره")');await pg.waitForTimeout(500);
 const r=await pg.evaluate(()=>recordsOf('gm').slice(-1)[0].data);
 ok(r&&r.m&&r.m.k==='point'&&r.a&&r.a.k==='point'&&r.a.a==='خیابان آزادی، پلاک ۱۰','saved: inline-map point and address-mode point with its address');
 // ویرایش: نقشهٔ کادر با نشانگر مقدار قبلی؛ پاک کردن از نوار ابزار
 await go('#/fill/gm/'+await pg.evaluate(()=>recordsOf('gm').slice(-1)[0].id));await pg.waitForSelector('#app .geo-inline .leaflet-marker-icon',{timeout:10000});
 ok(await pg.locator('#app .geo-inline .leaflet-marker-icon').count()===1,'editing shows the saved point on the inline map');
 await pg.click('#app .geo-inline .geo-clear');await pg.click('#app button:has-text("ذخیرهٔ تغییرات")');await pg.waitForTimeout(500);
 ok(await pg.evaluate(()=>!recordsOf('gm').slice(-1)[0].data.m),'clear on the inline map empties the value');
 await pg.screenshot({path:SHOTS+'/geoview.png'});
 console.log('errs',errs);ok(!errs.length,'no page errors');await b.close();app.close();})().catch(e=>{console.error(e);process.exit(1);});
