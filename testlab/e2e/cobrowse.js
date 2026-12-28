// 1.173.0: اشتراک صفحه (WebRTC و مسیر جایگزین)، کنترل برنامهٔ همکار با اجازهٔ او، تصویر صفحه برای دستیار
const two=require('../support/twodev.js');
const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(c||x==null?'':' '+(typeof x==='string'?x:JSON.stringify(x)).slice(0,1200)));if(!c)process.exitCode=1;};
const wf=(p,f,a,t=15000)=>p.waitForFunction(f,a,{timeout:t}).then(()=>true,()=>false);
(async()=>{
 const W=await two({launch:{channel:'chromium'}}),M=[];const pre=cx=>Promise.all([cx.route('https://ai.example/**',r=>{M.push(JSON.parse(r.request().postData()));r.fulfill({status:200,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'},contentType:'application/json',body:JSON.stringify({stop_reason:'end_turn',usage:{},content:[{type:'text',text:'دیدم'}]})});}),
  // تصویر زبانه: یک بوم به اندازهٔ صفحه؛ __tab=false یعنی پنجرهٔ دیگری انتخاب شده است
  cx.addInitScript(()=>{window.__tab=true;navigator.mediaDevices.getDisplayMedia=async()=>{const c=document.createElement('canvas');c.width=innerWidth;c.height=innerHeight;const g=c.getContext('2d');let n=0;setInterval(()=>{g.fillStyle=n++%2?'#0a7':'#07a';g.fillRect(0,0,c.width,c.height);g.fillStyle='#fff';g.fillText('n'+n,50,50);},100);const s=c.captureStream(10);s.getVideoTracks()[0].getCaptureHandle=()=>window.__tab?{handle:CN.me}:null;return s;};})]);
 const A=await W.dev('ali',pre),B=await W.dev('sara',pre);await wf(A,()=>cnUsers().length===1,null,30000);await wf(B,()=>cnUsers().length===1,null,15000);
 await A.evaluate(()=>chGo());await B.evaluate(()=>chGo());
 // صفحهٔ مقصد: فیلدهای آزمایشی
 await A.evaluate(()=>{const f=document.createElement('div');f.id='lab';f.style.cssText='position:fixed;right:20px;top:120px;width:420px;height:560px;overflow:auto;background:#fff;z-index:30';f.innerHTML='<input id="i1" style="display:block;width:300px;height:36px"><select id="s1" style="display:block;width:300px;height:36px"><option>یک</option><option>دو</option><option>سه</option></select><label style="display:block;height:36px"><input id="c1" type="checkbox" style="width:24px;height:24px"></label><input id="p1" type="password" style="display:block;width:300px;height:36px"><button id="b1" style="display:block;width:300px;height:36px">دکمه</button><div style="height:1500px">بلند</div>';document.body.append(f);window.__n=0;document.getElementById('b1').onclick=()=>window.__n++;});
 await A.click('.cb-tab');ok(await A.waitForSelector('#cb-bar',{timeout:5000}).then(()=>true,()=>false),'نوار «به اشتراک گذاشته شده»');
 ok(await B.waitForSelector('.cb-see',{timeout:12000}).then(()=>true,()=>false),'همکار اشتراک را می‌بیند');await B.click('.cb-see');
 ok(await wf(B,()=>CB.view&&CB.view.on&&CB.view.vd.videoWidth>0,null,20000),'تصویر مستقیم (WebRTC)',await B.evaluate(()=>CB.view&&[CB.view.st.textContent,CB.view.pc&&CB.view.pc.connectionState]));ok(await wf(A,()=>/می‌بینند: سارا/.test(document.querySelector('#cb-bar').textContent),null,3000),'صاحب صفحه می‌داند چه کسی می‌بیند');
 // کنترل: رد، بعد اجازه
 await B.click('.cb-ctl');await A.waitForSelector('.rc-ask');await A.click('.rc-no');ok(await wf(B,()=>!CB.ctl&&!CB.view.ask,null,4000),'بدون اجازه کنترلی نیست');
 await B.evaluate(()=>cbEv({k:'d',x:.5,y:.5}));await B.click('.cb-ctl');await A.waitForSelector('.rc-ask');await A.click('.rc-yes');ok(await wf(B,()=>!!CB.ctl,null,4000)&&await wf(A,()=>document.querySelector('#cb-bar.ctl')&&/در دست «سارا»/.test(document.querySelector('#cb-bar').textContent),null,3000),'کنترل با اجازه و نوار قرمز');
 const pos=async s=>A.evaluate(s=>{const r=document.querySelector(s).getBoundingClientRect();return {x:(r.left+r.width/2)/innerWidth,y:(r.top+r.height/2)/innerHeight};},s);
 const at=async p=>{const r=await B.evaluate(()=>{const v=CB.view.vd,r=v.getBoundingClientRect(),k=Math.min(r.width/v.videoWidth,r.height/v.videoHeight);return {l:r.left+(r.width-v.videoWidth*k)/2,t:r.top+(r.height-v.videoHeight*k)/2,w:v.videoWidth*k,h:v.videoHeight*k};});return [r.l+p.x*r.w,r.t+p.y*r.h];},clk=async s=>{const [x,y]=await at(await pos(s));await B.mouse.move(x,y);await B.mouse.click(x,y);await W.sleep(250);};
 await clk('#b1');ok(await A.evaluate(()=>window.__n)===1,'کلیک همکار دکمهٔ درست را می‌زند');ok(await A.evaluate(()=>!!RC.cur&&/سارا/.test(RC.cur.textContent)),'نشانگر با نام همکار');
 await clk('#i1');await B.keyboard.type('سلام دنیا');await W.sleep(300);await B.keyboard.press('Backspace');await W.sleep(300);ok(await A.inputValue('#i1')==='سلام دنی','نوشتن فارسی و پاک کردن',await A.inputValue('#i1'));
 await clk('#c1');ok(await A.isChecked('#c1'),'چک‌باکس');await clk('#s1');await B.waitForSelector('.cb-opts button');await B.click('.cb-opts button:has-text("سه")');await W.sleep(300);ok(await A.evaluate(()=>document.getElementById('s1').value)==='سه','لیست کشویی');
 await clk('#p1');await B.keyboard.type('123');await W.sleep(300);ok(await A.inputValue('#p1')==='','گذرواژه از راه دور نوشته نمی‌شود');
 {const [x,y]=await at(await pos('#lab'));await B.mouse.move(x,y);await B.mouse.wheel(0,400);await W.sleep(400);ok(await A.evaluate(()=>document.getElementById('lab').scrollTop)>200,'چرخ موس');await A.evaluate(()=>{document.getElementById('lab').scrollTop=0;});}
 // پنجرهٔ باز و تأییدها
 await A.evaluate(()=>{openDialog(h('p',{id:'dd'},'متن'),{title:'پنجره'});});await W.sleep(600);ok(await A.evaluate(()=>!!document.querySelector('dialog[open] #cb-bar')),'نوار پایان روی پنجرهٔ باز هم در دسترس است');await A.evaluate(()=>document.querySelector('dialog[open]').close());await W.sleep(600);ok(await A.isVisible('#cb-bar'),'نوار با بستن پنجره نمی‌رود');
 await clk('#cb-bar .cb-end');await clk('#cb-bar .rc-end');ok(await A.evaluate(()=>!!CB.out&&!!CB.by),'همکار نمی‌تواند نوار ایمنی را بزند');
 await A.evaluate(()=>rcRemote({k:'d',x:.5,y:.5},'kasi-digar'));ok(await A.evaluate(()=>!RC.down),'رویداد دستگاه دیگر پذیرفته نمی‌شود');
 await A.click('.rc-end');ok(await wf(B,()=>!CB.ctl,null,4000),'پس گرفتن کنترل');const n0=await A.evaluate(()=>window.__n);await clk('#b1');ok(await A.evaluate(()=>window.__n)===n0,'پس از پایان، کلیک اثری ندارد');
 // دستیار تصویر را می‌بیند
 await A.evaluate(()=>{const c=aiCfg();c.docs.logs=false;c.docs.src='none';c.providers=[{id:'p',kind:'anthropic',name:'x',base:'https://ai.example',key:'k',model:'m'}];c.active='p';aiSave(c);chSend('@دستیار این صفحه چیست؟');});for(let i=0;i<60&&!M.length;i++)await W.sleep(200);ok(M[0]&&M[0].messages[0].content.some(b=>b.type==='image'&&b.source.data.length>500),'تصویر صفحهٔ اشتراکی همراه پیام به دستیار می‌رسد');
 if(process.env.SHOT){await B.screenshot({path:process.env.SHOT+'/cob.png'});}
 // پایان و مسیر جایگزین
 await A.click('.cb-end');ok(await wf(B,()=>!CB.view&&!document.querySelector('.cb-win'),null,5000)&&await A.evaluate(()=>!document.querySelector('#cb-bar')),'پایان اشتراک');ok(await wf(B,()=>!cbShares().length,null,12000),'نشان اشتراک برداشته شد');
 await B.evaluate(()=>{window.RTCPeerConnection.prototype.setRemoteDescription=()=>new Promise(()=>{});});await A.evaluate(()=>{window.__tab=false;cbShare(false);});await B.waitForSelector('.cb-see',{timeout:15000});await B.click('.cb-see');
 ok(await wf(B,()=>CB.view&&CB.view.fr&&CB.view.im.naturalWidth>0,null,22000),'بدون اتصال مستقیم، تصویر کندتر از کانال زنده می‌آید');
 await B.click('.cb-ctl');ok(await wf(B,()=>/پنجره‌های دیگر/.test((document.querySelector('#toast')||{}).textContent||''),null,3000)&&!await A.locator('.rc-ask').count(),'پنجرهٔ دیگر کنترل‌شدنی نیست');
 ok(!W.wire.some(s=>/"sdp"|v=0|data:image/.test(s)),'تصویر و مشخصات اتصال در کانال رمز شده است');ok(!W.errs.length,'بدون خطای صفحه',W.errs);await W.close();process.exit(process.exitCode||0);
})().catch(e=>{console.error('FAIL',e);process.exit(1);});
