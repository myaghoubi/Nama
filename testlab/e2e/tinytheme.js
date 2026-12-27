// 1.105.0: ویرایشگر TinyMCE در طراحی صفحه‌های پورتال هم‌رنگ تم برنامه: پوستهٔ oxide/oxide-dark از تم برنامه (روشنِ انتخابی بر تیرهٔ دستگاه مقدم)،
// رنگ نوار ابزار و متن داخل ویرایشگر از رنگ‌های پوسته/پلت، و به‌روزرسانی همان لحظه با تغییر تم
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const MIME={'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2'};
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':MIME[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();
 const ctx=await b.newContext({viewport:{width:1300,height:950},colorScheme:'dark'}); // دستگاه تیره
 await ctx.route('**/rest/v1/**',rt=>rt.abort());await ctx.route('**/fonts.googleapis.com/**',rt=>rt.abort());
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 const base=`http://localhost:${app.address().port}/`;
 await pg.goto(base);await pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY);
 await pg.evaluate(()=>{DB.set('auth',{on:false});localStorage.setItem('fb.sample','1');});await pg.reload();await pg.waitForFunction(()=>KV_READY);
 const theme=t=>pg.evaluate(t=>{DB.set('settings',{...DB.get('settings',{}),theme:t});applySettings();window._pd={'روشن':'light','تیره':'dark'}[t]||'auto';},t); // از 1.151.0 ویرایشگر درون بوم از «روشنایی» پورتال پیروی می‌کند، نه تم برنامه
 const open=async()=>{await pg.evaluate(()=>{location.hash='#/portal';});await pg.waitForTimeout(500);
   await pg.evaluate(()=>{const p=portalNewPage('خانه',true);p.blocks=[{id:'r1',t:'rich',html:'<p>متن نمونه <a href="#">پیوند</a></p>'}];p.blocks.push({id:'th',t:'theme',def:window._pd,look:'none'});p.layout=[{t:'f',id:'r1'},{t:'f',id:'th'}];portalSave([p]);portalDesigner(p,[]);});
   await pg.waitForSelector('.fd-canvas .pg-inl-rich');await pg.click('.fd-canvas .pg-inl-rich');
   await pg.waitForSelector('.fd-canvas .pg-inl-ed .tox-tinymce',{timeout:15000});await pg.waitForTimeout(600);};
 const read=()=>pg.evaluate(()=>{const ed=tinymce.activeEditor,cs=getComputedStyle(document.querySelector('.pg-cv')),body=ed.getBody(),bb=getComputedStyle(body);
   const tb=document.querySelector('.fd-canvas .tox .tox-toolbar__primary')||document.querySelector('.fd-canvas .tox .tox-toolbar');
   const skin=[...document.querySelectorAll('link[href*="skins/ui/"]')].map(l=>l.getAttribute('href')).join(' ');
   const norm=c=>{const d=document.createElement('div');d.style.color=c;document.body.append(d);const v=getComputedStyle(d).color;d.remove();return v;};
   return {skin,card:norm(cs.getPropertyValue('--card').trim()),fg:norm(cs.getPropertyValue('--fg').trim()),bodyBg:bb.backgroundColor,bodyFg:bb.color,tbBg:getComputedStyle(tb).backgroundColor,
     dark:document.querySelector('.fd-canvas .tox-tinymce').classList.contains('fb-tox-dark')};});
 // ۱) دستگاه تیره، تم برنامه «روشن» ⇒ ویرایشگر روشن
 await theme('روشن');await open();let r=await read();
 ok(/oxide\//.test(r.skin)&&!/oxide-dark/.test(r.skin)&&!r.dark,'app theme «light» on a dark device ⇒ light editor skin (oxide) ('+r.skin+')');
 ok(r.bodyBg===r.card&&r.bodyFg===r.fg,'editor content uses the app card/text colors ('+r.bodyBg+' / '+r.card+')');
 ok(r.tbBg===r.card,'toolbar uses the app card color ('+r.tbBg+')');
 await pg.screenshot({path:SHOTS+'/tinytheme-light.png'});
 // ۲) تغییر تم به «تیره» در حالی که ویرایشگر باز است ⇒ همان لحظه
 await theme('تیره');await pg.waitForTimeout(400);r=await read();
 ok(r.bodyBg===r.card&&r.bodyFg===r.fg&&r.tbBg===r.card&&!r.dark&&await pg.evaluate(()=>document.documentElement.dataset.theme)==='dark','switching the app to dark leaves the editor in the portal colors ('+r.bodyBg+')');
 // ۳) باز کردن دوباره در تم تیره ⇒ پوستهٔ oxide-dark
 await pg.evaluate(()=>pgInlineFlush());await open();r=await read();
 ok(/oxide-dark/.test(r.skin)&&r.bodyBg===r.card&&r.tbBg===r.card,'opening in dark theme ⇒ oxide-dark skin with the app dark colors');
 await pg.screenshot({path:SHOTS+'/tinytheme-dark.png'});
 // ۴) «خودکار» ⇒ پیرو دستگاه (تیره)
 await theme('خودکار');await pg.evaluate(()=>pgInlineFlush());await open();r=await read();
 ok(/oxide-dark/.test(r.skin)&&r.dark,'«auto» follows the device (dark)');
 // ۵) پوستهٔ دیگر (افق) ⇒ رنگ‌های همان پوسته
 await theme('روشن');await pg.evaluate(()=>{localStorage.setItem('fbx.skin','horizon');document.documentElement.setAttribute('data-skin','horizon');pgInlineFlush();});await open();r=await read();
 ok(r.tbBg===r.card&&r.bodyBg===r.card&&/horizon/.test(await pg.evaluate(()=>document.documentElement.dataset.skin)),'another app skin: toolbar and content follow its palette ('+r.card+')');
 const btn=await pg.evaluate(()=>{const d=document.createElement('div');d.className='tox';const bt=document.createElement('button');bt.className='tox-button';d.append(bt);document.body.append(d);const c=getComputedStyle(bt).backgroundColor;d.remove();
   const x=document.createElement('div');x.style.color=getComputedStyle(document.documentElement).getPropertyValue('--pri');document.body.append(x);const p=getComputedStyle(x).color;x.remove();return [c,p];});
 ok(btn[0]===btn[1],'dialog primary buttons use the app primary color');
 console.log('errs',errs);ok(!errs.length,'no page errors');await b.close();app.close();})().catch(e=>{console.error(e);process.exit(1);});
