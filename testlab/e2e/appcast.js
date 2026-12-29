// 1.186.0: اشتراک «همین برنامه» در مرورگر گوشی (بدون getDisplayMedia)، زبانه‌های پنل دستیار و شمار پیام تازه
const two=require('../support/twodev.js');
const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(c||x==null?'':' '+(typeof x==='string'?x:JSON.stringify(x)).slice(0,1200)));if(!c)process.exitCode=1;};
const wf=(p,f,a,t=15000)=>p.waitForFunction(f,a,{timeout:t}).then(()=>true,()=>false);
(async()=>{
 const W=await two({launch:{channel:'chromium'}});
 const A=await W.dev('ali',cx=>cx.addInitScript(()=>{Object.defineProperty(navigator,'userAgent',{get:()=>'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Mobile Safari/537.36'});delete MediaDevices.prototype.getDisplayMedia;})),B=await W.dev('sara');await A.setViewportSize({width:412,height:820});
 await wf(A,()=>cnUsers().length===1,null,30000);await wf(B,()=>cnUsers().length===1,null,15000);
 // زبانه‌ها و سر پنل
 await A.evaluate(()=>{chTab('ai');aiOpen();});const nav=()=>A.evaluate(()=>[...document.querySelectorAll('#ai-panel .ai-tb')].map(b=>[b.dataset.r,b.getAttribute('aria-selected'),(b.querySelector('.ch-bdg')||{}).textContent||'']));
 let n=await nav();ok(n.length===3&&n[0].join()==='ai,true,'&&n[1].join()===',false,'&&n[2][0]==='u2','زبانهٔ دستیار، گروه و همکار آنلاین',n);
 ok(await A.evaluate(()=>{const t=document.querySelector('#ai-panel').textContent;return !/خودترمیمی|تنظیمات هوش مصنوعی/.test(document.querySelector('.ai-nav').textContent)&&document.querySelector('.ai-head .ai-set').nextElementSibling.getAttribute('aria-label')==='بستن'&&!!t;}),'تنظیمات فقط آیکونی کنار بستن است');
 await B.evaluate(()=>chGo());await B.fill('.ch-in textarea','سلام گروه');await B.click('.ch-send');await B.click('.ai-tb[data-r="u1"]');await B.fill('.ch-in textarea','سلام خصوصی');await B.click('.ch-send');
 ok(await wf(A,()=>{const q=k=>(document.querySelector(`#ai-panel .ai-tb[data-r="${k}"] .ch-bdg`)||{}).textContent;return q('')==='۱'&&q('u2')==='۱';},null,20000),'شمار پیام تازه کنار هر زبانه، هنگام کار با دستیار',await nav());
 if(process.env.SHOT)await A.screenshot({path:process.env.SHOT+'/tabs-ai.png'});
 await A.click('.ai-tb[data-r="u2"]');ok(await wf(A,()=>/سلام خصوصی/.test(document.querySelector('.ch-body').textContent)&&!document.querySelector('.ai-tb[data-r="u2"] .ch-bdg')&&(document.querySelector('.ai-tb[data-r=""] .ch-bdg')||{}).textContent==='۱',null,30000),'باز کردن زبانه فقط شمار همان را برمی‌دارد',await nav());
 if(process.env.SHOT)await A.screenshot({path:process.env.SHOT+'/tabs-dm.png'});
 await A.fill('.ch-in textarea','نیمه');await A.click('.ai-tb[data-r="ai"]');ok(!/نیمه/.test(await A.inputValue('#ai-panel>.ai-foot textarea')),'متن همکار به دستیار نمی‌رود');await A.click('.ai-tb[data-r="u2"]');ok(await A.inputValue('.ch-in textarea')==='نیمه','پیش‌نویس می‌ماند');await A.fill('.ch-in textarea','');
 await A.click('.ai-tb[data-r=""]');await A.focus('.ai-tb.on');await A.keyboard.press('ArrowRight');ok((await nav())[0][1]==='true','جابه‌جایی با صفحه‌کلید',await nav());await A.click('.ai-tb[data-r=""]');
 // اشتراک از گوشی
 ok(await A.locator('.cb-tab').count()===1&&!await A.locator('.cb-any').count(),'در گوشی فقط «همین برنامه»');
 await A.evaluate(()=>{const f=document.createElement('div');f.id='lab';f.style.cssText='position:fixed;left:20px;top:200px;width:360px;height:300px;overflow:auto;background:#ff0000;z-index:60';f.innerHTML='<div style="height:100px"></div><button id="b1" style="display:block;width:300px;height:60px;margin:0">دکمه</button><input id="p1" type="password" value="ramz-serri"><div style="height:900px;background:#00f">x</div>';document.body.append(f);window.__n=0;document.getElementById('b1').onclick=()=>window.__n++;});
 await A.click('.cb-tab');ok(await A.waitForSelector('#cb-bar',{timeout:8000}).then(()=>true,()=>false)&&await A.evaluate(()=>CB.out.self&&!!CB.out.app&&aiPanelEl.hidden),'اشتراک آغاز شد و پنل کنار رفت');
 ok(!await A.evaluate(async()=>(await acSvg({z:1})).s.includes('ramz')),'گذرواژه در تصویر نیست');
 await B.evaluate(()=>chRoom(''));await B.waitForSelector('.cb-see',{timeout:15000});await B.click('.cb-see');ok(await wf(B,()=>CB.view&&CB.view.on&&CB.view.vd.videoWidth>0,null,20000),'تصویر گوشی به همکار می‌رسد');
 const px=(x,y)=>B.evaluate(([x,y])=>{const v=CB.view.vd,c=document.createElement('canvas');c.width=v.videoWidth;c.height=v.videoHeight;const g=c.getContext('2d');g.drawImage(v,0,0);return [...g.getImageData(Math.round(x*c.width),Math.round(y*c.height),1,1).data];},[x,y]),near=async(x,y,t)=>{let p;for(let i=0;i<40;i++){p=await px(x,y);if(p.slice(0,3).every((v,k)=>Math.abs(v-t[k])<70))return true;await W.sleep(250);}return p;};
 let r=await near(200/412,240/820,[255,0,0]);ok(r===true,'رنگ و جای درست در تصویر',r);
 ok(await A.evaluate(async()=>{const s=(await acSvg({z:1})).s,d=new DOMParser().parseFromString(s,'image/svg+xml').querySelector('#cb-bar'),b=document.getElementById('cb-bar').getBoundingClientRect();return Math.abs(parseFloat(d.style.left)-b.left)<1.5&&d.style.transform==='translate(0px)';}),'عنصر وسط‌چین با transform سر جایش است');
 await A.evaluate(()=>{document.getElementById('lab').scrollTop=400;});r=await near(100/412,240/820,[0,0,255]);ok(r===true,'پیمایش درون کادر دیده می‌شود',r);await A.evaluate(()=>{document.getElementById('lab').scrollTop=0;});
 if(process.env.SHOT){await W.sleep(1500);await B.screenshot({path:process.env.SHOT+'/cast-view.png'});}
 await B.click('.cb-ctl');await A.waitForSelector('.rc-ask');await A.click('.rc-yes');await wf(B,()=>!!CB.ctl,null,5000);const q=await A.evaluate(()=>{const r=document.getElementById('b1').getBoundingClientRect();return {x:(r.left+r.width/2)/innerWidth,y:(r.top+r.height/2)/innerHeight};});
 await B.evaluate(q=>{cbEv({k:'d',b:0,...q});cbEv({k:'u',b:0,...q});},q);ok(await wf(A,()=>window.__n===1,null,5000),'کنترل برنامهٔ گوشی با اجازه');
 const k=await A.evaluate(()=>CB.out.app.A.n);await W.sleep(1500);const k2=await A.evaluate(()=>CB.out.app.A.n);ok(k2-k<=7,'فاصلهٔ تصویرها محدود است',[k,k2]);
 await A.click('.rc-end');await A.click('.cb-end');ok(await wf(B,()=>!CB.view,null,6000)&&await A.evaluate(()=>!CB.out),'پایان اشتراک');
 ok(!W.errs.length,'بدون خطای صفحه',W.errs);await W.close();process.exit(process.exitCode||0);
})().catch(e=>{console.error('FAIL',e);process.exit(1);});
