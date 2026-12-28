// 1.175.0: گفتگوی همکاران و دستیار از راه سرور ربات (nama-bot.js) با پشتیبان Supabase Realtime؛ کار دستیار جلوی چشم همه
const two=require('../support/twodev.js');
const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(c||x==null?'':' '+(typeof x==='string'?x:JSON.stringify(x)).slice(0,1200)));if(!c)process.exitCode=1;};
const wf=(p,f,a,t=15000)=>p.waitForFunction(f,a,{timeout:t}).then(()=>true,()=>false);
(async()=>{
 const W=await two({mode:'both'}),M=[];let reply=[],hold=null;const pre=cx=>cx.route('https://ai.example/**',async r=>{M.push(JSON.parse(r.request().postData()));if(M.length>1&&hold)await hold;r.fulfill({status:200,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'},contentType:'application/json',body:JSON.stringify({stop_reason:'end_turn',usage:{},content:reply.shift()||[{type:'text',text:'تمام'}]})});});
 const A=await W.dev('ali',pre),B=await W.dev('sara',pre),bc=()=>W.wire.filter(s=>/"event":"broadcast"/.test(s)).length;
 ok(await wf(A,()=>CN.via==='hub'&&CN.won&&CN.hp.size===1&&CN.wp.size===1&&cnUsers().length===1&&cnUsers()[0].dev.length===1,null,30000)&&await wf(B,()=>CN.via==='hub'&&CN.hp.size===1,null,15000),'هر دو از راه سرور ربات وصل‌اند و Supabase آماده‌به‌کار است',await A.evaluate(()=>[CN.via,CN.won,CN.herr,[...CN.hp],[...CN.wp]]));
 await A.evaluate(()=>chGo());await B.evaluate(()=>chGo());let n=bc();await A.evaluate(()=>chSend('از راه سرور'));ok(await wf(B,()=>/از راه سرور/.test(document.querySelector('.ch-body').textContent),null,2000)&&bc()===n,'پیام از سرور ربات می‌رود و سهمیهٔ Supabase مصرف نمی‌شود');
 // کار دستیار برای همه
 await A.evaluate(()=>{const c=aiCfg();c.docs.logs=false;c.docs.src='none';c.providers=[{id:'p',kind:'anthropic',name:'x',base:'https://ai.example',key:'k',model:'m'}];c.active='p';aiSave(c);});let go;hold=new Promise(r=>{go=r;});
 reply=[[{type:'text',text:'اول گفتگو را می‌خوانم.'},{type:'tool_use',id:'t1',name:'chat_read',input:{query:'سرور'}}],[{type:'text',text:'نتیجه: **یک پیام** بود.'}]];
 await A.evaluate(()=>chSend('@دستیار پیام‌ها را ببین'));ok(await wf(B,()=>{const e=document.querySelector('.ch-ab');return e&&/خواندن گفتگوی همکاران/.test(e.textContent)&&/اول گفتگو را می‌خوانم/.test(e.textContent)&&/در حال پاسخ به علی/.test(e.textContent);},null,8000),'همکار گام‌ها و متن میانی دستیار را همان لحظه می‌بیند',await B.textContent('.ch-body'));go();
 ok(await wf(B,()=>{const e=document.querySelector('.ch-m.ai');return e&&/اول گفتگو/.test(e.textContent)&&/یک پیام/.test(e.textContent)&&/کارهای دستیار \(۱\)/.test(e.textContent)&&!document.querySelector('.ch-ab');},null,8000),'پاسخ کامل با فهرست کارها برای همه می‌ماند',await B.textContent('.ch-body'));ok(await wf(B,()=>chAll().some(r=>r.data.ai&&r.data.st&&r.data.st[0].s==='ok'),null,12000),'فهرست کارها همراه پیام ذخیره شده است');
 // منتظر تأیید
 reply=[[{type:'tool_use',id:'t2',name:'create_domain',input:{name:'رنگ',items:[{value:'آبی'}]}}],[{type:'text',text:'رد شد.'}]];await A.evaluate(()=>chSend('@دستیار دامنه بساز'));ok(await wf(B,()=>/منتظر تأیید علی/.test((document.querySelector('.ch-ab')||{}).textContent||''),null,8000)&&!await B.locator('.ch-ab button').count(),'همکار می‌بیند که کار منتظر تأیید است، بی‌آنکه بتواند تأیید کند');await A.click('.ch-job .ai-card .btn:not(.primary)');await wf(A,()=>!CHT.job);
 // از گفتگوی خصوصی فقط با خواست کاربر
 reply=[[{type:'text',text:'پاسخ خصوصی'}]];const k=await A.evaluate(()=>chAll().length);await A.evaluate(async()=>{chTab('ai');await aiSend('سلام');});ok(await A.evaluate(()=>chAll().length)===k,'گفتگوی خصوصی خودبه‌خود به گروه نمی‌رود');await A.locator('.ch-share').last().click();ok(await wf(B,()=>/پاسخ خصوصی/.test(document.querySelector('.ch-body').textContent)&&/فرستادهٔ علی/.test(document.querySelector('.ch-body').textContent),null,5000),'فرستادن پاسخ خصوصی به همکاران');
 // یک دستگاه به سرور ربات نمی‌رسد ⇒ از راه Supabase جدا نمی‌افتد؛ پیام دوباره نمی‌آید
 await B.context().route(/127\.0\.0\.1:\d+\/(ticket|events|signal)/,r=>r.abort());await B.evaluate(()=>{LIVE.rooms.forEach(R=>{liveClose(R);R.err='x';});livePaint();});
 ok(await wf(B,()=>CN.via==='sb'&&CN.st==='on',null,8000)&&await wf(A,()=>CN.hp.size===0&&CN.wp.size===1&&cnUsers().length===1,null,15000),'دستگاه بی‌دسترسی به سرور ربات همچنان آنلاین دیده می‌شود',await A.evaluate(()=>[[...CN.hp],[...CN.wp]]));
 await A.evaluate(()=>{window.__g=0;cnOn('t1',()=>window.__g++);});await B.evaluate(()=>{window.__g=0;cnOn('t1',()=>window.__g++);});await W.sleep(300);await A.evaluate(()=>cnSend('t1',{}));await B.evaluate(()=>cnSend('t1',{}));await W.sleep(600);ok(await A.evaluate(()=>window.__g)===1&&await B.evaluate(()=>window.__g)===1,'پیام‌ها دوطرفه و یک بار می‌رسند',[await A.evaluate(()=>window.__g),await B.evaluate(()=>window.__g)]);
 await B.context().unroute(/127\.0\.0\.1:\d+\/(ticket|events|signal)/);await B.evaluate(()=>{LIVE.rooms.forEach(R=>{R.n=0;liveOpen(R);});});ok(await wf(B,()=>CN.via==='hub',null,10000)&&await wf(A,()=>CN.hp.size===1,null,10000),'بازگشت به سرور ربات');
 // نشانی شبکهٔ داخلی
 ok(await A.evaluate(()=>liveUrlOk('http://192.168.1.20:8787')&&liveUrlOk('http://server:8787')&&!liveUrlOk('http://example.com')&&liveUrlOk('https://x.ir')),'نشانی http شبکهٔ داخلی برای برنامه‌ای که با http باز شده');
 await A.evaluate(()=>{location.hash='#/sync';});ok(await wf(A,()=>/از راه همین هماهنگ‌کننده/.test((document.querySelector('.live-chat')||{}).textContent||''),null,6000),'صفحهٔ همگام‌سازی مسیر گفتگو را نشان می‌دهد');
 if(process.env.SHOT){await B.locator('#ai-panel').screenshot({path:process.env.SHOT+'/chhub.png'});}
 ok(!W.errs.length,'بدون خطای صفحه',W.errs);await W.close();process.exit(process.exitCode||0);
})().catch(e=>{console.error('FAIL',e);process.exit(1);});
