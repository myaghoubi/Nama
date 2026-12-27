// آزمون خودکار فرایند (1.145.0): پوشش هر دو سوی شرط، خطا، گیرکردن، پاسخ ساختگی، دادهٔ ثابت؛ بی‌اثر بر دادهٔ واقعی؛ دکمهٔ طراح
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOT=process.env.SHOT||'';
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(c?'':' '+JSON.stringify(x||'').slice(0,900)));if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch(),cx=await b.newContext({viewport:{width:1400,height:950},serviceWorkers:'block'}),pg=await cx.newPage(),errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());await cx.route(/googleapis|supabase|x\.example/,r=>{if(/x\.example/.test(r.request().url()))errs.push('network');r.abort();});
 const boot=async()=>{await pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY);await pg.waitForTimeout(300);};await pg.goto(`http://localhost:${app.address().port}/`);await boot();await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});});await pg.waitForTimeout(300);await pg.reload();await boot();const J=(f,a)=>pg.evaluate(f,a);
 await J(()=>{installSample();const F=[{id:'q',title:'درخواست',fields:[{id:'m',label:'مبلغ',type:'money',required:true},{id:'c',label:'محرمانه',type:'text'}]},{id:'a',title:'تأیید',fields:[{id:'r',label:'نتیجه',type:'radio',options:['تأیید','رد']}]}];Store.forms=[...Store.forms,...F];
   const N=(id,type,label,x={})=>({id,type,label,...x}),E=(from,to,label='',x={})=>({id:from+'_'+to,from,to,label,...x}),t=(id,l,f)=>N(id,'task',l,{formId:f,roles:['نقش بی‌کاربر']});
   window.G1={nodes:[N('s','start','شروع'),t('A','ثبت','q'),N('g','xor','سقف؟'),t('B','تأیید مدیر','a'),N('v','svc','استعلام',{method:'GET',url:'https://x.example/1',out:'کد = data.code'}),N('g2','xor','کد؟'),N('e','end','پایان'),N('e2','end','پایان دو')],
     edges:[E('s','A'),E('A','g'),E('g','B','مبلغ > 987654321'),E('g','v','',{def:true}),E('B','v'),E('v','g2'),E('g2','e','کد = 12'),E('g2','e2','',{def:true})]};});
 const run=(g,o)=>J(async([g,o])=>{const G=window[g];return procAutoTest({id:'px',name:'آزمون'},JSON.parse(JSON.stringify(G)),o);},[g,o||{}]);
 const snap=()=>J(()=>JSON.stringify(['cases','pdata','sigq','processes'].map(k=>DB.get(k,null)))+JSON.stringify(Store.records));const s0=await snap();
 let r=await run('G1');ok(r.end.completed===20&&!r.bad.length,'all runs reach the end',r);ok(!r.nodes.some(n=>n.id==='B')&&!r.edges.some(e=>e.id==='g_B'),'both sides of an amount condition are tried although the threshold is unusual',r.edges);
 ok(r.nodes.map(n=>n.id).join()==='e'&&r.edges.map(e=>e.id).join()==='g2_e','path that depends on the service answer is reported as not taken',[r.nodes,r.edges]);
 r=await run('G1',{mocks:{'استعلام':{data:{code:12}}}});ok(!r.nodes.some(n=>n.id==='e')&&r.nodes.some(n=>n.id==='e2'),'a mock service answer is used',r.nodes);
 r=await run('G1',{runs:6,data:{'ثبت':{'مبلغ':5}}});ok(r.runs===6&&r.nodes.some(n=>n.id==='B'),'fixed field data',r.nodes);
 ok(/نیست/.test(await J(()=>procAutoTest({id:'px'},G1,{data:{'ثبت':{'ناموجود':5}}}).catch(e=>e.message))),'unknown field in data is refused');
 await J(()=>{window.G2=JSON.parse(JSON.stringify(G1));G2.edges=G2.edges.filter(e=>e.id!=='g_v');G2.edges.find(e=>e.id==='g_B').label='مبلغ > 500';window.G3={nodes:[G1.nodes[0],G1.nodes[1],{id:'x',type:'and',label:'انشعاب'},{...G1.nodes[3],id:'B1',label:'ب۱'},{...G1.nodes[3],id:'B2',label:'ب۲',pre:'ناموجود = 1'},{id:'j',type:'and',label:'اتصال'},{id:'e',type:'end',label:'پایان'}],edges:[['s','A'],['A','x'],['x','B1'],['x','B2'],['B1','j'],['B2','j'],['j','e']].map(([f,t])=>({id:f+t,from:f,to:t,label:''}))};
   window.G4={nodes:[G1.nodes[0],G1.nodes[1],{id:'g',type:'xor',label:'باز؟'},{id:'e',type:'end',label:'پایان'}],edges:[{id:'1',from:'s',to:'A',label:''},{id:'2',from:'A',to:'g',label:''},{id:'3',from:'g',to:'A',label:'',def:true},{id:'4',from:'g',to:'e',label:'هرگز = 1'}]};});
 r=await run('G2');ok(r.end.error>0&&r.end.completed>0&&r.bad[0].path.includes('ثبت'),'missing default path is found as an error with its path',r);console.log(r.bad[0]);
 r=await run('G3');ok(r.end.stuck+r.end.error===20&&/پیش‌شرط/.test(r.bad[0].msg),'case that cannot go on is reported with the reason',r);console.log(r.bad[0].msg);
 r=await run('G4',{runs:3});ok(r.end.loop===3&&r.nodes[0].id==='e','endless loop',r);
 ok(await snap()===s0,'real cases, records and process data are untouched');
 // همهٔ فرایندهای نمونه
 r=await J(async()=>{const p=DB.get('processes',[]).find(x=>x.id==='smp_leave');return procAutoTest(p,{nodes:p.nodes,edges:p.edges},{runs:40});});ok(r.end.completed===40&&!r.nodes.length&&!r.edges.length,'the sample leave process is fully covered',r);
 // ابزار دستیار
 r=await J(async()=>{const t=AI_TOOLS.find(x=>x.name==='test_process');return [!!t.write,JSON.parse(await t.run({process:'smp_leave',runs:5}))];});ok(!r[0]&&r[1].runs===5&&r[1].result.completed===5,'assistant tool',r);
 await J(()=>{const a=DB.get('processes',[]);a.find(y=>y.id==='smp_leave').status='draft';DB.set('processes',a);location.hash='#/process/smp_leave';});await pg.waitForSelector('.pdbg-open:not([disabled])',{timeout:15000});await pg.waitForTimeout(700);await pg.click('.pdbg-open');await pg.waitForSelector('.pdbg-auto-test');await pg.click('.pdbg-auto-test');await pg.waitForSelector('.pt-sum',{timeout:30000});
 ok(/۲۰/.test(await pg.textContent('.pt-sum'))&&await pg.locator('.pt-sec').count()>=1,'dialog in the designer');if(SHOT)await pg.screenshot({path:SHOT+'/pt.png'});
 ok(!errs.length,'no page errors, no network '+errs.join('|'));await b.close();app.close();})().catch(e=>{console.error(e);process.exit(1);});
