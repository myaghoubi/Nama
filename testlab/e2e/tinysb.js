// 1.105.1: نوار اسکرول درون ویرایشگر TinyMCE (iframe) هم‌رنگ تم برنامه: باریک و گرد با رنگ دستگیرهٔ پوسته، پنهان تا ورود ماوس،
// و در تم تیره بدون شیار روشن پیش‌فرض مرورگر. رنگ واقعی پیکسل‌ها از تصویر صفحه خوانده می‌شود (Chromium بدون --hide-scrollbars).
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const MIME={'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2'};
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':MIME[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch({ignoreDefaultArgs:['--hide-scrollbars']});
 const ctx=await b.newContext({viewport:{width:1300,height:950}});await ctx.route('**/rest/v1/**',rt=>rt.abort());await ctx.route('**/fonts.googleapis.com/**',rt=>rt.abort());
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY);
 await pg.evaluate(()=>{DB.set('auth',{on:false});localStorage.setItem('fb.sample','1');});await pg.reload();await pg.waitForFunction(()=>KV_READY);
 const theme=t=>pg.evaluate(t=>{DB.set('settings',{...DB.get('settings',{}),theme:t});applySettings();window._pd={'روشن':'light','تیره':'dark'}[t]||'auto';},t); // از 1.151.0 ویرایشگر درون بوم از «روشنایی» پورتال پیروی می‌کند، نه تم برنامه
 const open=async()=>{await pg.evaluate(()=>{location.hash='#/portal';});await pg.waitForTimeout(500);
   await pg.evaluate(()=>{pgInlineFlush();const p=portalNewPage('خانه',true);p.blocks=[{id:'r1',t:'rich',html:Array.from({length:60},(_,i)=>'<p>سطر '+(i+1)+'</p>').join('')}];p.blocks.push({id:'th',t:'theme',def:window._pd,look:'none'});p.layout=[{t:'f',id:'r1'},{t:'f',id:'th'}];portalSave([p]);portalDesigner(p,[]);});
   await pg.waitForSelector('.fd-canvas .pg-inl-rich');await pg.click('.fd-canvas .pg-inl-rich');
   await pg.waitForSelector('.fd-canvas .pg-inl-ed .tox-tinymce iframe',{timeout:15000});await pg.waitForTimeout(700);};
 // نوار عمودی iframe (راست‌به‌چپ ⇒ سمت چپ): بیشترین فاصلهٔ رنگ از زمینه و روشن‌ترین پیکسل
 const strip=async()=>{const r=await pg.$eval('.fd-canvas .tox-edit-area__iframe',f=>{const b=f.getBoundingClientRect(),rtl=f.contentDocument.documentElement.dir==='rtl'||getComputedStyle(f.contentDocument.body).direction==='rtl';return {x:Math.round(rtl?b.left+2:b.right-9),y:Math.round(b.top+6),h:Math.round(b.height-12)};});
   const buf=await pg.screenshot({clip:{x:r.x,y:r.y,width:6,height:r.h}});
   return pg.evaluate(async d=>{const i=new Image();i.src='data:image/png;base64,'+d;await i.decode();const c=document.createElement('canvas');c.width=i.width;c.height=i.height;const x=c.getContext('2d');x.drawImage(i,0,0);
     const p=x.getImageData(0,0,c.width,c.height).data,bg=getComputedStyle(tinymce.activeEditor.getBody()).backgroundColor.match(/\d+/g).map(Number);let diff=0,bright=0;
     for(let k=0;k<p.length;k+=4){diff=Math.max(diff,Math.abs(p[k]-bg[0])+Math.abs(p[k+1]-bg[1])+Math.abs(p[k+2]-bg[2]));bright=Math.max(bright,Math.min(p[k],p[k+1],p[k+2]));}return {diff,bright};},buf.toString('base64'));};
 const inside=async()=>{const b=await pg.$eval('.fd-canvas .tox-edit-area__iframe',f=>{const r=f.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};});await pg.mouse.move(b.x,b.y);};
 for(const [t,isDark] of [['روشن',false],['تیره',true]]){
   await theme(t);await open();
   await pg.mouse.move(5,900);await pg.waitForTimeout(1800);const s0=await strip();
   await inside();await pg.waitForTimeout(600);const s1=await strip();
   ok(s0.diff<40,`${t}: scrollbar hidden while the mouse is outside the editor (${s0.diff})`);
   ok(s1.diff>=40,`${t}: scrollbar appears when the mouse is over the text (${s1.diff})`);
   if(isDark)ok(s1.bright<200&&s0.bright<120,`${t}: no bright default scrollbar track in dark theme (${s0.bright}/${s1.bright})`);
   await pg.screenshot({path:SHOTS+`/tinysb-${isDark?'dark':'light'}.png`});
   await pg.mouse.move(5,900);await pg.waitForTimeout(2200);const s2=await strip();
   ok(s2.diff<40,`${t}: hides again after the mouse leaves (${s2.diff})`);
 }
 const css=await pg.evaluate(()=>tinymce.activeEditor.getDoc().getElementById('fb-theme').textContent);
 ok(/::-webkit-scrollbar-thumb/.test(css)&&/color-scheme:dark/.test(css),'editor theme style includes the scrollbar rules and color-scheme');
 console.log('errs',errs);ok(!errs.length,'no page errors');await b.close();app.close();})().catch(e=>{console.error(e);process.exit(1);});
