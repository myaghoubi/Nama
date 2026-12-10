// کارتابل در ربات بله و تلگرام (1.40.0): شروع دریافت بله، منو و کارتابل متناسب با نقش مشترک، انجام وظیفه، پیش‌نویس، تعلیق، اعلان، شروع فرایند
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.xml':'application/xml'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:950}});
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});});await pg.reload();await pg.waitForTimeout(500);
 // نصب فرایند آزمایشی و بدل API ربات‌ها
 await pg.evaluate(async()=>{const sy=INFO_SYSTEMS.find(x=>x.id==='mlx');await installSystem(sy);
   DB.set('roles',DB.get('roles',[]).map(r=>/آزمایشی/.test(r.name)?{...r,perms:['records']}:r));
   window.__calls=[];window.__ups={bale:[],telegram:[]};
   botCall=async(p,method,body)=>{__calls.push({p,method,body});if(method==='getMe')return {username:'testbot',first_name:'ربات'};if(method==='getUpdates'){const u=__ups[p];__ups[p]=[];return u;}if(method==='getWebhookInfo')return {url:''};return {message_id:__calls.length};};
   DB.set('bale',{enabled:true,token:'B'});DB.set('telegram',{enabled:true,token:'T'});});
 // دکمهٔ «شروع دریافت» بله
 await pg.evaluate(()=>{location.hash='#/bale';});await pg.waitForTimeout(500);
 ok(await pg.locator('#app button:has-text("شروع دریافت")').count()===1,'Bale settings page has the «start receiving» button');
 await pg.evaluate(()=>{__ups.bale=[{update_id:7,message:{message_id:1,chat:{id:222,type:'private'},from:{id:222,first_name:'مریم',username:'maryam'},text:'/start'}}];});
 await pg.click('#app button:has-text("شروع دریافت")');await pg.waitForTimeout(1500);
 let R=await pg.evaluate(()=>({run:BalePoll.running,sub:DB.get('tgsubs',[]).find(s=>s.id==='b:222'),calls:__calls.filter(c=>c.method==='sendMessage'),cmds:__calls.some(c=>c.p==='bale'&&c.method==='setMyCommands'),st:DB.get('balestate',{}).offset,on:DB.get('balecollector',{}).on}));
 console.log(JSON.stringify({run:R.run,sub:R.sub,st:R.st,on:R.on,send:R.calls.map(c=>[c.p,c.body.chat_id])}));
 ok(R.run&&R.on&&R.sub&&R.sub.p==='bale'&&R.st===8&&R.calls.length&&R.calls.every(c=>c.p==='bale'&&c.body.chat_id==='222')&&R.cmds,'Bale polling: subscriber joined with /start, replies routed to the Bale API');
 ok(await pg.locator('#app button:has-text("توقف دریافت")').count()===1&&/مشترکین بله \(۱\)/.test(await pg.textContent('#app')),'Bale collector card shows status and subscribers');
 const lastKb=()=>pg.evaluate(()=>{const c=__calls.filter(x=>x.method==='sendMessage').pop();return c?{chat:c.body.chat_id,text:c.body.text,kb:((c.body.reply_markup||{}).inline_keyboard||[]).flat().map(b=>[b.text,b.callback_data])}:null;});
 ok(!(await lastKb()).kb.some(b=>/^k[ip]:/.test(b[1])),'subscriber with the default role: no cartable in the menu');
 // نقش‌ها: مریم (بله) مدیر واحد، علی (تلگرام) کارمند
 await pg.evaluate(async()=>{await onMessage({message_id:2,chat:{id:111,type:'private'},from:{id:111,first_name:'علی'},text:'/start'});
   DB.set('tgsubs',DB.get('tgsubs',[]).map(s=>s.id==='b:222'?{...s,roles:['مدیر واحد (آزمایشی)']}:s.id===111?{...s,roles:['کارمند (آزمایشی)']}:s));});
 const cb=(chat,data)=>pg.evaluate(([chat,data])=>onCallback({id:'c'+Math.random(),data,from:{id:chat,first_name:chat==='b:222'?'مریم':'علی'},message:{message_id:9,chat:{id:chat,type:'private'}}}),[chat,data]);
 const msg=(chat,text)=>pg.evaluate(([chat,text])=>onMessage({message_id:3,chat:{id:chat,type:'private'},from:{id:chat,first_name:chat==='b:222'?'مریم':'علی'},text}),[chat,text]);
 // پاسخ خودکار به پرسش‌های فرم: گزینه = اولین گزینه (یا pick)، عدد = 3، متن = «آزمون»
 const answerAll=async(chat,pick={})=>{for(let i=0;i<20;i++){const st=await pg.evaluate(c=>{const s=Sess.get(c);if(!s)return null;const x=curField(s);return x?{t:x.f.type,l:x.f.label,n:s.q&&s.q.n,opts:optsOf(x.f),req:x.f.required!==false}:{t:'?'};},chat);
   if(!st)return;if(['select','radio'].includes(st.t)){const k=pick[st.l]!=null?st.opts.indexOf(pick[st.l]):0;await cb(chat,`s:${st.n}:${k}`);}else if(st.t==='number')await msg(chat,'3');else await msg(chat,'آزمون');}};
 await msg(111,'/menu');let K=await lastKb();
 ok(K.kb.some(b=>b[1]==='ki:0')&&K.kb.some(b=>b[1]==='kp:0')&&K.kb.some(b=>b[1]==='kc:0')&&K.kb.some(b=>b[1]==='kn'),'subscriber with a process role: menu has inbox, shared queue, my cases and start process');
 await msg(111,'/new');K=await lastKb();ok(K.kb.some(b=>b[1]==='kN:mlx_leave'),'start process lists the process the role can start');
 await cb(111,'kN:mlx_leave');K=await lastKb();
 const c1=await pg.evaluate(()=>{const c=casesAll().filter(x=>x.processId==='mlx_leave').pop();return {id:c.id,no:c.no,by:c.startedBy.id,sess:!!Sess.get(111)&&Sess.get(111).task};});
 await pg.waitForTimeout(1600);ok(!(await pg.evaluate(()=>__calls.some(c=>c.body&&c.body.chat_id===111&&/وظیفهٔ تازه/.test(c.body.text||'')))),'no duplicate «new task» message to the subscriber who is doing it');
 ok(c1.by==='sub:111'&&c1.sess&&/نوع مرخصی/.test(K.text),'case started from the bot; first task opened as questions');
 await answerAll(111,{'نوع مرخصی':'استحقاقی'});await pg.waitForTimeout(2200);
 R=await pg.evaluate(id=>{const c=casesAll().find(x=>x.id===id);const t=c.tasks.find(x=>x.nodeId==='req');return {st:t.status,by:t.doneBy&&t.doneBy.id,next:c.tasks.filter(x=>x.status==='open').map(x=>x.nodeId)};},c1.id);
 const nt=await pg.evaluate(()=>__calls.filter(c=>c.method==='sendMessage'&&c.p==='bale'&&/وظیفهٔ تازه/.test(c.body.text)).map(c=>((c.body.reply_markup||{}).inline_keyboard||[]).flat().map(b=>b.callback_data)));
 console.log(JSON.stringify({R,nt}));
 ok(R.st==='done'&&R.by==='sub:111'&&R.next.join()==='mgr','task completed from Telegram; the case moved on');
 ok(nt.length===1&&nt[0].some(d=>/^kt:/.test(d)),'Bale subscriber with the next role got a «new task» message with a button');
 // مریم: صندوق مشترک، برداشتن، تعلیق، پیش‌نویس، انجام
 const tM=await pg.evaluate(id=>casesAll().find(x=>x.id===id).tasks.find(x=>x.nodeId==='mgr').id,c1.id);
 await cb('b:222','ki:0');ok(/وظیفه‌ای در کارتابل شما نیست/.test((await lastKb()).text),'inbox empty before claiming');
 await cb('b:222','kp:0');K=await lastKb();ok(K.kb.some(b=>b[1]===`kt:${c1.id}:${tM}`)&&K.chat==='222','shared queue lists the task (Bale)');
 await cb('b:222',`kk:${c1.id}:${tM}`);K=await lastKb();
 ok(await pg.evaluate(([c,t])=>casesAll().find(x=>x.id===c).tasks.find(x=>x.id===t).assignee,[c1.id,tM])==='sub:b:222'&&K.kb.some(b=>/^ks:/.test(b[1]))&&K.kb.some(b=>/^kg:/.test(b[1])),'claimed into her inbox; card shows suspend and delegate');
 await cb('b:222',`ks:${c1.id}:${tM}`);await cb('b:222',`kd:${c1.id}:${tM}`);
 ok(/معلق/.test((await lastKb()).text)&&!(await pg.evaluate(()=>Sess.get('b:222'))),'suspended task cannot be done');
 await cb('b:222',`ks:${c1.id}:${tM}`);
 await cb('b:222',`kd:${c1.id}:${tM}`);K=await lastKb();ok(/اولویت رسیدگی/.test(K.text),'doing the task asks its form fields');
 await cb('b:222',`s:${await pg.evaluate(()=>Sess.get('b:222').q.n)}:1`); // فوری
 await msg('b:222','/save');
 const dr=await pg.evaluate(([c,t])=>casesAll().find(x=>x.id===c).tasks.find(x=>x.id===t).draft,[c1.id,tM]);
 ok(dr&&Object.values(dr.data).includes('فوری')&&!(await pg.evaluate(()=>Sess.get('b:222'))),'/save stores a draft');
 await cb('b:222',`kd:${c1.id}:${tM}`);K=await lastKb();
 ok(K.kb.some(b=>b[1]==='kq'&&/فوری/.test(b[0])),'draft value offered with the ✔ button');
 await cb('b:222','kq');await answerAll('b:222',{'نتیجه بررسی مدیر واحد':'تأیید'});
 R=await pg.evaluate(id=>{const c=casesAll().find(x=>x.id===id),t=c.tasks.find(x=>x.nodeId==='mgr');const f=getForm(t.formId),r=recordsOf(f.id).find(x=>x.id===t.recordId);return {st:t.status,by:t.doneBy.name,v:r&&Object.values(r.data),next:c.tasks.filter(x=>x.status==='open').map(x=>x.nodeId)};},c1.id);
 console.log(JSON.stringify(R));ok(R.st==='done'&&R.by==='مریم'&&R.v.includes('فوری')&&R.v.includes('تأیید')&&R.next.join()==='hr','task done from Bale with the draft value kept');
 // تفویض به مشترک دیگر
 await pg.evaluate(async()=>{await onMessage({message_id:5,chat:{id:444,type:'private'},from:{id:444,first_name:'سارا'},text:'/start'});
   DB.set('tgsubs',DB.get('tgsubs',[]).map(s=>s.id==='b:222'?{...s,roles:[...s.roles,'کارشناس کارگزینی (آزمایشی)']}:s.id===444?{...s,roles:['کارشناس کارگزینی (آزمایشی)']}:s));});
 const tH=await pg.evaluate(id=>casesAll().find(x=>x.id===id).tasks.find(x=>x.nodeId==='hr').id,c1.id);
 await cb('b:222',`kk:${c1.id}:${tH}`);await cb('b:222',`kg:${c1.id}:${tH}`);K=await lastKb();
 const dg=K.kb.find(b=>/سارا/.test(b[0]));ok(!!dg,'delegate lists colleagues with the task role');
 if(dg)await cb('b:222',dg[1]);
 ok(await pg.evaluate(([c,t])=>casesAll().find(x=>x.id===c).tasks.find(x=>x.id===t).assignee,[c1.id,tH])==='sub:444','task delegated to another subscriber');
 // پرونده‌های من و دیدن پرونده
 await msg(111,'/cases');K=await lastKb();ok(K.kb.some(b=>b[1]==='kv:'+c1.id),'my cases lists the case');
 await msg(111,'/case '+c1.no);K=await lastKb();ok(/پروندهٔ/.test(K.text)&&/آخرین رویدادها/.test(K.text)&&/در انتظار/.test(K.text),'case card with waiting tasks and history');
 // بدون نقش: دسترسی نیست
 await pg.evaluate(async()=>{await onMessage({message_id:4,chat:{id:333,type:'private'},from:{id:333,first_name:'رضا'},text:'/start'});});
 await msg(333,'/inbox');ok(/دسترسی ندارد/.test((await lastKb()).text),'subscriber without a cartable role is refused');
 // نمایش در برنامه: انجام‌دهندهٔ پیام‌رسان
 ok(await pg.evaluate(()=>userNameOf('sub:b:222'))==='مریم (پیام‌رسان)','app shows messenger subscribers by name');
 await pg.evaluate(()=>{location.hash='#/users/subs';});await pg.waitForTimeout(500);
 ok(/بله/.test(await pg.textContent('#app'))&&/کارتابل/.test(await pg.textContent('#app')),'subscribers tab shows platform and cartable access');
 await pg.evaluate(()=>stopPolling('bale'));
 console.log('errs',errs);ok(!errs.length,'no page errors');await b.close();app.close();})();
