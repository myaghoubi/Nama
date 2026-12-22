// 1.106.1: منوهای TinyMCE کنار دکمهٔ خود باز می‌شوند و صفحه را اسکرول نمی‌کنند — body کادر اسکرول برنامه است (html{overflow:hidden})
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..');
const MIME={'.js':'text/javascript','.html':'text/html','.css':'text/css','.svg':'image/svg+xml'};
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':MIME[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();
 for(const [W,theme] of [[1300,'روشن'],[390,'تیره']]){
  const ctx=await b.newContext({viewport:{width:W,height:800},hasTouch:W<600});await ctx.route('**/rest/v1/**',rt=>rt.abort());await ctx.route('**/fonts.googleapis.com/**',r=>r.abort());
  const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));
  await pg.goto(`http://localhost:${app.address().port}/`);await pg.waitForFunction(()=>KV_READY);
  await pg.evaluate(t=>{DB.set('auth',{on:false});localStorage.setItem('fb.sample','1');DB.set('settings',{theme:t});},theme);await pg.reload();await pg.waitForFunction(()=>KV_READY);
  await pg.evaluate(()=>{location.hash='#/portal';});await pg.waitForTimeout(500);
  await pg.evaluate(()=>{const p=portalNewPage('خانه',true);p.blocks=[{id:'t0',t:'text',text:'x\n'.repeat(40)},{id:'r1',t:'rich',html:'<p>متن</p>'},{id:'t1',t:'text',text:'y\n'.repeat(40)}];p.layout=[{t:'f',id:'t0'},{t:'f',id:'r1'},{t:'f',id:'t1'}];portalSave([p]);portalDesigner(p,[]);});
  await pg.locator('.fd-canvas .pg-inl-rich').scrollIntoViewIfNeeded();await pg.click('.fd-canvas .pg-inl-rich');await pg.waitForSelector('.tox-tinymce .tox-mbtn',{timeout:15000});await pg.waitForTimeout(700);
  for(const where of ['bottom','top']){
   await pg.evaluate(w=>{const m=document.querySelector('.tox-mbtn'),r=m.getBoundingClientRect();document.body.scrollTop+=r.top-(w==='top'?110:innerHeight-60);},where);await pg.waitForTimeout(300);
   for(const t of ['File','Edit','Insert']){
    const btn=pg.locator(`.tox-mbtn:has-text("${t}")`);const st0=await pg.evaluate(()=>document.body.scrollTop);const bb0=await btn.boundingBox();
    await btn.click();await pg.waitForTimeout(450);
    const r=await pg.evaluate(()=>{const m=[...document.querySelectorAll('.tox-tinymce-aux .tox-menu')].find(x=>x.getClientRects().length);if(!m)return null;const q=m.getBoundingClientRect();
      const mid=document.elementFromPoint((q.left+q.right)/2,Math.min(q.bottom-4,q.top+20));return {t:q.top,b:q.bottom,l:q.left,r:q.right,w:q.width,st:document.body.scrollTop,hit:!!(mid&&mid.closest('.tox-menu'))};});
    const bb=await btn.boundingBox();
    const adj=r&&bb&&(Math.abs(r.t-(bb.y+bb.height))<=6||Math.abs(r.b-bb.y)<=6)&&r.l<bb.x+bb.width&&r.r>bb.x;
    ok(!!r&&r.hit,`${W}px ${where}: «${t}» menu is open and visible`);
    ok(adj,`${W}px ${where}: «${t}» menu opens next to its button (menu ${r&&Math.round(r.t)}–${r&&Math.round(r.b)}, button ${bb&&Math.round(bb.y)})`);
    ok(r&&r.st===st0&&Math.abs(bb.y-bb0.y)<2,`${W}px ${where}: opening «${t}» does not scroll the page`);
    if(t==='Edit')ok(r&&r.w>=150,`${W}px ${where}: menu keeps its width (${r&&Math.round(r.w)})`);
    await pg.keyboard.press('Escape');await pg.waitForTimeout(250);
   }
  }
  // منوی باز با اسکرول صفحه همراه دکمه جابه‌جا می‌شود
  await pg.click('.tox-mbtn:has-text("Edit")');await pg.waitForTimeout(400);
  const d=await pg.evaluate(async()=>{const m=()=>document.querySelector('.tox-tinymce-aux .tox-menu').getBoundingClientRect().top,b=()=>[...document.querySelectorAll('.tox-mbtn')].find(x=>/Edit/.test(x.textContent)).getBoundingClientRect().top;
    const a=m()-b();document.body.scrollTop-=40;await new Promise(r=>setTimeout(r,120));return Math.abs((m()-b())-a);});
  ok(d<2,`${W}px: an open menu follows the page when it scrolls (Δ ${Math.round(d)})`);
  await pg.keyboard.press('Escape');
  ok(!errs.length,`${W}px: no page errors ${errs.join(' | ')}`);await ctx.close();
 }
 await b.close();app.close();})().catch(e=>{console.error(e);process.exit(1);});
