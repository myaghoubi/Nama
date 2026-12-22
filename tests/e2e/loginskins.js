// پوسته‌های صفحهٔ ورود: انتخاب در «ظاهر و زبان»، نمایش هر پوسته، دریافت zip و نصب دوباره، پاک‌سازی SVG ناامن
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..');
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const SH=process.env.SHOTS;
 const ctx=await b.newContext({viewport:{width:1300,height:860},acceptDownloads:true});const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY);
 await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});location.hash='#/settings';});
 await pg.waitForSelector('.lsk-grid .lsk-opt');
 const n=await pg.evaluate(()=>document.querySelectorAll('.lsk-grid .lsk-opt').length);ok(n===6,'«ظاهر و زبان» lists 6 login skins with live thumbnails → '+n);
 await pg.click('.lsk-opt:has-text("شبکهٔ داده")');ok(await pg.evaluate(()=>DB.get('lskins',[]).some(x=>x.id==='__cur'&&x.k==='network')&&lskNow().k==='network'),'choosing a login skin saves it in the synced «lskins» collection (for all devices)');
 // دریافت zip «موج‌ها»
 const [dl]=await Promise.all([pg.waitForEvent('download'),pg.click('.lsk-opt:has-text("موج‌ها") button[aria-label="دریافت پوسته"]')]);
 const zp=await dl.path(),buf=fs.readFileSync(zp);
 const names=await pg.evaluate(async b=>Object.keys(await zipRead(new Uint8Array(b).buffer)),[...buf]);
 ok(['login.json','login.css','README.txt','art.svg'].every(x=>names.includes(x)),'exported zip has login.json, login.css, art.svg, README → '+names.join(','));
 const css=await pg.evaluate(async b=>{const f=await zipRead(new Uint8Array(b).buffer);return new TextDecoder().decode(f['login.css']);},[...buf]);
 ok(/\[data-lskin="waves"\]/.test(css)&&/@keyframes lsk-sway/.test(css),'exported CSS is scoped and carries its animations');
 // نصب دوباره (نام تکراری ⇒ نام تازه) و یک بستهٔ ساختگی با SVG ناامن
 const r1=await pg.evaluate(async b=>{const r=await lskInstall(new File([new Uint8Array(b)],'login-skin-waves.zip'));return {n:r.sk.n,k:r.sk.k,css:r.sk.css.includes(`[data-lskin="${r.sk.k}"]`)&&!r.sk.css.includes('[data-lskin="waves"]'),ren:r.renamed};},[...buf]);
 ok(r1.ren&&/موج‌ها \(/.test(r1.n)&&r1.css,'re-installing the exported skin gets a new name and re-scoped CSS → '+r1.n);
 const bad=await pg.evaluate(async()=>{const z=zipMake([{name:'login.json',data:JSON.stringify({format:'dbms-login-skin',name:'آزمون',layout:'center',texts:{h:'سلام <b>دنیا</b>',chips:['یک']}})},
   {name:'login.css',data:'@import url(http://evil/x.css); [data-lskin="x"] .lsk-main{background:url(https://evil/p.png)}'},
   {name:'bg.svg',data:'<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><script>alert(2)</script><a href="javascript:alert(3)"><circle r="5" onclick="alert(4)"/></a><foreignObject><div>x</div></foreignObject></svg>'}]);
   const r=await lskInstall(new File([z],'t.zip'));await lskSet(r.sk.k);return {bg:r.sk.bg,css:r.sk.css,k:r.sk.k};});
 ok(!/script|onload|onclick|javascript:|foreignObject/i.test(bad.bg)&&!/@import url|evil/.test(bad.css),'unsafe SVG and CSS are cleaned on install');
 // صفحهٔ ورود با پوستهٔ نصب‌شده و با هر پوستهٔ پیش‌فرض
 await pg.evaluate(()=>{DB.set('users',[{id:'u1',name:'م',username:'admin',roles:['مدیر کل'],active:true,hash:'x',salt:'y'}]);DB.set('auth',{on:true});});
 await pg.reload();await pg.waitForSelector('input[autocomplete=username]');
 ok(await pg.evaluate(k=>{const r=document.querySelector('.lsk');return r&&r.dataset.lskin===k&&document.querySelector('.lsk h2').textContent==='سلام <b>دنیا</b>'&&!document.querySelector('.lsk h2 b');},bad.k),'installed skin renders on the login page; texts stay plain text');
 for(const k of ['default','waves','network','illus','mesh','girih']){
   await pg.evaluate(k=>lskSet(k),k);await pg.reload();await pg.waitForSelector('input[autocomplete=username]');
   const st=await pg.evaluate(()=>{const u=document.querySelector('input[autocomplete=username]'),r=u.getBoundingClientRect();return {root:(document.querySelector('.lsk')||{}).dataset?.lskin||(document.querySelector('.login-wrap')?'default':''),vis:r.width>150&&r.height>20&&r.top<innerHeight};});
   ok(st.root===k&&st.vis,`login skin «${k}» renders with a usable form`);
   if(SH)await pg.screenshot({path:`${SH}/lsk-${k}.png`});
 }
 // کاربر عادی: «ظاهر و زبان» را می‌بیند (پوستهٔ برنامه، محلی) ولی پوستهٔ صفحهٔ ورود و تنظیمات مدیر را نه
 await pg.evaluate(()=>{DB.set('roles',[...DB.get('roles',[]),{id:'rk',name:'کارمند',perms:['records']}]);DB.set('users',[{id:'u2',name:'کارمند',username:'emp',roles:['کارمند'],active:true,hash:'x',salt:'y'}]);setSession('u2');buildDrawer();location.hash='#/settings';route();});
 await pg.waitForTimeout(300);
 const us=await pg.evaluate(()=>({title:document.querySelector('.bar h1').textContent,skin:!!document.querySelector('.skin-grid'),lsk:!!document.querySelector('.lsk-grid')||!!document.querySelector('.pal-card'),form:!!document.querySelector('input[type=range]'),menu:!!document.querySelector('#drawer a.dr-item[href="#/settings"]')}));
 ok(us.title==='ظاهر و زبان'&&us.skin&&!us.lsk&&!us.form&&us.menu,'regular user: app skin only (local), no login-skin or admin settings → '+JSON.stringify(us));
 await pg.evaluate(()=>{const o=[...document.querySelectorAll('.skin-grid .skin-opt')].find(x=>x.querySelector('b').textContent.trim()==='افق');o.click();});await pg.waitForTimeout(100);
 ok(await pg.evaluate(()=>localStorage.getItem('fbx.skin')==='horizon'&&document.documentElement.dataset.skin==='horizon'),'regular user can change the in-app skin on this device');
 // ذخیرهٔ تنظیمات مدیر، انتخاب پوستهٔ ورود را پاک نمی‌کند (اشکال 1.05.0)
 await pg.evaluate(()=>{DB.set('auth',{on:false});lskSet('mesh');location.hash='#/settings';route();});await pg.waitForSelector('main .btn.primary:has-text("ذخیره")');
 await pg.evaluate(()=>[...document.querySelectorAll('main .btn.primary')].find(b=>b.textContent.includes('ذخیره')).click());
 ok(await pg.evaluate(()=>lskNow().k==='mesh'),'saving the admin settings keeps the chosen login skin');
 // پلت رنگی: انتخاب پلت آماده، پیش‌نمایش زنده، ذخیره برای همه، نقاشی اول از کش، حالت تیره جدا، پیروی پوسته‌های برنامه و ورود
 await pg.evaluate(()=>{setSkin('horizon');location.hash='#/settings';route();});await pg.waitForSelector('.pal-card');
 await pg.evaluate(()=>{const c=document.querySelector('.pal-card input[type=checkbox]');if(!c.checked)c.click();});await pg.waitForSelector('.pal-sw');
 await pg.click('.pal-sw[title="زمردی"]');const pv=await pg.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--pri').trim());
 ok(pv==='#059669','palette preset previews live on the page (horizon skin --pri → '+pv+')');
 await pg.click('.pal-card .btn.primary:has-text("ذخیرهٔ پلت")');await pg.waitForTimeout(150);
 ok(await pg.evaluate(()=>{const it=DB.get('lskins',[]).find(x=>x.id==='__pal');return it&&it.p.on&&it.p.light.pri==='#059669'&&it.p.dark.pri&&it.p.dark.pri!=='#059669'&&!!localStorage.getItem('fbx.palcss');}),'palette saved for everyone (synced) with separate dark colors, and cached for first paint');
 await pg.reload();await pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY);
 ok(await pg.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--pri').trim()==='#059669'&&getComputedStyle(document.querySelector('.bar,body')).color!==''),'after reload the app skin follows the palette');
 await pg.emulateMedia({colorScheme:'dark'});await pg.waitForTimeout(100);
 const dk=await pg.evaluate(()=>({pri:getComputedStyle(document.documentElement).getPropertyValue('--pri').trim(),want:palNow().dark.pri}));
 ok(dk.pri===dk.want,'dark mode uses the dark palette colors → '+JSON.stringify(dk));await pg.emulateMedia({colorScheme:'light'});
 await pg.evaluate(()=>{DB.set('auth',{on:true});clearSession();lskSet('girih');});await pg.reload();await pg.waitForSelector('.lsk[data-lskin="girih"]');
 ok(await pg.evaluate(()=>getComputedStyle(document.querySelector('.lsk-form')).getPropertyValue('--pri').trim()==='#059669'&&getComputedStyle(document.querySelector('.lsk')).backgroundColor!=='rgb(15, 61, 62)'),'fixed-color login skin (girih) follows the palette too');
 // تنظیم پلت و زدن «ذخیره»ی اصلی صفحه (نه «ذخیرهٔ پلت»): پلت باید ذخیره شود و از بین نرود
 await pg.evaluate(()=>{DB.set('auth',{on:false});location.hash='#/settings';route();});await pg.waitForSelector('.pal-sw');
 await pg.click('.pal-sw[title="نارنجی"]');
 await pg.click('.skin-modes .btn:has-text("روشن")');await pg.waitForTimeout(100);
 ok(await pg.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--pri').trim()==='#ea580c'),'changing light/dark mode keeps the unsaved palette preview');
 await pg.evaluate(()=>[...document.querySelectorAll('main .btn.primary')].find(b=>b.textContent.trim()==='ذخیره').click());await pg.waitForTimeout(300);
 ok(await pg.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--pri').trim()==='#ea580c'&&palNow().light.pri==='#ea580c'),'the main «ذخیره» button saves the palette too; its effect stays');
 await pg.evaluate(()=>{location.hash='#/forms';});await pg.waitForTimeout(200);
 ok(await pg.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--pri').trim()==='#ea580c'),'palette stays after leaving the settings page');
 await pg.evaluate(()=>{palSave({on:false});});ok(await pg.evaluate(()=>!document.getElementById('pal-css')&&!localStorage.getItem('fbx.palcss')),'turning the palette off restores the skins\' own colors');
 console.log(errs);ok(!errs.length,'no page errors');await b.close();app.close();})();
