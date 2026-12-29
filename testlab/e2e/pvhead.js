// 1.186.1: دکمه‌های دسکتاپ/تبلت/موبایل پیش‌نمایش فرم و صفحه در سر پنجره کنار بستن؛ با پیمایش از دید نمی‌روند
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');const ROOT=process.env.ROOT||path.resolve(__dirname,'../..');
const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(c||x==null?'':' '+JSON.stringify(x)));if(!c)process.exitCode=1;};
(async()=>{
 const app=http.createServer((q,r)=>{let p=decodeURIComponent(new URL(q.url,'http://x').pathname);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);return r.end();}r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.woff2':'font/woff2'}[path.extname(p)]||'application/octet-stream'});r.end(b);});});await new Promise(r=>app.listen(0,r));
 const b=await chromium.launch(),errs=[];
 for(const [nm,vp] of [['رایانه',{width:1200,height:700}],['گوشی',{width:390,height:740}]]){
  const cx=await b.newContext({viewport:vp});await cx.route(/supabase|googleapis|google\.com/,r=>r.abort());const p=await cx.newPage();p.on('pageerror',e=>errs.push(String(e)));await p.goto('http://localhost:'+app.address().port);await p.waitForFunction(()=>KV_READY);await p.evaluate(()=>{DB.set('auth',{on:false});document.body.classList.remove('locked');});
  for(const [k,open] of [['فرم',()=>fdPreviewDialog({title:'فرم آزمایشی با عنوان بسیار بسیار طولانی برای پیش‌نمایش',fields:Array.from({length:30},(_,i)=>({id:'f'+i,label:'فیلد '+i,type:'text'}))})],['صفحه',()=>portalPreviewDialog({id:'p',title:'صفحه',blocks:Array.from({length:30},(_,i)=>({id:'b'+i,t:'text',text:'متن '+i+'\n\n\n'})),layout:Array.from({length:30},(_,i)=>({t:'f',id:'b'+i}))},'d')]]){
   await p.evaluate(open);await p.waitForTimeout(300);
   const st=()=>p.evaluate(()=>{const d=document.querySelector('dialog[open]'),s=d.querySelector('.fd-bpsw').getBoundingClientRect(),x=d.querySelector('.dlg-head>.icon-btn').getBoundingClientRect(),e=document.elementFromPoint(s.left+12,s.top+s.height/2);return {n:d.querySelectorAll('.fd-bpsw button').length,head:!!d.querySelector('.dlg-head>.fd-bpsw+.icon-btn'),top:Math.round(s.top),line:Math.abs(s.top+s.height/2-x.top-x.height/2)<4,gap:Math.round(s.left-x.right),vis:s.left>=0&&s.right<=innerWidth&&s.top>=0&&!!e.closest('.fd-bpsw')};});
   const a=await st();ok(a.n===3&&a.head&&a.line&&a.vis&&a.gap>=0&&a.gap<24,`${nm}، ${k}: کنار دکمهٔ بستن`,a);
   if(process.env.SHOT)await p.screenshot({path:`${process.env.SHOT}/pvh-${vp.width}-${k==='فرم'?'f':'p'}.png`});
   const sc=await p.evaluate(()=>{const d=document.querySelector('dialog[open]');let m=0;[d,...d.querySelectorAll('*')].forEach(e=>{if(/auto|scroll/.test(getComputedStyle(e).overflowY)){e.scrollTop=9999;m=Math.max(m,e.scrollTop);}});return m;});const c=await st();ok(sc>200&&c.top===a.top&&c.vis,`${nm}، ${k}: پس از پیمایش هم در دید است`,[sc,c]);
   await p.click('dialog[open] .fd-bpsw [data-bp=m]');ok(await p.evaluate(()=>document.querySelector('dialog[open] :is(.fd-pvframe,.pg-pvframe)').style.width==='390px'&&document.querySelector('dialog[open] .fd-bpsw [data-bp=m]').getAttribute('aria-pressed')==='true'),`${nm}، ${k}: تغییر عرض`);
   await p.click('dialog[open] .dlg-head>.icon-btn');ok(!await p.locator('dialog[open]').count(),`${nm}، ${k}: بستن`);}
  await cx.close();}
 ok(!errs.length,'بدون خطای صفحه',errs);await b.close();app.close();process.exit(process.exitCode||0);
})().catch(e=>{console.error('FAIL',e);process.exit(1);});
