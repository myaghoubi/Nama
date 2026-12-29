// 1.177.0: گفتگوی خصوصی رمزشدهٔ دو همکار، و صدای دوطرفه هنگام اشتراک صفحه با قطع صدا
const two=require('../support/twodev.js');
const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(c||x==null?'':' '+(typeof x==='string'?x:JSON.stringify(x)).slice(0,1200)));if(!c)process.exitCode=1;};
const wf=(p,f,a,t=15000)=>p.waitForFunction(f,a,{timeout:t}).then(()=>true,()=>false);
(async()=>{
 const W=await two({launch:{channel:'chromium',args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']}});
 const pre=cx=>cx.addInitScript(()=>{navigator.mediaDevices.getDisplayMedia=async()=>{const c=document.createElement('canvas');c.width=innerWidth;c.height=innerHeight;const g=c.getContext('2d');let n=0;setInterval(()=>{g.fillStyle=n++%2?'#0a7':'#07a';g.fillRect(0,0,c.width,c.height);},100);const s=c.captureStream(10);s.getVideoTracks()[0].getCaptureHandle=()=>({handle:CN.me});return s;};});
 const A=await W.dev('ali',pre),B=await W.dev('sara',pre),C=await W.dev('hasan',pre);for(const p of [A,B,C])await wf(p,()=>cnUsers().length===2,null,30000);
 const body=p=>p.evaluate(()=>(document.querySelector('.ch-body')||{}).textContent||'');
 await wf(A,()=>new Set(dmRaw(/^__k:/).map(r=>r.data.u)).size===3,null,30000);
 // آغاز با انتخاب همکار
 await A.evaluate(()=>chGo());await C.evaluate(()=>chGo());await A.click('.dm-new');await A.fill('dialog[open] input[type=search]','سار');ok(await A.locator('.dm-list button').count()===1,'جستجوی همکار');await A.click('.dm-list button');
 ok(await A.evaluate(()=>CHT.room==='u2')&&/خصوصی/.test(await A.textContent('.dm-h'))&&/سارا/.test(await A.textContent('.ai-tb.on')),'گفتگوی خصوصی با سارا باز شد');
 await A.fill('.ch-in textarea','رمز کار: پرتقال');await A.press('.ch-in textarea','Enter');
 ok(await wf(B,()=>dmRows('u1').some(r=>/پرتقال/.test(r.data.x||'')),null,12000),'سارا پیام را می‌خواند',await B.evaluate(()=>[DM.err,DM.keys.size,dmRaw(/^__/).map(r=>r.id),dmRows('u1')]));
 ok(await wf(B,()=>/[۱]/.test((document.querySelector('#ai-btn .ch-n')||{}).textContent||''),null,8000),'شمار خوانده‌نشده');ok(await wf(B,()=>ntfList().some(i=>/پیام خصوصی از علی/.test(i.t)&&!i.b&&i.h==='#/chat/u1'),null,8000),'اعلان بدون متن پیام');
 for(let i=0;i<10&&!await C.evaluate(async()=>{await sbSync({why:'push'}).catch(()=>{});return dmRaw(/^__d:/).length;});i++)await W.sleep(1000);
 ok(await C.evaluate(async()=>{await dmTick();const s=JSON.stringify(Store.records.__chat);return [dmRaw(/^__d:/).length===1,!/پرتقال/.test(s),!dmAll().length,!ntfList().some(i=>/خصوصی/.test(i.t)),!DM.keys.size,!/پرتقال/.test(document.body.textContent)].join();})==='true,true,true,true,true,true','همکار سوم فقط متن رمز را دارد و چیزی نمی‌بیند');
 ok(await A.evaluate(()=>!chRows().some(r=>/^__d/.test(r.id))),'پیام خصوصی به گروه و دستیار نمی‌رسد');
 // پاسخ از نشانی اعلان
 await B.evaluate(()=>{location.hash='#/chat/u1';});await B.waitForSelector('.dm-h');ok(await wf(B,()=>/پرتقال/.test(document.querySelector('.ch-body').textContent)&&!document.querySelector('#ai-btn .ch-n'),null,8000),'باز کردن از اعلان و خوانده شدن');
 await B.fill('.ch-in textarea','دیدم');await B.press('.ch-in textarea','Enter');ok(await wf(A,()=>/دیدم/.test(document.querySelector('.ch-body').textContent),null,8000),'پاسخ');
 // پاک کردن سابقه فقط روی همین دستگاه (1.184.0)
 await A.evaluate(()=>{window.confirm=t=>{window.__cf=t;return true;};});const n0=await A.evaluate(()=>[dmRows('u2').length,dmAll().length]);await A.click('.ch-clr');ok(await A.evaluate(()=>!dmRows('u2').length&&!!document.querySelector('.ch-cut')&&!document.querySelector('.ch-body .ch-msg')&&/سارا/.test(__cf))&&await A.evaluate(()=>dmAll().length)===n0[1],'سابقهٔ خصوصی از این دستگاه پاک شد و رکوردها ماند');
 await A.evaluate(()=>sbSync({why:'push'}).catch(()=>{}));await W.sleep(1500);ok(await B.evaluate(()=>dmRows('u1').some(r=>/پرتقال/.test(r.data.x||''))),'نزد همکار می‌ماند');ok(await A.evaluate(()=>!chCut('')&&chCut('u2')>0),'گفتگوهای دیگر دست نمی‌خورند');
 await A.click('.ch-cut .btn');ok(await A.evaluate(()=>dmRows('u2').length)===n0[0],'نمایش دوباره');
 // فایل رمزشده
 await A.setInputFiles('.ch-file',{name:'حقوق.txt',mimeType:'text/plain',buffer:Buffer.from('محرمانه‌ترین')});await A.waitForSelector('.ch-pre .s-ok');await A.click('.ch-send');ok(await wf(B,()=>!!document.querySelector('.dm-f')&&/حقوق\.txt/.test(document.querySelector('.dm-f').textContent),null,12000),'فایل با نامش نزد گیرنده');
 const enc=await A.evaluate(async()=>{const r=dmAll().find(x=>x.data.f),b=await FS.get(r.data.f[0].id),m=DM.dec.get(r.id).d.f[0];return {raw:await b.blob.text(),plain:await(await dmOpenFile(m,r)).text(),row:JSON.stringify(r)};});ok(!/محرمانه/.test(enc.raw)&&enc.plain==='محرمانه‌ترین'&&!/حقوق/.test(enc.row),'محتوا و نام فایل در انبار رمز است',enc.row);
 // دستگاه تازهٔ سارا پیام‌های پیشین را می‌خواند
 const B2=await W.dev('sara',pre);ok(await wf(B2,()=>typeof dmRows==='function'&&dmRows('u1').some(r=>/پرتقال/.test(r.data.x||'')),null,40000),'دستگاه دوم همان کاربر، پیام‌های پیشین را هم می‌خواند',await B2.evaluate(()=>[DM.err,DM.keys.size]));await B2.close();
 // حذف، پیش‌نویس هر گفتگو
 await A.locator('.ch-m.me .ch-del').first().click();ok(await wf(B,()=>/این پیام حذف شد/.test(document.querySelector('.ch-body').textContent)&&!/پرتقال/.test(document.querySelector('.ch-body').textContent),null,12000),'حذف برای هر دو');
 await A.fill('.ch-in textarea','نیمه');await A.click('.ai-tb[data-r=""]');ok(await A.inputValue('.ch-in textarea')===''&&!/دیدم/.test(await body(A)),'گروه جداست');await A.click('.ai-tb[data-r="u2"]');ok(await A.inputValue('.ch-in textarea')==='نیمه','پیش‌نویس هر گفتگو می‌ماند');
 if(process.env.SHOT)await A.locator('#ai-panel').screenshot({path:process.env.SHOT+'/dm.png'});
 // ---- اشتراک صفحهٔ خصوصی با صدا
 await A.click('.cb-tab');await A.waitForSelector('#cb-bar');ok(/فقط با سارا/.test(await A.textContent('#cb-bar')),'اشتراک فقط با همین همکار');ok(await B.waitForSelector('.cb-see',{timeout:15000}).then(()=>true,()=>false),'سارا دکمهٔ مشاهده دارد');
 await wf(C,()=>[...CN.peers.values()].some(p=>p.sh),null,12000);ok(await C.evaluate(()=>!cbShares().length&&!document.querySelector('.cb-see')),'نفر سوم اشتراک خصوصی را نمی‌بیند');
 await C.evaluate(async()=>{const x=[...CN.peers].find(([,p])=>p.sh);await cbWatch({d:x[0],u:x[1].u,nm:'x',...x[1].sh});});ok(await wf(C,()=>!CB.view,null,8000)&&await A.evaluate(()=>!CB.out.V.size),'درخواست مستقیم نفر سوم هم رد می‌شود');
 await B.click('.cb-see');ok(await wf(B,()=>CB.view&&CB.view.on&&CB.view.vd.videoWidth>0,null,20000),'تصویر');
 // بلندی صدای رسیده؛ دستگاه ساختگی بوق می‌فرستد
 const lvl=(p,who)=>p.evaluate(async who=>{const st=who==='view'?CB.view.au.srcObject:[...CB.out.V.values()][0].au.srcObject;const ax=new AudioContext(),an=ax.createAnalyser(),b=new Float32Array(2048);ax.createMediaStreamSource(st).connect(an);let m=0;for(let i=0;i<50;i++){await new Promise(r=>setTimeout(r,50));an.getFloatTimeDomainData(b);b.forEach(v=>{m=Math.max(m,Math.abs(v));});}ax.close();return m;},who);
 ok(await wf(B,()=>!!CA.mic,null,6000)&&await wf(A,()=>!!CA.mic&&[...CB.out.V.values()].some(v=>v.au),null,8000),'میکروفون دو طرف خودکار روشن شد');const a1=await lvl(B,'view'),b1=await lvl(A,'out');ok(a1>.01,'صدای صاحب صفحه می‌رسد',a1);ok(b1>.01,'صدای بیننده می‌رسد',b1);
 await A.click('#cb-bar .cb-mic');ok(await wf(B,()=>!CB.view.om.hidden,null,5000),'بیننده می‌داند صدای همکار قطع است');await W.sleep(700);const a2=await lvl(B,'view'),b2=await lvl(A,'out');ok(a2<.005&&b2>.01,'قطع صدا فقط صدای همان فرد را قطع می‌کند',[a2,b2]);
 await B.click('.cb-win .cb-mic');ok(await wf(A,()=>/🔇/.test(document.querySelector('#cb-bar').textContent),null,5000),'صاحب صفحه می‌داند صدای بیننده قطع است');await W.sleep(700);const b3=await lvl(A,'out');ok(b3<.005,'قطع صدای بیننده',b3);
 await A.click('#cb-bar .cb-mic');ok(await wf(B,()=>CB.view.om.hidden,null,5000),'وصل دوباره');await W.sleep(400);const a3=await lvl(B,'view');ok(a3>.01,'صدا برگشت',a3);
 if(process.env.SHOT){await A.screenshot({path:process.env.SHOT+'/dm-a.png'});await B.screenshot({path:process.env.SHOT+'/dm-b.png'});}
 await A.click('.cb-end');ok(await wf(B,()=>!CB.view&&!CA.mic,null,6000)&&await A.evaluate(()=>!CA.mic),'پایان اشتراک، میکروفون هر دو را آزاد می‌کند');
 ok(!W.wire.some(s=>/پرتقال/.test(s)),'در کانال زنده هم رمز است');ok(!W.errs.length,'بدون خطای صفحه',W.errs);await W.close();process.exit(process.exitCode||0);
})().catch(e=>{console.error('FAIL',e);process.exit(1);});
