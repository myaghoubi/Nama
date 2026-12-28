// 1.172.0: گفتگوی همکاران در پنل دستیار: حضور، پیام و فایل، نام بردن، دستیار شنونده و پاسخ وقتی مخاطب شود، دسترسی؛ هر دو مسیر ارتباط زنده
const two=require('../support/twodev.js');
const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(c||x==null?'':' '+(typeof x==='string'?x:JSON.stringify(x)).slice(0,1200)));if(!c)process.exitCode=1;};
const wf=(p,f,a,t=15000)=>p.waitForFunction(f,a,{timeout:t}).then(()=>true,()=>false);
(async()=>{
 for(const mode of ['sb','hub']){
  const W=await two({mode}),M=[];let reply=[];const pre=cx=>cx.route('https://ai.example/**',r=>{const b=JSON.parse(r.request().postData());M.push(b);r.fulfill({status:200,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'},contentType:'application/json',body:JSON.stringify({stop_reason:'end_turn',usage:{},content:(reply.shift()||[{type:'text',text:'پاسخ نمونه'}])})});});
  const A=await W.dev('ali',pre),B=await W.dev('sara',pre);
  ok(await wf(A,()=>CN.st==='on'&&cnUsers().some(u=>u.nm==='سارا'),null,30000)&&await wf(B,()=>cnUsers().some(u=>u.nm==='علی رضایی'),null,20000),mode+': هر دو همدیگر را آنلاین می‌بینند',[await A.evaluate(()=>[CN.st,CN.err,CN.topic,[...CN.peers]]),await B.evaluate(()=>[CN.st,CN.err,CN.topic,[...CN.peers]])]);
  if(mode==='sb')ok(W.wire.length&&!W.wire.some(s=>/سارا|علی|"u[12]"/.test(s)),'نام و شناسهٔ کاربران در کانال رمز شده است');
  await B.evaluate(()=>chGo());ok(await B.isVisible('.ch-body')&&!await B.locator('.ai-nav a:has-text("دستیار")').count(),mode+': کاربر بدون دسترسی دستیار هم گفتگو دارد');
  await A.evaluate(()=>{CHT.tab='team';aiOpen();});await A.waitForSelector('.ch-in textarea');
  await A.fill('.ch-in textarea','سلام همکاران، گزارش آماده است https://x.example/a');await A.press('.ch-in textarea','Enter');
  ok(await wf(B,()=>/گزارش آماده است/.test(document.querySelector('.ch-body').textContent),null,3000)&&await B.locator('.ch-x a[href="https://x.example/a"]').count()===1,mode+': پیام بی‌درنگ می‌رسد');
  ok(await wf(B,()=>chAll().length===1,null,12000),mode+': پیام در پایگاه ماندگار است');
  if(mode==='hub'){ok(await A.evaluate(()=>CN.via==='hub'&&!CN.ws),'hub: بدون Supabase، از سرور ربات');await B.close();ok(await wf(A,()=>!cnUsers().length,null,12000),'hub: رفتن همکار را سرور خبر می‌دهد');ok(!W.errs.length,'hub: بدون خطای صفحه',W.errs);await W.close();continue;}
  ok(!M.length,'دستیار بدون مخاطب شدن هیچ درخواستی نمی‌فرستد');
  // نام بردن و نشان
  await B.evaluate(()=>aiClose());await A.click('.ch-in textarea');await A.keyboard.type('@سا');await A.waitForSelector('.ch-sug button');ok(/سارا/.test(await A.textContent('.ch-sug')),'پیشنهاد نام پس از @');await A.keyboard.press('Enter');await A.keyboard.type('لطفاً ببین');await A.keyboard.press('Enter');
  ok(await wf(B,()=>{const n=document.querySelector('#ai-btn .ch-n');return n&&/[۱۲]/.test(n.textContent);},null,8000),'شمار خوانده‌نشده روی دکمه');ok(await wf(B,()=>ntfList().some(i=>i.k==='chat'&&/نام برد/.test(i.t)),null,12000),'اعلان نام بردن',await B.evaluate(()=>[chAll().map(r=>r.data),ntfList().length,ntfMay(),NTFC.cw,(actorUser()||{}).id]));
  ok(await A.evaluate(()=>{const u=DB.get('users',[]).find(x=>x.id==='u3'),r=chRows();return ntfChatItems(u,r,Date.now()).length===0&&chMentions('@همه سلام')[0]==='*'&&!chMentions('@سارایی')[0];}),'فقط نام‌برده‌ها خبر می‌گیرند');
  await B.evaluate(()=>{location.hash='#/chat';});await B.waitForSelector('.ch-body');ok(await wf(B,()=>!document.querySelector('#ai-btn .ch-n')&&location.hash!=='#/chat'&&chUnread()===0,null,6000),'باز کردن از اعلان و خوانده شدن');
  // فایل
  await B.setInputFiles('.ch-file',{name:'قیمت.csv',mimeType:'text/csv',buffer:Buffer.from('کالا,قیمت\nمیز,۱۲۰\n')});await B.waitForSelector('.ch-pre .s-ok');await B.fill('.ch-in textarea','فهرست قیمت');await B.click('.ch-send');ok(await wf(A,()=>/قیمت\.csv/.test(document.querySelector('.ch-body').textContent),null,4000),'اشتراک فایل');
  await B.evaluate(()=>chSend('@دستیار سلام'));await W.sleep(400);ok(!M.length,'کاربر بدون سطح دستیار نمی‌تواند آن را به کار بگیرد');
  // دستیار مخاطب می‌شود
  await A.evaluate(()=>{const c=aiCfg();c.docs.logs=false;c.docs.src='none';c.levels[2].confirm=false;c.providers=[{id:'p',kind:'anthropic',name:'x',base:'https://ai.example',key:'k',model:'m'}];c.active='p';aiSave(c);});
  reply=[[{type:'tool_use',id:'t1',name:'create_domain',input:{name:'رنگ‌ها',items:[{value:'آبی'},{value:'سبز'}]}}],[{type:'text',text:'دامنهٔ **رنگ‌ها** ساخته شد. @سارا ببین'}]];
  await A.evaluate(()=>{const u=DB.get('users',[]);window.__n=getDomains().length;});await A.fill('.ch-in textarea','دستیار، یک دامنهٔ رنگ‌ها بساز');await A.press('.ch-in textarea','Enter');
  ok(await A.waitForSelector('.ch-job .ai-card.s-ask',{timeout:15000}).then(()=>true,()=>false),'تأیید تغییر فقط نزد درخواست‌کننده، حتی با تأیید خاموش',JSON.stringify(M.slice(1).map(m=>m.messages.slice(-1))));ok(await wf(B,()=>/در حال پاسخ به علی/.test(document.querySelector('.ch-body').textContent),null,3000)&&!await B.locator('.ai-card').count(),'همکاران می‌بینند که دستیار مشغول است');
  const S=M[0]||{},ut=JSON.stringify(S.messages||[]);ok(/گزارش آماده است/.test(ut)&&/قیمت\.csv/.test(ut)&&/خطاب به تو/.test(ut)&&/گفتگوی گروهی همکاران/.test(S.system||''),'دستیار به محتوای گفتگو دسترسی دارد',ut);
  await A.click('.ch-job .ai-card button.primary');ok(await wf(B,()=>/ساخته شد/.test(document.querySelector('.ch-m.ai')?.textContent||'')&&/با دسترسی علی/.test(document.querySelector('.ch-m.ai').textContent),null,8000)&&await A.evaluate(()=>getDomains().some(d=>d.name==='رنگ‌ها')),'کار انجام و نتیجه در گروه گزارش شد');
  ok(await A.evaluate(()=>!AIS.items.length&&!AIS.msgs.length),'گفتگوی خصوصی با دستیار جداست');
  reply=[[{type:'tool_use',id:'t2',name:'chat_file',input:{name:'قیمت'}},{type:'tool_use',id:'t3',name:'chat_read',input:{from:'سارا'}}],[{type:'text',text:'میز ۱۲۰ است'}]];const n=M.length;
  await A.locator('.ch-m.ai .ch-rep').first().click();await A.fill('.ch-in textarea','قیمت میز چند است؟');await A.click('.ch-send');ok(await wf(A,()=>document.querySelectorAll('.ch-m.ai').length===2,null,25000)&&/میز/.test(JSON.stringify(M.at(-1).messages))&&/فهرست قیمت/.test(JSON.stringify(M.at(-1).messages)),'پاسخ به پیام دستیار هم خطاب است؛ خواندن فایل و پیام‌ها',M.at(-1)&&M.at(-1).messages.slice(-1));
  // حذف
  await A.locator('.ch-m.me .ch-del').first().click();ok(await wf(B,()=>/این پیام حذف شد/.test(document.querySelector('.ch-body').textContent),null,12000),'حذف پیام برای همه');
  ok(await B.evaluate(()=>[...document.querySelectorAll('.ch-m')].filter(e=>e.querySelector('.ch-del')).every(e=>e.classList.contains('me'))),'کاربر عادی فقط پیام خودش را حذف می‌کند');
  await B.fill('.ch-in textarea','نیمه‌کاره');await A.evaluate(()=>chSend('پیام تازه'));await wf(B,()=>/پیام تازه/.test(document.querySelector('.ch-body').textContent),null,5000);ok(await B.inputValue('.ch-in textarea')==='نیمه‌کاره','رسیدن پیام، متن در حال نوشتن را پاک نمی‌کند');
  if(process.env.SHOT){await A.locator('#ai-panel').screenshot({path:process.env.SHOT+'/teamchat.png'});await B.setViewportSize({width:390,height:800});await B.screenshot({path:process.env.SHOT+'/teamchat-m.png'});}
  // دسترسی
  ok(await A.evaluate(()=>chToAi('سلام دستیار، کمک')&&chToAi('لطفاً @دستیار ببین')&&!chToAi('دستیاران جدید آمدند')&&!chToAi('از دستیار بپرس')),'تشخیص مخاطب');
  await A.evaluate(()=>{DB.set('roles',DB.get('roles',[]).map(r=>r.id==='r2'?{...r,ops:{...r.ops,chat:0}}:r));sbSchedule(10);});ok(await wf(B,()=>!chatMay(),null,30000)&&await wf(B,()=>!CN.topic,null,8000),'نقش غیرمجاز از گفتگو و کانال زنده بیرون می‌رود');
  ok(!W.errs.length,'بدون خطای صفحه',W.errs);await W.close();}
 process.exit(process.exitCode||0);
})().catch(e=>{console.error('FAIL',e);process.exit(1);});
