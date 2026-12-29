// 1.183.0: پیش‌بینی پایان، شبیه‌سازی، پیشنهاد بهبود، گزارش دوره‌ای
const two=require('../support/twodev.js');
const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(c||x==null?'':' '+(typeof x==='string'?x:JSON.stringify(x)).slice(0,1500)));if(!c)process.exitCode=1;};
(async()=>{
 const W=await two({}),A=await W.dev('ali');const J=(f,a)=>A.evaluate(f,a);
 let r=await J(()=>{const H=36e5,N=Date.now();DB.set('roles',[...DB.get('roles',[]),{id:'rk',name:'کارشناس',perms:['records']}]);DB.set('users',DB.get('users',[]).map(u=>u.id==='u2'?{...u,roles:[...(u.roles||[]),'کارشناس']}:u));
  Store.forms=[...Store.forms,{id:'f1',title:'فرم',createdAt:1,fields:[{id:'n',type:'text',label:'نتیجه'}]}];
  const n=[{id:'s',type:'start',label:''},{id:'a',type:'task',label:'درخواست',formId:'f1',roles:[]},{id:'b',type:'task',label:'بررسی',formId:'f1',roles:['کارشناس'],sla:10},{id:'e',type:'end',label:''}],e=[['1','s','a'],['2','a','b'],['3','b','e']].map(([id,from,to])=>({id,from,to,label:''}));
  upsert('processes',{id:'pp',name:'خرید',trigger:'دستی',status:'active',version:1,nodes:n,edges:e,xml:legacyToXml({id:'pp',name:'خرید',nodes:n.map((x,i)=>({...x,x:100+i*200,y:100})),edges:e})});
  // 40 پروندهٔ پایان‌یافته: درخواست ۱ ساعت؛ بررسی از ۱۱ تا ۵۰ ساعت (انجام ۲ ساعت، بقیه انتظار)
  const mk=(i,st,fin,d)=>({id:'c'+i,processId:'pp',processName:'خرید',version:1,no:i,status:fin?'completed':'open',startedBy:{id:'u1',name:'علی رضایی'},startedAt:st,finishedAt:fin?st+(1+d)*H:undefined,vars:{},history:[],arrived:{},visited:{s:true,a:true,b:true},fl:{1:1,2:1},timers:[],pend:[],
    tasks:[{id:'a'+i,nodeId:'a',label:'درخواست',formId:'f1',roles:[],status:'done',createdAt:st,op:{u:'u1',at:st},doneAt:st+H,doneBy:{id:'u1',name:'علی رضایی'}},{id:'b'+i,nodeId:'b',label:'بررسی',formId:'f1',roles:['کارشناس'],due:st+H+10*H,status:fin?'done':'open',createdAt:st+H,...(fin?{op:{u:'u2',at:st+H+(d-2)*H},doneAt:st+(1+d)*H,doneBy:{id:'u2',name:'سارا'}}:{})}]});
  const L=[];for(let i=0;i<40;i++)L.push(mk(i,N-(80-i*2+4)*24*H,true,11+i));
  L.push(mk(100,N-2*H,false),mk(101,N-31*H,false),mk(102,N-60*H,false));DB.set('cases',L);
  const g=id=>{const x=prdCase(casesAll().find(c=>c.id===id));return [x.med&&Math.round(x.med/H*10)/10,x.p80&&Math.round(x.p80/H*10)/10,x.lv,x.why||'',x.n,x.end?Math.round((x.end-Date.now())/H):null];};
  const M=prdModel('pp'),t=prdTest(M);return {a:g('c100'),b:g('c101'),c:g('c102'),goal:Math.round(M.goal/H*10)/10,t:[t.n,t.err/H,t.cov]};});
 // c100: سن مرحله ۱ ساعت ⇒ میانهٔ ۱۱..۵۰ = ۳۰٫۵ − ۱؛ c101: سن ۳۰ ⇒ ۳۱..۵۰ میانه ۴۰٫۵ − ۳۰؛ c102: از همه طولانی‌تر
 ok(Math.abs(r.a[0]-29.5)<.1&&Math.abs(r.b[0]-10.5)<.1&&r.b[4]===20&&r.c[3]==='long'&&r.c[2]==='over'&&Math.abs(r.goal-43.2)<.2,'باقی‌ماندهٔ شرطی، خطر و هدف',r);ok(r.t[0]===80&&r.t[1]>0&&r.t[1]<15&&r.t[2]>.7,'آزمون روی گذشته',r.t);
 r=await J(()=>{const H=36e5,o=wcalGet();ntfPut(WCAL,'main',{on:true,days:{6:['08:00','16:00'],0:['08:00','16:00'],1:['08:00','16:00'],2:['08:00','16:00'],3:['08:00','16:00']},hol:[]});const t=Date.now(),e=workAdd(t,20*H),x=workBetween(t,e)/H,f=workAdd(t,1e13);ntfPut(WCAL,'main',o);wcalLoad();return [x,f,workAdd(5,7)];});ok(Math.abs(r[0]-20)<.05&&r[1]===null&&r[2]===12,'تبدیل زمان کاری به تاریخ',r);
 // شبیه‌سازی
 r=await J(()=>{const H=36e5,X=simTraces('pp'),B=simBase(X),S=k=>simWhat(X,k),x=[B.med,S({}).med,S({cap:{'کارشناس':3}}).med,S({rate:30}).med,S({off:{'بررسی':1}}).med].map(v=>Math.round(v/H*10)/10);return {x,cap:X.RL.get('کارشناس').cap,svc:X.ST.get('بررسی').svc/H,ia:X.ia/H,u:B.use.get('کارشناس'),n:X.T.length};});
 ok(r.cap===1&&r.svc===2&&r.x[0]===r.x[1]&&Math.abs(r.x[0]-31)<6&&r.x[2]<=r.x[0]&&r.x[3]>r.x[0]*1.2&&r.x[4]===1&&r.u>0&&r.u<.2,'شبیه‌سازی: پایه نزدیک واقعیت، حجم بیشتر کندتر، حذف مرحله',r);
 r=await J(()=>{const T=(v)=>simTraces('pp');const X=T();return X.T.every(t=>t.S[1].pre.join()==='0'&&t.S[1].lag===0&&t.tail===0);});ok(r,'وابستگی گام‌ها از زمان واقعی');
 // پیشنهادها
 r=await J(()=>ptFind(DB.get('processes',[]).find(p=>p.id==='pp'),casesAll()).map(x=>x.k+x.sev));ok(r.includes('neck3')&&r.includes('late3'),'یافته‌ها: گلوگاه و مهلت',r);
 r=await J(()=>{const a=ptPeriod('week',new Date(2026,11,29).getTime()),m=ptPeriod('month',new Date(2026,11,29).getTime());return [new Date(a.a).getDay(),(a.b-a.a)/864e5,ptDay(m.a),ptDay(m.b),ptDay(m.pa),ptId(m),ptTool('خرید'),ptTool('نیست')];});ok(r[0]===6&&r[1]===7&&r[2]==='1405/09/01'&&r[3]==='1405/10/01'&&r[4]==='1405/08/01'&&r[5]==='rep:m14050901'&&/گلوگاه/.test(r[6])&&!/سارا|علی/.test(r[6])&&!/گلوگاه/.test(r[7]),'دوره‌ها و متن بی نام افراد',r);
 // صفحه‌ها
 const shot=async n=>{if(process.env.SHOT){await A.waitForTimeout(400);await A.screenshot({path:process.env.SHOT+'/'+n+'.png'});}};
 await J(()=>{location.hash='#/pstats/risk';});await A.waitForSelector('.prd-row');ok(await A.locator('.prd-row').count()===3&&/از هدف گذشته/.test(await A.locator('.prd-row').first().textContent()),'فهرست پیش‌بینی به ترتیب خطر');await shot('pp1');
 await A.fill('.prd-g input','۱۰۰');await A.locator('.prd-g input').blur();await A.waitForTimeout(300);ok(await J(()=>calRec('goals').pp===100&&prdModel('pp').goal===100*36e5&&prdCase(casesAll().find(c=>c.id==='c102')).lv!=='over'),'هدف دستی');
 await J(()=>{location.hash='#/case/c101';});await A.waitForSelector('.prd-line');ok(/پایان احتمالی/.test(await A.textContent('.prd-line')),'پیش‌بینی در صفحهٔ پرونده');
 await J(()=>{location.hash='#/pstats/map/pp';});await A.click('.sim-link');await A.waitForSelector('.sim-res');await A.fill('.sim-rate','۳۰۰۰');await A.locator('.sim-rate').blur();await A.click('.sim-go');ok(/طولانی‌تر/.test(await A.textContent('.sim-sum')),'اجرای شبیه‌سازی',await A.textContent('.sim-sum'));
 await A.check('[data-off="بررسی"]');await A.click('.sim-go');ok(/کوتاه‌تر/.test(await A.textContent('.sim-sum')),'حذف مرحله در صفحه');await shot('pp2');
 await J(()=>{location.hash='#/pstats/tips';});await A.waitForSelector('.pt-tip');await shot('pp3');await A.check('.pt-on');await A.waitForSelector('.pt-reps .wa-row',{timeout:5000}).catch(()=>{});
 r=await J(()=>{const a=ptReps().length;ptTick();return [a,ptReps().length,ntfList().filter(i=>i.k==='prep').length,ptCfg().on];});ok(r.join()==='1,1,1,true','گزارش خودکار یک بار و اعلان',r);
 await A.route('https://oa.example/**',async q=>{const x=q.request();if(x.method()==='POST')globalThis.__q=x.postData();await q.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'},body:JSON.stringify({choices:[{message:{role:'assistant',content:'**نتیجه:** نفر اضافه کنید'},finish_reason:'stop'}],usage:{prompt_tokens:1,completion_tokens:1}})});});
 await J(()=>{const a=aiCfg();a.providers=[{id:'m',kind:'compat',base:'https://oa.example/v1',key:'k',model:'mm'}];a.active='m';aiSave(a);});
 await A.locator('.pt-reps .wa-row').first().click();await A.waitForSelector('.pt-rep');await shot('pp4');
 await A.click('.pt-ask');await A.waitForFunction(()=>/نفر/.test(document.querySelector('.pt-ai').textContent),null,{timeout:8000}).catch(()=>{});ok(/نفر اضافه کنید/.test(await A.textContent('.pt-ai'))&&await J(()=>/نفر/.test(ptReps()[0].data.ai)),'نظر دستیار در گزارش می‌ماند');ok(/خرید/.test(globalThis.__q||'')&&!/سارا|علی رضایی/.test(globalThis.__q),'نام افراد برای مدل فرستاده نمی‌شود');
 r=await J(()=>{let v='';window.print=()=>{const x=document.getElementById('print-root');v=x?x.textContent:'';};ptPrint();dispatchEvent(new Event('afterprint'));return [v,!!document.getElementById('print-root')];});ok(/خرید/.test(r[0])&&!r[1],'چاپ گزارش');
 await J(()=>{location.hash='#/notices';});await A.waitForSelector('.ntf-prep svg',{timeout:5000}).catch(()=>{});ok(await A.locator('.ntf-prep svg').count()===1,'خبر گزارش در مرکز اعلان‌ها');
 await A.setViewportSize({width:390,height:700});await J(()=>{location.hash='#/pstats/cal';});await A.waitForSelector('.wa-tabs [data-tab=cal].on');await A.waitForTimeout(400);r=await J(()=>{const b=document.querySelector('.wa-tabs'),o=b.querySelector('.on').getBoundingClientRect(),y=b.getBoundingClientRect();return [b.querySelectorAll('.fl-tab svg').length,b.querySelectorAll('.fl-tab').length,o.left>=y.left-1&&o.right<=y.right+1];});ok(r.join()==='5,5,true','زبانه‌ها با آیکون؛ زبانهٔ فعال در گوشی دیده می‌شود',r);
 // کاربر عادی به گزارش و شبیه‌سازی دسترسی ندارد
 const S=await W.dev('sara');await S.evaluate(()=>{location.hash='#/pstats/sim/pp';});await S.waitForTimeout(800);ok(await S.evaluate(()=>!document.querySelector('.sim-go')&&!wcalMay()&&!ptNtf().length),'دسترسی کاربر عادی');
 ok(!W.errs.length,'بدون خطای صفحه',W.errs);await W.close();process.exit(process.exitCode||0);
})().catch(e=>{console.error('FAIL',e);process.exit(1);});
