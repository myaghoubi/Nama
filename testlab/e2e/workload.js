// 1.181.0: بار کاری، زمان انتظار و تقویم کاری
const two=require('../support/twodev.js');
const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(c||x==null?'':' '+(typeof x==='string'?x:JSON.stringify(x)).slice(0,1200)));if(!c)process.exitCode=1;};
(async()=>{
 const W=await two({}),A=await W.dev('ali');const J=(f,a)=>A.evaluate(f,a);
 // تقویم: شنبه تا چهارشنبه ۸ تا ۱۶، ۱۳ فروردین تعطیل
 let r=await J(()=>{const t=(y,m,d,hh=0,mm=0)=>{const g=J.toG(y,m,d);return new Date(g.gy,g.gm-1,g.gd,hh,mm).getTime();},o={off:workBetween(t(1404,10,1,20),t(1404,10,2,20))/36e5};
  ntfPut('__cal','main',{on:true,days:{6:['08:00','16:00'],0:['08:00','16:00'],1:['08:00','16:00'],2:['08:00','16:00'],3:['08:00','16:00']},hol:['01/13 طبیعت','1404/10/06']});
  // ۱۴۰۴/۱۰/۰۳ چهارشنبه است
  o.dow=new Date(t(1404,10,3)).getDay();o.same=workBetween(t(1404,10,3,9),t(1404,10,3,11,30))/36e5;o.wk=workBetween(t(1404,10,3,15),t(1404,10,6,9))/36e5;o.hol=workBetween(t(1404,10,6,8),t(1404,10,7,9))/36e5;o.night=workBetween(t(1404,10,3,17),t(1404,10,4,23))/36e5;
  o.sizdah=workBetween(t(1404,1,13),t(1404,1,14))/36e5;o.back=workBetween(5,1);o.txt=workText(90*6e4)+'|'+workText(30*36e5);o.late=[waLate({due:t(1404,10,3,17)},t(1404,10,4,23)),waLate({due:t(1404,10,3,15)},t(1404,10,3,15,30))];return o;});
 ok(r.off===24&&r.dow===3&&r.same===2.5&&r.wk===1&&r.hol===1&&r.night===0&&r.sizdah===0&&r.back===0,'زمان کاری: ساعت، آخر هفته، تعطیلی و شب',r);ok(/۱٫۵ ساعت/.test(r.txt)&&/۳۰ ساعت/.test(r.txt),'متن زمان',r.txt);ok(!r.late[0]&&r.late[1],'دیرکرد شب و تعطیلی شمرده نمی‌شود');
 // ثبت زمان در اجرای واقعی
 r=await J(async()=>{DB.set('roles',[...DB.get('roles',[]),{id:'rk',name:'کارشناس',perms:['records']}]);DB.set('users',DB.get('users',[]).map(u=>({...u,roles:[...(u.roles||[]),'کارشناس']})));
  Store.forms=[...Store.forms,{id:'wf',title:'فرم کار',createdAt:1,fields:[{id:'n',type:'text',label:'نام'}]}];const m={id:'wp',name:'خرید',status:'active',version:1,trigger:'دستی',nodes:[{id:'s',type:'start',label:''},{id:'a',type:'task',label:'بررسی',formId:'wf',roles:['کارشناس'],sla:24},{id:'e',type:'end',label:''}],edges:[{id:'1',from:'s',to:'a',label:''},{id:'2',from:'a',to:'e',label:''}]};m.xml=legacyToXml(m);upsert('processes',m);
  const c=startCase(DB.get('processes',[]).find(p=>p.id==='wp'),currentUser());return {id:c.id,t:c.tasks[0]};});
 ok(r.t.status==='open'&&!r.t.assignee&&!r.t.tk,'کار مشترک هنوز مسئول ندارد',r);const cid=r.id,tid=r.t.id;
 r=await J(async([c,t])=>{const g=()=>casesAll().find(x=>x.id===c),k=g();k.tasks[0].assignee='u2';saveCase(k);const a=g().tasks[0].tk;await new Promise(r=>setTimeout(r,30));const k2=g();caseLog(k2,'x');saveCase(k2);const same=g().tasks[0].tk.at===a.at;const k3=g();k3.tasks[0].assignee='u1';saveCase(k3);const b=g().tasks[0].tk;location.hash='#/task/'+c+'/'+t;return {a,same,b};},[cid,tid]);
 ok(r.a.u==='u2'&&r.same&&r.b.u==='u1'&&r.b.at>r.a.at,'لحظهٔ رسیدن به هر مسئول',r);await A.waitForFunction(c=>{const t=casesAll().find(x=>x.id===c).tasks[0];return t.op&&t.op.u==='u1';},cid,{timeout:8000}).catch(()=>{});
 r=await J(async([c,t])=>{const g=()=>casesAll().find(x=>x.id===c),a=g().tasks[0].op;viewTask(c,t);const b=g().tasks[0].op;const k=g();completeTask(k,k.tasks[0],currentUser(),{n:'1'});const d=g();return {a,one:a&&b.at===a.at,st:d.status,t:d.tasks[0]};},[cid,tid]);
 ok(r.a&&r.a.u==='u1'&&r.one&&r.st==='completed'&&r.t.op&&r.t.tk,'نخستین باز کردن یک بار ثبت و پس از انجام نگه داشته می‌شود',r);
 // آمار
 r=await J(()=>{DB.set('cases',casesAll().filter(c=>c.processId==='wp').slice(0,0));ntfPut('__cal','main',null);const N=Date.now(),H=36e5,c=(i,t,o)=>({id:'k'+i,no:i,processId:'wp',processName:'خرید',status:'open',startedAt:N-50*H,startedBy:{id:'u1',name:'علی'},vars:{},history:[],arrived:{},visited:{},timers:[],pend:[],nodes:[],tasks:[{id:'t'+i,nodeId:'a',label:'بررسی',formId:'wf',roles:['کارشناس'],status:'open',assignee:'',createdAt:N-20*H,...t}],...o}),L=[];
  for(let i=1;i<=7;i++)L.push(c(i,{assignee:'u2',due:i<3?N-H:N+H}));L.push(c(8,{assignee:'u1'}));L.push(c(9,{}));L.push(c(12,{assignee:'u1',suspAt:N,due:N-H}));
  L.push(c(10,{status:'done',assignee:'u1',doneBy:{id:'u1',name:'علی'},createdAt:N-20*H,tk:{u:'u1',at:N-18*H},op:{u:'u1',at:N-14*H},doneAt:N-10*H,due:N-5*H},{status:'completed',finishedAt:N-10*H,startedAt:N-30*H}));
  L.push(c(11,{status:'done',assignee:'u1',doneBy:{id:'u1',name:'علی'},createdAt:N-2000*H,doneAt:N-1990*H,due:N-1995*H},{status:'completed',finishedAt:N-1990*H}));DB.set('cases',L);
  const R=waRows(waCases()),by=k=>waGroup(R,'user',N-720*H).find(x=>x.k===k),p=pstatsCompute(DB.get('processes',[]).find(p=>p.id==='wp'),0),h=x=>x==null?null:+(x/H).toFixed(1);const a=by('u1'),s=by('u2');
  return {a:[a.open,a.late,a.susp,a.done,h(a.resp),h(a.wait),h(a.work),a.ontime],s:[s.open,s.late,s.done],q:by('').open,un:waUneven(R).map(x=>[x.u.id,x.a,x.m]),all:waSum('',R,0).ontime,fin:p.fin,avg:p.avg>0,w:h(waMed(p.steps.find(x=>x.label==='بررسی').w))};});
 ok(r.a.join()==='2,0,1,1,8,6,4,100'&&r.s.join()==='7,2,0'&&r.q===1&&r.all===50,'آمار هر کاربر در بازه',r);ok(r.un.length===1&&r.un[0][0]==='u2','بار نامتوازن شناخته می‌شود',r.un);ok(r.fin===2&&r.avg&&r.w===6,'میانگین زمان پرونده‌های پایان‌یافته دیگر خالی نیست',r);
 await J(()=>{location.hash='#/pstats/load';});await A.waitForSelector('.wa-tbl tbody tr');ok(await A.locator('.wa-bad').count()===1&&await A.locator('.wa-tbl tbody tr').first().getAttribute('data-k')==='u2','صفحهٔ بار کاری');if(process.env.SHOT){await A.waitForTimeout(900);await A.screenshot({path:process.env.SHOT+'/wa.png',fullPage:true});}
 await A.click('.wa-tbl tbody tr .wa-nm');ok(await A.locator('.wa-list .wa-row').count()===7,'فهرست کارهای هر ردیف');await J(()=>document.querySelector('dialog[open]').close());
 for(const [v,t] of [['role','کارشناس'],['unit','بدون واحد'],['step','بررسی']]){await A.locator('.wa-bar select').first().selectOption(v);ok((await A.textContent('.wa-tbl tbody')).includes(t),'تفکیک '+v);}
 await J(()=>{location.hash='#/pstats/cal';});await A.waitForSelector('.wc-save');await A.check('.wc-on');await A.fill('.wc-h','۰۱/۱۳ طبیعت\n1405/4/4\nغلط');await A.click('.wc-save');ok(await J(()=>!wcalGet()),'تاریخ نادرست ذخیره نمی‌شود');await A.fill('.wc-h','۰۱/۱۳ طبیعت\n1405/4/4');await A.click('.wc-save');ok(await J(()=>JSON.stringify(wcalGet().hol)==='["01/13 طبیعت","1405/04/04"]'&&!!wcalLoad()),'ذخیرهٔ تقویم',await J(()=>wcalGet()));if(process.env.SHOT)await A.screenshot({path:process.env.SHOT+'/wcal.png',fullPage:true});
 await J(()=>{location.hash='#/pstats';});await A.waitForSelector('.ps-card');ok(/ساعت کاری/.test(await A.textContent('.wa-cal')),'یادداشت ساعت کاری');
 // کاربر عادی: فقط آمار خودش
 await J(async()=>{for(let i=0;i<3;i++)await sbSync({why:'push'}).catch(()=>{});}); const S=await W.dev('sara');await S.evaluate(async()=>{await sbSync({why:'push'}).catch(()=>{});location.hash='#/mywork';});await S.waitForSelector('.ps-kpis');ok(await S.evaluate(()=>!!wcalGet()),'تقویم به دستگاه دیگر رسید');await S.evaluate(()=>{location.hash='#/pstats/load';});await S.waitForTimeout(700);const st=await S.evaluate(()=>({one:WA_ONE(),t:document.querySelector('main').textContent}));ok(!st.one&&!/علی رضایی/.test((st.t||'')),'آمار افراد برای کاربر عادی پنهان است',st);
 ok(!W.errs.length,'بدون خطای صفحه',W.errs);await W.close();process.exit(process.exitCode||0);
})().catch(e=>{console.error('FAIL',e);process.exit(1);});
