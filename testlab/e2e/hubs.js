// 1.187.0: چند هماهنگ‌کننده؛ سازمانی (فقط مدیر می‌افزاید و حذف می‌کند) و شخصی (هر کاربر روی دستگاه خودش)
const fs=require('fs'),os=require('os'),path=require('path');const two=require('../support/twodev.js'),BOT=require(path.resolve(__dirname,'../../bot/nama-bot.js'));
const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(c||x==null?'':' '+(typeof x==='string'?x:JSON.stringify(x)).slice(0,1200)));if(!c)process.exitCode=1;};
const wf=(p,f,a,t=15000)=>p.waitForFunction(f,a,{timeout:t}).then(()=>true,()=>false);
(async()=>{
 const W=await two({mode:'sb'}),hub=async()=>{const g=BOT.createGateway({sb:{url:'http://127.0.0.1:9',key:'k',proxy:''},gateway:{secret:'0123456789abcdef',dataDir:fs.mkdtempSync(path.join(os.tmpdir(),'h-')),allowSqlite:true,allowedDbHosts:[],anonKey:'k',push:{enabled:true,heartbeatSec:25,debounceMs:100,maxClients:50},tls:{}}},()=>({tenants:1}));await new Promise(r=>g.listen(0,'127.0.0.1',r));return {g,u:`http://127.0.0.1:${g.address().port}`};},H1=await hub(),H2=await hub();
 const A=await W.dev('ali'),B=await W.dev('sara');for(const p of [A,B]){await p.evaluate(()=>{cnWs=()=>{};if(CN.ws){const w=CN.ws;CN.ws=null;CN.won=false;w.close();CN.wp.clear();cnMerge();cnSt();}location.hash='#/sync';});await p.waitForSelector('.live-card');}
 const rows=p=>p.evaluate(()=>[...document.querySelectorAll('.live-row')].map(r=>[r.dataset.src,r.querySelector('.live-u').textContent,!!r.querySelector('.live-del'),!!r.querySelector('.live-lock')])),add=async(p,u,s)=>{await p.evaluate(()=>{document.querySelector('.live-set').open=true;});await p.fill('.live-url',u);if(s)await p.selectOption('.live-scope',s);await p.click('.live-save');};
 ok(await B.evaluate(()=>!can('settings'))&&!await B.locator('.live-scope').count()&&await B.locator('.live-url').count()===1,'کاربر عادی هم به صفحه و افزودن نشانی دسترسی دارد');
 ok(await B.evaluate(()=>!!document.querySelector('a[href="#/sync"]')),'همگام‌سازی در منوی کاربر عادی هم هست');
 await add(A,'http://127.0.0.1:1','org');ok(await wf(A,()=>/پیدا نشد/.test(document.querySelector('.live-card').textContent),null,14000)&&await A.evaluate(()=>!hubRows().length),'نشانی نادرست ذخیره نمی‌شود');
 // سازمانی
 await add(A,H1.u+'/','org');ok(await wf(A,()=>hubRows().length===1&&[...LIVE.rooms.values()].some(r=>r.on),null,9000),'مدیر نشانی سازمان را افزود و وصل شد',await rows(A));
 ok(await wf(B,u=>hubList().some(x=>x.url===u&&x.src==='org')&&[...LIVE.rooms.values()].some(r=>r.url===u&&r.on),H1.u,90000),'روی دستگاه همکار خودکار تنظیم و وصل شد');
 let r=(await rows(B)).find(x=>x[1]===H1.u);ok(r&&!r[2]&&r[3],'همکار دکمهٔ حذف ندارد',await rows(B));r=(await rows(A)).find(x=>x[1]===H1.u);ok(r&&r[2],'مدیر دکمهٔ حذف دارد',await rows(A));
 ok(await wf(A,()=>cnUsers().length===1,null,20000)&&await wf(B,()=>cnUsers().length===1,null,8000),'همکاران از راه هماهنگ‌کننده یکدیگر را می‌بینند',await A.evaluate(()=>[CN.via,[...CN.hp]]));
 // شخصی
 await add(B,H2.u);ok(await wf(B,u=>[...LIVE.rooms.values()].some(r=>r.url===u&&r.on&&r.loc),H2.u,9000)&&(await rows(B)).some(x=>x[0]==='loc'&&x[1]===H2.u&&x[2]),'نشانی شخصی همکار، با دکمهٔ حذف',await rows(B));await W.sleep(1500);ok(await A.evaluate(u=>!hubList().some(x=>x.url===u),H2.u)&&await B.evaluate(()=>hubRows().length===1),'نشانی شخصی به بقیه نمی‌رسد');
 await add(B,H2.u);ok(await wf(B,()=>/از پیش در فهرست/.test(document.querySelector('.live-card').textContent),null,5000),'نشانی تکراری');
 // دو هماهنگ‌کنندهٔ سازمانی: پیام یک بار می‌رسد و با قطع یکی کار ادامه دارد
 await add(A,H2.u,'org');ok(await wf(A,()=>hubRows().length===2&&[...LIVE.rooms.values()].filter(r=>r.on).length>=2,null,9000),'هماهنگ‌کنندهٔ دوم سازمان',await rows(A));await W.sleep(1500);
 await B.evaluate(()=>{window.__g=0;cnOn('t1',()=>window.__g++);});await A.evaluate(()=>cnSend('t1',{}));await A.evaluate(()=>cnSend('t1',{},[...CN.hp.keys()][0]));await W.sleep(900);ok(await B.evaluate(()=>window.__g)===2,'هر پیام یک بار می‌رسد',await B.evaluate(()=>window.__g));
 H1.g.closeAllConnections();H1.g.close();await wf(A,()=>[...LIVE.rooms.values()].filter(r=>r.on&&!r.key.includes('|inst:')).length===1,null,8000);await wf(B,()=>[...LIVE.rooms.values()].filter(r=>r.on&&!r.key.includes('|inst:')).length===1,null,8000);await W.sleep(6500);ok(await A.evaluate(()=>cnUsers().length)===1,'با قطع یکی، همکار آنلاین می‌ماند',await A.evaluate(()=>[...CN.hp]));
 await B.evaluate(()=>{window.__g=0;});await A.evaluate(()=>cnSend('t1',{}));ok(await wf(B,()=>window.__g===1,null,4000),'پیام از هماهنگ‌کنندهٔ دیگر می‌رسد');
 if(process.env.SHOT){await A.screenshot({path:process.env.SHOT+'/hubs-a.png'});await B.setViewportSize({width:400,height:800});await B.evaluate(()=>closeDrawer());await W.sleep(600);await B.screenshot({path:process.env.SHOT+'/hubs-b.png'});}
 // حذف
 await A.locator(`.live-row:has-text("${H1.u}") .live-del`).click();ok(await wf(A,()=>hubRows().length===1,null,3000)&&await wf(B,u=>!hubList().some(x=>x.url===u),H1.u,90000),'حذف مدیر به همه می‌رسد');
 await A.locator(`.live-row:has-text("${H2.u}") .live-del`).click();ok(await wf(B,u=>hubRows().length===0&&hubList().some(x=>x.url===u&&x.src==='loc'),H2.u,90000),'نشانی شخصی همکار پس از حذف سازمانی می‌ماند',await rows(B));
 await wf(B,()=>document.querySelector('.live-row[data-src=loc] .live-del'),null,8000);await B.click('.live-row[data-src=loc] .live-del');ok(await B.evaluate(()=>!hubLoc().length&&!hubList().some(x=>x.src==='loc')),'حذف نشانی شخصی');
 ok(!W.errs.length,'بدون خطای صفحه',W.errs);H2.g.closeAllConnections();H2.g.close();await W.close();process.exit(process.exitCode||0);
})().catch(e=>{console.error('FAIL',e);process.exit(1);});
