// 1.182.0: نقشهٔ حرارتی، مسیرهای واقعی، دوباره‌کاری، روند و مقایسه
const two=require('../support/twodev.js');
const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(c||x==null?'':' '+(typeof x==='string'?x:JSON.stringify(x)).slice(0,1500)));if(!c)process.exitCode=1;};
(async()=>{
 const W=await two({}),A=await W.dev('ali');const J=(f,a)=>A.evaluate(f,a);
 // درخواست ← بررسی ← (رد ⇒ دوباره درخواست | تأیید ⇒ پرداخت) ← پایان؛ شاخهٔ «ویژه» هیچ‌گاه طی نمی‌شود
 let r=await J(()=>{Store.forms=[...Store.forms,{id:'f1',title:'فرم',createdAt:1,fields:[{id:'n',type:'text',label:'نتیجه'}]}];const T=(id,label,x)=>({id,type:'task',label,formId:'f1',roles:[],x,y:120});
  const m={id:'pm',name:'خرید',trigger:'دستی',nodes:[{id:'s',type:'start',label:'',x:60,y:120},T('a','درخواست',200),T('b','بررسی',400),{id:'g',type:'xor',label:'نتیجه؟',x:580,y:120},T('p','پرداخت',760),{id:'v',type:'task',label:'ویژه',formId:'f1',roles:[],x:760,y:300},{id:'e',type:'end',label:'',x:960,y:120}],
   edges:[['1','s','a'],['2','a','b'],['3','b','g'],['4','g','a','نتیجه = رد'],['5','g','v','نتیجه = ویژه'],['6','g','p','پیش‌فرض'],['7','p','e'],['8','v','e']].map(([id,from,to,label])=>({id,from,to,label:label||''}))};
  const p={...m,xml:legacyToXml(m),status:'active',version:1};p.nodes=m.nodes.map(({x,y,...n})=>({...n,id:'N_'+n.id}));p.edges=m.edges.map(e=>({...e,id:'E_'+e.id,from:'N_'+e.from,to:'N_'+e.to}));upsert('processes',p);
  const u=currentUser(),run=vals=>{let c=startCase(DB.get('processes',[]).find(x=>x.id==='pm'),u);for(const v of vals){c=casesAll().find(x=>x.id===c.id);const t=c.tasks.find(x=>x.status==='open');completeTask(c,t,u,{n:v});}return casesAll().find(x=>x.id===c.id);};
  const a=run(['x','تأیید','ok']),b=run(['x','رد','y','تأیید','ok']);run(['x','تأیید','ok']);run(['x']);return {st:[a.status,b.status],fl:b.fl,fa:a.fl};});
 ok(r.st.join()==='completed,completed'&&r.fl.E_2===2&&r.fl.E_4===1&&r.fl.E_6===1&&r.fl.E_1===1&&!r.fa.E_4&&r.fa.E_7===1,'موتور گذر از هر اتصال را می‌شمارد',r);
 r=await J(()=>{const H=36e5,N=Date.now();DB.set('cases',casesAll().filter(c=>c.processId==='pm').map((c,i)=>{const s=N-(i===2?45:5)*24*H;c.startedAt=s;c.tasks.forEach((t,k)=>{t.createdAt=s+k*10*H;if(t.status==='done'){t.doneAt=t.createdAt+(t.label==='بررسی'?8:2)*H;t.op={u:'u1',at:t.createdAt+H};}});if(c.finishedAt)c.finishedAt=s+c.tasks.length*10*H;return c;}));
  const cs=casesAll().filter(c=>c.processId==='pm'),V=pmVariants(cs),M=pmNodes(cs),old=pmFlow(cs.map(c=>{const {fl,...x}=c;return x;})),m=pmMeasure(cs,'d0'),n=pmMeasure(cs,'d1'),b=M.get('N_b');
  return {v:V.map(x=>[x.L.length,x.S.map(s=>s.l).join('>'),x.med/H]),b:[waMed(b.T)/H,waMed(b.W)/H,waMed(b.D)/H,b.open,b.rc,b.rx,b.rt/H,b.cs],fl:[...pmFlow(cs).M].sort(),old:[old.ap,old.M.get('E_4'),old.M.get('E_5')],m:[m.start,m.fin,m.rep,m.med/H],n:[n.start,n.fin,n.rep],mon:pmMonths(cs).reduce((a,x)=>[a[0]+x.s,a[1]+x.f],[0,0]),ver:pmMeasure(cs,'v1').fin};});
 ok(JSON.stringify(r.v)===JSON.stringify([[2,'درخواست>بررسی>پرداخت',30],[1,'درخواست>بررسی>درخواست>بررسی>پرداخت',50]]),'مسیرها و میانهٔ زمان',r.v);ok(r.b.join()==='8,1,7,1,1,1,8,3','سنجه‌های یک مرحله و دوباره‌کاری',r.b);
 ok(r.old[0]===4&&r.old[1]===1+2&&r.old[2]===undefined||r.old[1]>=1&&r.old[2]===undefined,'تقریب پرونده‌های قدیمی',r.old);ok(r.m.join()==='3,2,0.5,40'&&r.n.join()==='1,1,0'&&r.mon.join()==='4,3'&&r.ver===3,'مقایسه و روند',r);
 // صفحه
 await J(()=>{location.hash='#/pstats';});await A.click('.ps-card a[href="#/pstats/map/pm"]');await A.waitForSelector('.pm-map .pm-n',{timeout:30000});
 r=await J(()=>{const R=id=>{const g=document.querySelector(`.pm-map [data-element-id="${id}"]`);return g;};const f=id=>R(id).querySelector('.djs-visual>rect').style.fill,w=id=>parseFloat(R(id).querySelector('.djs-visual>path').style.strokeWidth);return {b:f('N_b'),a:f('N_a'),v:f('N_v'),w:[w('E_2'),w('E_4'),w('E_5')],dash:R('E_5').querySelector('.djs-visual>path').style.strokeDasharray,badge:[...document.querySelectorAll('.pm-n')].map(x=>x.textContent),eb:[...document.querySelectorAll('.pm-e')].length,vs:document.querySelectorAll('.pm-v').length,rep:document.querySelectorAll('.pm-rep tbody tr').length};});
 ok(/80%/.test(r.b)&&/%/.test(r.a)&&!/color-mix/.test(r.v)&&r.v&&r.w[0]>r.w[1]&&r.w[1]>r.w[2]&&r.dash&&r.vs===2&&r.rep===2&&r.eb>=6,'رنگ، ضخامت و خط‌چین روی نمودار',r);
 if(process.env.SHOT)await A.screenshot({path:process.env.SHOT+'/pm1.png'});
 await A.click('.pm-seg [data-m=open]');ok(await J(()=>[...document.querySelectorAll('.pm-n')].filter(x=>x.textContent==='۱').length===1&&PM.m==='open'),'تعویض سنجه');
 await A.locator('.pm-map [data-element-id="N_b"] .djs-hit').first().click({force:true});await A.waitForSelector('.wa-list .wa-row',{timeout:5000}).catch(()=>{});ok(await A.locator('.wa-list .wa-row').count()===5,'کارهای مرحله با کلیک',await A.locator('.wa-list .wa-row').count());await J(()=>document.querySelector('dialog[open]').close());
 await A.locator('.pm-hot').first().click();await A.waitForSelector('.pm-map .pm-n',{timeout:20000});ok(await J(()=>document.querySelector('.pm-map [data-element-id="N_v"]').style.opacity==='0.3'&&!document.querySelector('.pm-map [data-element-id="N_p"]').style.opacity),'نشان دادن مسیر روی نقشه');
 await A.selectOption('.pm-b','v1');ok(/نسخهٔ ۱/.test(await A.textContent('.pm-cmp thead'))&&/کمتر از ۵/.test(await A.textContent('main')),'مقایسه با نسخه و هشدار نمونهٔ کم');
 if(process.env.SHOT){await A.setViewportSize({width:1100,height:900});await A.locator('.pm-cmp').scrollIntoViewIfNeeded();await A.waitForTimeout(500);await A.screenshot({path:process.env.SHOT+'/pm2.png'});}
 await A.selectOption('.pm-ver','1');await A.waitForSelector('.pm-map .pm-n',{timeout:20000});ok(await J(()=>PM.v==='1'),'نقشهٔ یک نسخه');
 ok(!W.errs.length,'بدون خطای صفحه',W.errs);await W.close();process.exit(process.exitCode||0);
})().catch(e=>{console.error('FAIL',e);process.exit(1);});
