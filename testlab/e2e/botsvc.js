// 1.164.0: ربات سرور — اجرای وظیفهٔ سرویس و کانکتور، نوبت‌دهی با برنامه، شبکهٔ داخلی، تأیید و رد با یک دکمه
const fs=require('fs'),os=require('os'),path=require('path'),dns=require('dns').promises;const SRC=path.resolve(__dirname,'../..'),TMP=fs.mkdtempSync(path.join(os.tmpdir(),'bs-'));
const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(c?'':' '+JSON.stringify(x===undefined?'':x).slice(0,900)));if(!c)process.exitCode=1;},J=x=>JSON.parse(JSON.stringify(x));
const B=require(path.join(SRC,'bot/nama-bot.js'));let clock=Date.now()-1e6;const stamp=()=>new Date(++clock).toISOString();
dns.lookup=async h=>{if(h==='inner.example')return [{address:'10.0.0.5'}];if(h==='none.example')throw Object.assign(new Error('x'),{code:'ENOTFOUND'});return [{address:'93.184.216.34'}];};
class Mem{constructor(){this.R=new Map();this.recs=new Map();this.mode='default';this.hook=null;}
 async loadColls(cs){return [...this.R.values()].filter(v=>cs.includes(v.coll)).map(v=>J({coll:v.coll,id:v.id,data:v.data,updated_at:v.at}));}
 async loadSince(c,s){return [...this.R.values()].filter(v=>v.coll===c&&v.at>=s).map(v=>J({id:v.id,data:v.data,updated_at:v.at}));}
 async getRowV(c,id){const v=this.R.get(c+'/'+id);return v?J({data:v.data,ver:v.at}):null;}
 async putRowIf(c,id,data,cur){if(this.hook){const h=this.hook;this.hook=null;h(id);}const v=this.R.get(c+'/'+id);if(!v||v.at!==cur.ver)return false;v.data=J(data);v.at=cur.next=stamp();return true;}
 async putRow(c,id,data){this.R.set(c+'/'+id,{coll:c,id,data:J(data),at:stamp()});}
 async saveRecord(f,r){this.recs.set(f.id+'/'+r.id,J(r));this.n=(this.n||0)+1;}async dropRecord(f,id){this.recs.delete(f.id+'/'+id);}
 async listFull(f){return [...this.recs].filter(([k])=>k.startsWith(f+'/')).map(([,r])=>J(r));}
 case(){return [...this.R.values()].find(v=>v.coll==='cases').data;}}
const forms=[{id:'fa',title:'درخواست',fields:[{id:'n',label:'مبلغ',type:'number'}]},{id:'ap',title:'تأیید',fields:[{id:'r',label:'نتیجه',type:'radio',options:['تأیید','رد'],required:true},{id:'c',label:'توضیح',type:'text'}]},{id:'st',title:'انبار',fields:[{id:'k',label:'کالا',type:'text'},{id:'q',label:'تعداد',type:'number'}]}];
const users=[{id:'u1',name:'علی',roles:['ک'],active:true},{id:'u2',name:'رضا',roles:['م'],active:true}],roles=[{id:'1',name:'ک',perms:['records']},{id:'2',name:'م',perms:['records']}];
const task=(id,o)=>({id,type:'task',label:'کار '+id,formId:'ap',roles:['م'],...o}),M=(nodes,edges)=>({id:'p',name:'خرید',status:'active',version:1,xml:'<x/>',nodes:[{id:'s',type:'start'},{id:'a',type:'task',label:'ثبت',formId:'fa',roles:['ک']},...nodes,{id:'e',type:'end'}],edges:edges.map(([from,to,label],i)=>({id:'e'+i,from,to,...(label?{label}:{})}))});
const HTTP={id:'v',type:'svc',label:'استعلام',url:'https://api.example/q?n={مبلغ}',out:'وضعیت = data.st'};
const mk=async(p,f,cfg={},tc={})=>{const T=new B.Tenant({sb:{},dataDir:path.join(TMP,'t'+Math.random()),cacheSec:1e6,timers:{enabled:true,graceSec:90},services:{enabled:true,graceSec:120,privateHosts:[],creds:[],...cfg}},{name:'x',...tc});T.src=new Mem();
 for(const [c,l] of [['forms',forms],['users',users],['processes',[p]]])for(const x of l)await T.src.putRow(c,x.id,x);for(const x of roles)await T.src.putRow('roles',x.name,x);await T.refresh(true);T.sent=[];T.req=[];T.chans=[{running:true,plat:'bale',pushTo:async(i,t,k)=>{T.sent.push([i.join(),t,k]);}}];T._fetch=async(u,o,px)=>{T.req.push([u,o,px]);const r=await f(u,o,T);return r instanceof Response?r:new Response(JSON.stringify(r));};
 const ch=new B.Chan(T,'bale',{token:'x'});ch.out=[];ch.call=async(m,b)=>{ch.out.push(b);return {};};T.go=async()=>{const r=await T.startCase(p,users[0],'bale');await ch.completeTask('b:1',users[0],r.c.id,r.c.tasks[0].id,{n:7},T.getForm('fa'),null,null);await new Promise(r=>setTimeout(r,20));await T.svcIdle();return r.c.id;};T.ch=ch;return T;};
const seq=(...n)=>n.slice(1).map((x,i)=>[n[i],x]);
(async()=>{
 let T=await mk(M([HTTP,task('b')],seq('s','a','v','b','e')),()=>({data:{st:'خوب'}}));await T.go();let c=T.src.case();
 ok(T.req.length===1&&T.req[0][0]==='https://api.example/q?n=7'&&c.vars['وضعیت']==='خوب'&&!c.svcs.length&&c.tasks.some(t=>t.label==='کار b'&&t.status==='open'),'service runs on the server at once; the case goes on',c);
 ok(T.sent.some(([i,t])=>i==='u2'&&/کار b/.test(t))&&/در حال فراخوانی/.test(T.ch.out.map(x=>x.text).join()),'next person is told',T.sent);
 // یک دکمه
 const kb=T.sent.find(([i])=>i==='u2')[2];ok(kb[0].map(b=>b.text).join()==='تأیید,رد'&&/مبلغ: ۷/.test(T.sent.find(([i])=>i==='u2')[1])&&kb[0].every(b=>Buffer.byteLength(b.callback_data)<=64),'approve and reject buttons with a short summary',kb);
 T.ch.S.links['b:9']={uid:'u2',u:1};await T.ch.deskCb('b:9',kb[0][1].callback_data);c=T.src.case();ok(c.status==='completed'&&c.vars['نتیجه']==='رد'&&T.src.recs.size===2,'one tap completes the task and stores the form',c.vars);
 T.ch.out.length=0;await T.ch.deskCb('b:9',kb[0][0].callback_data);ok(/دیگر باز نیست/.test(T.ch.out[0].text),'an old button does nothing');
 ok(!B.quickField(T,{fields:[{id:'a',type:'radio',options:['1','2'],required:true},{id:'b',type:'text',required:true}]})&&!B.quickField(T,{fields:[{id:'a',type:'radio',options:['1','2'],rules:{show:'x'}}]})&&!!B.quickField(T,{fields:[{id:'a',type:'boolean'},{id:'b',type:'text'}]}),'only for forms with a single needed choice');
 // خطا، تلاش دوباره، مسیر خطا
 let bad=2;T=await mk(M([{...HTTP,retry:2,retryGap:1}],seq('s','a','v','e')),()=>bad-->0?new Response('boom',{status:500}):{data:{st:'ok'}});await T.go();c=T.src.case();ok(T.req.length===1&&c.svcs[0].err&&c.svcs[0].next>Date.now(),'failure is recorded with the next try',c.svcs);
 const now=Date.now();Date.now=(D=>()=>D()+61000)(Date.now.bind(Date));await T.tick();await T.svcIdle();Date.now=(D=>()=>D()+61000)(Date.now);await T.tick();await T.svcIdle();c=T.src.case();ok(T.req.length===3&&c.status==='completed','tried again until it answers',[T.req.length,c.status,c.svcs]);
 T=await mk(M([HTTP,task('b'),task('z')],[...seq('s','a','v','b','e'),['v','z','خطا'],['z','e']]),()=>new Response('x',{status:404}));await T.go();c=T.src.case();ok(c.tasks.some(t=>t.label==='کار z'&&t.status==='open')&&/404/.test(c.vars['خطای سرویس']),'error path',c.vars);
 // نوبت: فراخوانی برنامه تا مهلت دست نمی‌خورد
 T=await mk(M([HTTP],seq('s','a','v','e')),()=>({data:{st:1}}),{enabled:false});await T.go();c=T.src.case();ok(!T.req.length&&c.svcs.length===1&&!c.svcs[0].by&&/وقتی روی دستگاهی باز/.test(T.ch.out.map(x=>x.text).join()),'turned off: left to the app');
 T.cfg.services.enabled=true;const v=T.src.R.get('cases/'+c.id);v.data.svcs[0].by='dPhone';v.data.svcs[0].at=Date.now()-3e4;v.at=stamp();await T.tick();await T.svcIdle();const n0=T.req.length;v.data.svcs[0].at=Date.now()-13e4;v.at=stamp();await T.tick();await T.svcIdle();ok(n0===0&&T.req.length===1&&T.src.case().status==='completed','a call started by a device is taken over only after the grace time',[n0,T.req.length,T.src.case().svcs]);
 T=await mk(M([HTTP],seq('s','a','v','e')),(u,o,T)=>{const v=[...T.src.R.values()].find(v=>v.coll==='cases');v.data.vars['یادداشت']='همزمان';v.at=stamp();return {data:{st:1}};});await T.go();c=T.src.case();ok(T.req.length===1&&c.status==='completed'&&c.vars['یادداشت']==='همزمان','a change made during the call is kept and the call is not repeated',c.vars);
 // کانکتور و اعتبارنامه
 const CN={id:'v',type:'svc',label:'پیام',conn:{c:'bale',op:'send',cred:'k1',in:{chat:'55',text:'مبلغ {مبلغ}'}}};T=await mk(M([CN],seq('s','a','v','e')),()=>({ok:true,result:{message_id:3}}),{creds:[{id:'k1',conn:'bale',kind:'token',data:{token:'TT'}}]});await T.go();
 ok(T.req[0]&&/botTT\/sendMessage/.test(T.req[0][0])&&/مبلغ 7|مبلغ ۷/.test(T.req[0][1].body)&&T.src.case().vars['شناسهٔ پیام']===3,'connector with a credential from the config',T.req);T=await mk(M([CN],seq('s','a','v','e')),()=>({}));await T.go();ok(!T.req.length&&T.src.case().svcs.length===1,'missing credential: left to the app');
 // اقدام درون‌برنامه‌ای روی رکوردها
 const IN=(op,i)=>({id:'v',type:'svc',label:'انبار',conn:{c:'internal',op,in:i}});T=await mk(M([IN('upd',{form:'انبار',where:'کالا = میز',set:'تعداد = {رکورد.تعداد} - {مبلغ}'}),{...IN('del',{form:'انبار',where:'تعداد = 0'}),id:'w'}],seq('s','a','v','w','e')),()=>({}));for(const [i,k,q] of [['1','میز',10],['2','صندلی',0],['3','تخته',4]])T.src.recs.set('st/'+i,{id:i,createdAt:1,data:{k,q}});await T.go();await new Promise(r=>setTimeout(r,40));await T.svcIdle();
 c=T.src.case();ok(c.status==='completed'&&T.src.recs.get('st/1').data.q===3&&T.src.recs.get('st/1').hist&&!T.src.recs.has('st/2')&&T.src.recs.get('st/3').data.q===4&&c.vars['تعداد ویرایش‌شده']===1,'records are edited and deleted by the process',[c.vars,[...T.src.recs]]);
 T=await mk(M([IN('user',{find:'x'})],seq('s','a','v','e')),()=>({}));await T.go();ok(T.src.case().svcs.length===1&&!T.src.case().svcs[0].err,'users and roles are left to the app');
 // شبکهٔ داخلی و تغییر مسیر
 const why=async(u,o={},f=()=>({}))=>{const T=await mk(M([],seq('s','a','e')),f,o);try{await B.svcFetch(T,u,{method:'GET',headers:{Authorization:'x'}});return T.req.map(r=>[r[0],!!r[1].headers.Authorization]);}catch(e){return e.message;}};
 const R=[];for(const u of ['http://127.0.0.1/','http://localhost:1/','http://169.254.169.254/x','http://[::1]/','http://[::ffff:10.0.0.1]/','https://inner.example/','http://0x7f000001/','ftp://a.example/'])R.push(await why(u));ok(R.every(x=>typeof x==='string'),'server network is closed to processes',R);
 ok(Array.isArray(await why('http://10.0.0.9:8080/',{privateHosts:['10.0.0.9:8080']}))&&/پیدا نشد/.test(await why('https://none.example/')),'allowed inner host; unknown host is explained');
 r1=await why('https://a.example/',{},u=>/a\.example/.test(u)?new Response('',{status:302,headers:{location:'http://127.0.0.1/'}}):{});ok(/داخلی/.test(r1),'redirect into the server network is stopped',r1);r1=await why('https://a.example/',{},u=>/a\.example/.test(u)?new Response('',{status:302,headers:{location:'https://b.example/'}}):{});ok(r1.length===2&&!r1[1][1],'secrets are not sent to another host',r1);
 fs.rmSync(TMP,{recursive:true,force:true});process.exit(process.exitCode||0);
})().catch(e=>{console.error('FAIL',e);process.exit(1);});var r1;
