// 1.119.0: فونت‌های B Esfehan، B Homa و B Titr در ویرایشگر متن پیشرفته و صفحهٔ پورتال
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..');
const MIME={'.js':'text/javascript','.html':'text/html','.css':'text/css','.svg':'image/svg+xml'};
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':MIME[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const F=['B Esfehan','B Homa','B Titr'];
 const ctx=await b.newContext({viewport:{width:1300,height:900}});await ctx.route('**/rest/v1/**',r=>r.abort());await ctx.route('**/fonts.googleapis.com/**',r=>r.abort());await ctx.addInitScript(()=>{try{localStorage.setItem('fb.sample','1');}catch{}});
 const pg=await ctx.newPage(),errs=[],shot=n=>process.env.SHOT?pg.screenshot({path:process.env.SHOT+'/'+n+'.png'}):null;pg.on('pageerror',e=>errs.push(String(e)));
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.waitForFunction(()=>KV_READY);await pg.evaluate(()=>{DB.set('auth',{on:false});});await pg.reload();await pg.waitForFunction(()=>KV_READY);
 await pg.evaluate(()=>{location.hash='#/portal';});await pg.waitForTimeout(500);
 await pg.evaluate(f=>{const p=portalNewPage('خانه',true);p.blocks=[{id:'r1',t:'rich',html:f.map(x=>`<p style="font-size:28pt">سرفصل صفحهٔ خانهٔ ما «گچ‌پژ» صفحۀ پورتال ۱۴۰۵ ABC</p>`).join('')}];p.layout=[{t:'f',id:'r1'}];portalSave([p]);portalDesigner(portalPages()[0],[]);},F);
 await pg.click('.fd-canvas .pg-inl-rich');await pg.waitForSelector('.tox-tinymce .tox-mbtn',{timeout:15000});await pg.waitForTimeout(700);
 for(let i=0;i<3;i++){
  await pg.evaluate(i=>{const e=tinymce.activeEditor,p=e.getBody().querySelectorAll('p')[i];e.selection.select(p,true);e.nodeChanged();},i);
  await pg.click('.tox-tbtn--bespoke[data-mce-name=fontfamily], .tox-tbtn--bespoke[aria-label^="Font "] >> nth=0');await pg.waitForSelector('.tox-tinymce-aux .tox-collection__item');await pg.waitForTimeout(250);
  if(!i){const it=await pg.$$eval('.tox-tinymce-aux .tox-collection__item',a=>a.slice(0,9).map(x=>x.textContent.trim()));ok(F.every(f=>it.some(x=>x.startsWith(f+' '))),'سه فونت در فهرست: '+it.join('، '));await shot('tf-menu');}
  await pg.locator(`.tox-tinymce-aux .tox-collection__item:has-text("${F[i]}")`).first().click();await pg.waitForTimeout(300);}
 const inEd=await pg.evaluate(async f=>{const d=tinymce.activeEditor.getDoc();await d.fonts.ready;return f.map(n=>[...d.fonts].some(x=>x.family.replace(/"/g,'')===n&&x.status==='loaded'));},F);ok(inEd.every(Boolean),'فونت‌ها درون ویرایشگر بارگذاری شدند '+inEd);
 await shot('tf-ed');await pg.click('.pg-inl-bar button');await pg.waitForTimeout(500);
 const html=await pg.evaluate(()=>portalPages()[0].blocks[0].html);ok(F.every(f=>html.includes(f)),'فونت در متن ذخیره شد');
 await pg.evaluate(()=>{location.hash='#/site';});await pg.waitForTimeout(1200);
 const W=await pg.evaluate(async f=>{await document.fonts.ready;const m=(n,t)=>{const s=document.createElement('span');s.style.cssText=`position:absolute;font:200px "${n}",Tahoma,monospace`;s.textContent=t;document.body.append(s);const w=s.getBoundingClientRect().width;s.remove();return w;};
   return {load:f.map(n=>[...document.fonts].some(x=>x.family.replace(/"/g,'')===n&&x.status==='loaded')),used:[...document.querySelectorAll('.pg-rich [style*="font-family"]')].map(e=>getComputedStyle(e).fontFamily.split(',')[0].replace(/"/g,'')),w:[...f,'هیچ'].map(n=>["سرفصل","پورتال","کاغذی","میدان"].map(t=>Math.round(m(n,t))).join("-"))};},F);
 ok(W.load.every(Boolean)&&F.every(f=>W.used.includes(f)),'صفحهٔ پورتال با همان فونت‌ها نمایش داده می‌شود '+W.used.join('، '));ok(new Set(W.w).size===4,'شکل هر فونت متفاوت است '+W.w.join('/'));
 ok(await pg.evaluate(f=>{const m=(n,t)=>{const s=document.createElement('span');s.style.cssText=`position:absolute;font:200px "${n}",monospace`;s.textContent=t;document.body.append(s);const w=s.getBoundingClientRect().width;s.remove();return w;};return f.every(n=>Math.abs(m(n,'صفحهٔ')-m(n,'صفحۀ'))<1&&Math.abs(m(n,'راهٔ')-m(n,'راۀ'))<1);},F),'«هٔ» (ه و همزه) با گلیف خود فونت و چسبیده نوشته می‌شود');await shot('tf-site');
 ok(!errs.length,'بدون خطای صفحه '+errs.slice(0,2).join(' | '));await b.close();app.close();})().catch(e=>{console.error('FAIL',e);process.exit(1);});
