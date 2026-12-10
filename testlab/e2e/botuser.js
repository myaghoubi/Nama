// فیلد «انتخاب کاربر» در ربات بله/تلگرام و Mini App (1.48.0)
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.xml':'application/xml'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:950}});
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});});await pg.reload();await pg.waitForTimeout(500);
 await pg.evaluate(()=>{
   window.__calls=[];botCall=async(p,method,body)=>{__calls.push({p,method,body});if(method==='getMe')return {username:'testbot',first_name:'ربات'};if(method==='getUpdates')return [];return {message_id:__calls.length};};
   DB.set('telegram',{enabled:true,token:'T',appUrl:'https://example.org/app/'});
   const U=['آرش','بهاره','پرویز','ترانه','ثمین','جواد','چکاوک','حسین','خاطره','داوود','رویا','زهره'].map((n,i)=>({id:'tu'+i,name:n+' آزمون',username:'u'+i,roles:[i%2?'کارشناس آزمون':'مدیر آزمون'],active:true}));
   DB.set('users',[...DB.get('users',[]),...U,{id:'tux',name:'غیرفعال آزمون',roles:['مدیر آزمون'],active:false}]);
   DB.set('forms',[...DB.get('forms',[]),{id:'bu',title:'ارجاع آزمون',telegram:true,fields:[
     {id:'who',label:'مسئول',type:'user',required:true},
     {id:'mgr',label:'مدیران',type:'user',multiple:true,userRoles:['مدیر آزمون']},
     {id:'opt',label:'ناظر',type:'user'},
     {id:'t',label:'شرح',type:'text',required:true}]}]);});
 const lastKb=()=>pg.evaluate(()=>{const c=__calls.filter(x=>x.method==='sendMessage').pop();return c?{text:c.body.text,kb:((c.body.reply_markup||{}).inline_keyboard||[]).flat().map(b=>[b.text,b.callback_data])}:null;});
 const editKb=()=>pg.evaluate(()=>{const c=__calls.filter(x=>x.method==='editMessageReplyMarkup').pop();return c?c.body.reply_markup.inline_keyboard.flat().map(b=>[b.text,b.callback_data]):[];});
 const cb=data=>pg.evaluate(d=>onCallback({id:'c'+Math.random(),data:d,from:{id:555,first_name:'ناهید'},message:{message_id:9,chat:{id:555,type:'private'}}}),data);
 const msg=text=>pg.evaluate(t=>onMessage({message_id:3,chat:{id:555,type:'private'},from:{id:555,first_name:'ناهید'},text:t}),text);
 const curN=()=>pg.evaluate(()=>Sess.get(555).q.n);
 await pg.evaluate(()=>startForm(555,{id:555,first_name:'ناهید'},'bu'));
 let K=await lastKb();console.log(JSON.stringify(K).slice(0,400));
 ok(/مسئول/.test(K.text)&&!/پشتیبانی نمی/.test(JSON.stringify(__calls=await pg.evaluate(()=>__calls.map(c=>c.body&&c.body.text||'')))),'user field is asked in the bot (no «not supported» message)');
 const ub=K.kb.filter(b=>/^u:/.test(b[1]));
 ok(ub.length===8&&K.kb.some(b=>/^up:/.test(b[1])&&/بعدی/.test(b[0])),'12 active users ⇒ first page of 8 buttons and a «next» button');
 ok(!K.kb.some(b=>b[1]==='skip'),'required user field has no «skip» button');
 await cb(K.kb.find(b=>/بعدی/.test(b[0]))[1]);let E=await editKb();
 ok(E.filter(b=>/^u:/.test(b[1])).length===4&&E.some(b=>/قبلی/.test(b[0])),'«next» shows the remaining 4 users');
 await msg('داوود');K=await lastKb();
 ok(K.kb.filter(b=>/^u:/.test(b[1])).length===1&&/داوود/.test(K.kb[0][0]),'sending part of a name searches the users');
 await msg('ناموجود');K=await lastKb();ok(/پیدا نشد/.test(K.text),'search with no match says so');
 await cb(`u:${await curN()}:9`);
 K=await lastKb();
 ok(await pg.evaluate(()=>Sess.get(555).stack[0].data.who)==='tu9','picking a user stores the user id');
 ok(/مدیران/.test(K.text)&&K.kb.filter(b=>/^u:/.test(b[1])).length===6&&K.kb.every(b=>!/^u:/.test(b[1])||/^⬜/.test(b[0]))&&K.kb.some(b=>/^uok:/.test(b[1])),'multi user field: only users with the allowed role (active), as ⬜ toggles with «confirm»');
 const n2=await curN();await cb(`u:${n2}:0`);await cb(`u:${n2}:2`);E=await editKb();
 ok(E.filter(b=>/^✅/.test(b[0])).length===2&&E.some(b=>/تأیید \(۲\)/.test(b[0])),'toggling marks the chosen users');
 await cb(`uok:${n2}`);K=await lastKb();
 ok(JSON.stringify(await pg.evaluate(()=>Sess.get(555).stack[0].data.mgr))==='["tu0","tu4"]','«confirm» stores the chosen user ids');
 ok(/ناظر/.test(K.text)&&K.kb.some(b=>b[1]==='skip'),'optional user field has «skip»');
 await cb('skip');await msg('متن آزمون');
 const rec=await pg.evaluate(()=>recordsOf('bu').slice(-1)[0]);
 ok(rec&&rec.data.who==='tu9'&&rec.data.mgr.length===2&&rec.data.opt===''&&rec.data.t==='متن آزمون','record saved with the chosen users');
 ok(await pg.evaluate(r=>plain(getForm('bu').fields[0],r.data.who),rec)==='داوود آزمون','record shows the user name');
 // Mini App: فهرست کاربران در تعریف فرم و بررسی دوباره هنگام ثبت
 const M=await pg.evaluate(()=>{const d=miniDef(getForm('bu'));const f=d.forms[0].fields;return {who:f[0],mgr:f[1]};});
 ok(!M.who.deferred&&M.who.users.length===12&&M.mgr.users.length===6&&M.who.users[0].id==='tu0'&&/آرش/.test(M.who.users[0].name),'Mini App definition carries the allowed users of each user field');
 const V=await pg.evaluate(()=>{const f=getForm('bu');return [validateData(f,{who:'tu3',mgr:['tu0'],t:'x'}),validateData(f,{who:'tux',t:'x'}),validateData(f,{who:'tu3',mgr:['tu1'],t:'x'}),validateData(f,{t:'x'})].map(r=>r.error||JSON.stringify(r.value));});
 console.log(JSON.stringify(V));
 ok(/"who":"tu3"/.test(V[0])&&/"mgr":\["tu0"\]/.test(V[0]),'Mini App: valid user ids are accepted');
 ok(/معتبر نیست/.test(V[1])&&/معتبر نیست/.test(V[2])&&/الزامی/.test(V[3]),'Mini App: inactive user, user without the role and missing required user are rejected');
 // نمایش در Mini App: select از فهرست همراه تعریف
 const sel=await pg.evaluate(()=>{const d=miniDef(getForm('bu'));const ui=buildFormUI(d.forms[0],{},0);document.body.append(ui.el);const s=ui.el.querySelector('select');return s?s.options.length:0;});
 ok(sel===13,'Mini App form renders the user list as a dropdown (12 users + placeholder)');
 ok(!errs.length,'no page errors '+errs.join(' | '));
 await b.close();app.close();
})();
