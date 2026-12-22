// شناسایی مشترک پیام‌رسان با نخستین پیام، حتی اگر «/start» پیش از «شروع دریافت» به برنامه نرسیده باشد (1.49.0)
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.xml':'application/xml'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:950}});
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});});await pg.reload();await pg.waitForTimeout(500);
 await pg.evaluate(()=>{window.__calls=[];botCall=async(p,method,body)=>{__calls.push({p,method,body});if(method==='getMe')return {username:'testbot'};if(method==='getUpdates')return [];return {message_id:__calls.length};};
   DB.set('telegram',{enabled:true,token:'T'});DB.set('bale',{enabled:true,token:'B'});DB.set('tgsubs',[]);});
 const sub=id=>pg.evaluate(i=>DB.get('tgsubs',[]).find(s=>s.id===i)||null,id);
 const msg=(id,text,first)=>pg.evaluate(([i,t,f])=>onMessage({message_id:1,chat:{id:i,type:'private'},from:{id:typeof i==='string'?+i.slice(2):i,first_name:f,username:'x'+f.length},text:t}),[id,text,first]);
 // عضو قبل از «شروع دریافت»: /start به برنامه نرسیده، کاربر بعداً پیام عادی یا /menu می‌فرستد
 await msg(701,'سلام','پیش‌عضو');let S=await sub(701);
 ok(S&&S.active&&S.name==='پیش‌عضو'&&S.p==='telegram'&&(S.roles||[]).length===1,'a plain message from an unknown chat registers the sender as a subscriber (default role) '+JSON.stringify(S));
 await msg('b:702','/menu','بله‌ای');S=await sub('b:702');
 ok(S&&S.p==='bale'&&S.active,'Bale: /menu from an unknown chat registers the subscriber');
 await pg.evaluate(()=>onCallback({id:'c1',data:'km',from:{id:703,first_name:'دکمه‌زن'},message:{message_id:5,chat:{id:703,type:'private'}}}));
 ok(!!(await sub(703)),'pressing a button of an old message also registers the sender');
 await pg.evaluate(()=>onMessage({message_id:1,chat:{id:-100,type:'group'},from:{id:704,first_name:'گروه'},text:'سلام'}));
 ok(!(await sub(-100))&&!(await sub(704)),'group chats are not registered');
 // نقش داده‌شده و لغو عضویت حفظ می‌شود
 await pg.evaluate(()=>DB.set('tgsubs',DB.get('tgsubs',[]).map(s=>s.id===701?{...s,roles:['نقش ویژه']}:s)));
 await msg(701,'دوباره','پیش‌عضو');ok(JSON.stringify((await sub(701)).roles)==='["نقش ویژه"]','later messages keep the roles of an existing subscriber');
 await msg(701,'/stop','پیش‌عضو');await msg(701,'سلام','پیش‌عضو');
 ok((await sub(701)).active===false,'after /stop a plain message does not resubscribe');
 await msg(701,'/start','پیش‌عضو');ok((await sub(701)).active===true,'/start resubscribes');
 // صفحهٔ مشترکین: کاربر شناسایی‌شده دیده می‌شود
 ok(await pg.evaluate(()=>DB.get('tgsubs',[]).length)===3,'three subscribers recorded');
 ok(!errs.length,'no page errors '+errs.join(' | '));
 await b.close();app.close();
})();
