// پایان خاتمه WCP-43 و اتصال N از M (1.11.0؛ workflowpatterns.com): WCP-9/28/29 (N=1)، WCP-30/31/32 + طراح (bpmn-js)
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.xml':'application/xml'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:950}});
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});});await pg.reload();await pg.waitForTimeout(500);
 await pg.evaluate(()=>{
   DB.set('roles',[{id:'r1',name:'کارشناس',perms:['records']}]);DB.set('users',[{id:'u1',name:'علی',username:'a',roles:['کارشناس'],active:true}]);
   Store.forms=[...Store.forms,{id:'fq',title:'بررسی',fields:[{id:'ok',label:'نظر',type:'text'}]}];
   const T=(id,label)=>({id,type:'task',label,formId:'fq',roles:['کارشناس']});
   // سه شاخهٔ موازی → اتصال N از M → وظیفهٔ بعد
   const P=(id,need,mode)=>({id,name:id,status:'active',version:1,xml:blankXml(id,'x'),nodes:[{id:'s',type:'start'},{id:'g',type:'and'},T('a','الف'),T('b','ب'),T('c','ج'),{id:'j',type:'pjoin',label:'اتصال',need,mode},T('z','بعدی'),{id:'e',type:'end'}],
     edges:[{id:'1',from:'s',to:'g'},{id:'2',from:'g',to:'a'},{id:'3',from:'g',to:'b'},{id:'4',from:'g',to:'c'},{id:'5',from:'a',to:'j'},{id:'6',from:'b',to:'j'},{id:'7',from:'c',to:'j'},{id:'8',from:'j',to:'z'},{id:'9',from:'z',to:'e'}]});
   DB.set('processes',[P('p1',1,'block'),P('p2',2,'block'),P('p3',2,'cancel'),
     {id:'pt',name:'pt',status:'active',version:1,xml:blankXml('pt','x'),nodes:[{id:'s',type:'start'},{id:'g',type:'and'},T('a','الف'),T('b','ب'),{id:'x',type:'end',term:true},{id:'e',type:'end'}],
      edges:[{id:'1',from:'s',to:'g'},{id:'2',from:'g',to:'a'},{id:'3',from:'g',to:'b'},{id:'4',from:'a',to:'x'},{id:'5',from:'b',to:'e'}]}]);});
 const st=pid=>pg.evaluate(pid=>startCase(DB.get('processes',[]).find(p=>p.id===pid),userById('u1')).id,pid);
 const done=(cid,label)=>pg.evaluate(([cid,label])=>{const c=casesAll().find(x=>x.id===cid);completeTask(c,c.tasks.find(t=>t.label===label&&t.status==='open'),userById('u1'),{ok:'x'});},[cid,label]);
 const G=cid=>pg.evaluate(cid=>JSON.parse(JSON.stringify(casesAll().find(x=>x.id===cid))),cid);
 const open=c=>c.tasks.filter(t=>t.status==='open').map(t=>t.label).sort().join();
 // N=1 blocking (discriminator)
 let id=await st('p1');await done(id,'ب');let c=await G(id);ok(open(c)==='الف,بعدی,ج','discriminator: first arrival continues at once (WCP-9/28)');
 await done(id,'الف');await done(id,'ج');c=await G(id);ok(c.tasks.filter(t=>t.label==='بعدی').length===1,'later arrivals are ignored, next task created once');
 await done(id,'بعدی');c=await G(id);ok(c.status==='completed','case completes with blocking join');
 // N=2 از ۳ blocking
 id=await st('p2');await done(id,'الف');c=await G(id);ok(!c.tasks.some(t=>t.label==='بعدی'),'2-of-3: one arrival is not enough');
 await done(id,'ج');c=await G(id);ok(open(c)==='ب,بعدی','2-of-3: continues after the second arrival (WCP-30/31)');
 await done(id,'بعدی');c=await G(id);ok(c.status==='open'&&open(c)==='ب','remaining branch still open (blocking)');
 await done(id,'ب');c=await G(id);ok(c.status==='completed'&&c.tasks.filter(t=>t.label==='بعدی').length===1,'last branch absorbed; case completes');
 // N=2 cancelling
 id=await st('p3');await done(id,'الف');await done(id,'ب');c=await G(id);
 ok(open(c)==='بعدی'&&c.tasks.find(t=>t.label==='ج').status==='cancelled','cancelling partial join cancels the remaining branch (WCP-32)');
 await done(id,'بعدی');c=await G(id);ok(c.status==='completed','case completes after cancelling join');
 // پایان خاتمه
 id=await st('pt');await done(id,'الف');c=await G(id);
 ok(c.status==='completed'&&c.tasks.find(t=>t.label==='ب').status==='cancelled','terminate end cancels remaining work and completes the case (WCP-43)');
 // مدل BPMN: readGraph و اعتبارسنجی
 const pos={s:[0,100,36,36],g:[100,93,50,50],a:[200,0,100,80],b:[200,160,100,80],j:[360,93,50,50],e:[460,100,36,36]},fl={f1:['s','g'],f2:['g','a'],f3:['g','b'],f4:['a','j'],f5:['b','j'],f6:['j','e']};
 const cen=k=>[pos[k][0]+pos[k][2]/2,pos[k][1]+pos[k][3]/2];
 const di=`<bpmndi:BPMNDiagram xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI" xmlns:dc="http://www.omg.org/spec/DD/20100524/DC" xmlns:di="http://www.omg.org/spec/DD/20100524/DI" id="D"><bpmndi:BPMNPlane id="PL" bpmnElement="P">`+Object.entries(pos).map(([k,[x,y,w,hh]])=>`<bpmndi:BPMNShape id="S_${k}" bpmnElement="${k}"><dc:Bounds x="${x}" y="${y}" width="${w}" height="${hh}"/></bpmndi:BPMNShape>`).join('')+Object.entries(fl).map(([k,[a,b2]])=>`<bpmndi:BPMNEdge id="E_${k}" bpmnElement="${k}"><di:waypoint x="${cen(a)[0]}" y="${cen(a)[1]}"/><di:waypoint x="${cen(b2)[0]}" y="${cen(b2)[1]}"/></bpmndi:BPMNEdge>`).join('')+`</bpmndi:BPMNPlane></bpmndi:BPMNDiagram>`;
 const xml=`<?xml version="1.0" encoding="UTF-8"?><bpmn:definitions xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL" xmlns:fb="urn:formbuilder" id="d"><bpmn:process id="P" isExecutable="false">
 <bpmn:startEvent id="s"/><bpmn:parallelGateway id="g"/><bpmn:userTask id="a" name="الف" fb:formId="fq" fb:roles="کارشناس"/><bpmn:userTask id="b" name="ب" fb:formId="fq" fb:roles="کارشناس"/>
 <bpmn:complexGateway id="j" name="اتصال" fb:kind="nofm" fb:threshold="1" fb:mode="cancel"/><bpmn:endEvent id="e"><bpmn:terminateEventDefinition id="td"/></bpmn:endEvent>
 <bpmn:sequenceFlow id="f1" sourceRef="s" targetRef="g"/><bpmn:sequenceFlow id="f2" sourceRef="g" targetRef="a"/><bpmn:sequenceFlow id="f3" sourceRef="g" targetRef="b"/><bpmn:sequenceFlow id="f4" sourceRef="a" targetRef="j"/><bpmn:sequenceFlow id="f5" sourceRef="b" targetRef="j"/><bpmn:sequenceFlow id="f6" sourceRef="j" targetRef="e"/></bpmn:process>${di}</bpmn:definitions>`;
 const g=await pg.evaluate(async xml=>{const L=await loadBpmn('modeler');const d=document.createElement('div');d.style.cssText='width:800px;height:500px';document.body.append(d);
   const bp=new L({container:d,moddleExtensions:{fb:FB_MODDLE}});await bp.importXML(xml);const m=readGraph(bp);const v=validateModel(m);bp.destroy();d.remove();
   return {j:m.nodes.find(n=>n.id==='j'),e:m.nodes.find(n=>n.id==='e'),errs:v.errors};},xml);
 ok(g.j.type==='pjoin'&&g.j.need===1&&g.j.mode==='cancel'&&g.e.type==='end'&&g.e.term&&!g.errs.length,'BPMN complexGateway(nofm) and terminate end read and validated '+JSON.stringify(g.errs));
 const bad=await pg.evaluate(()=>validateModel({nodes:[{id:'s',type:'start'},{id:'t',type:'task',label:'x',formId:'fq',roles:['کارشناس']},{id:'j',type:'pjoin',need:3},{id:'e',type:'end'}],edges:[{id:'1',from:'s',to:'t'},{id:'2',from:'t',to:'j'},{id:'3',from:'j',to:'e'}]}).errors.join('|'));
 ok(/دست‌کم دو ورودی/.test(bad),'validation: partial join needs ≥2 inputs');
 // طراح: منوی تغییر نوع دروازه و پایان
 await pg.evaluate(()=>{installSample();const all=DB.get('processes',[]);const x=all.find(y=>y.id==='smp_leave');x.status='draft';DB.set('processes',all);location.hash='#/process/smp_leave';});await pg.waitForTimeout(2500);
 const menu=await pg.evaluate(()=>{const bp=window.__bpEd,reg=bp.get('elementRegistry'),pm=bp.get('popupMenu');
   const gw=reg.filter(e=>/Gateway$/.test(e.type))[0],en=reg.filter(e=>e.type==='bpmn:EndEvent')[0];
   const ent=el=>{const prov=pm._getProviders?pm._getProviders('bpmn-replace'):null;try{pm.open(el,'bpmn-replace',{x:100,y:100});}catch(e){}const t=[...document.querySelectorAll('.djs-popup .entry')].map(x=>x.title||x.textContent.trim());pm.close();return t;};
   return {gw:ent(gw),end:ent(en)};});
 ok(menu.gw.some(x=>/N از M/.test(x))&&menu.end.length===1,'designer replace menus offer N-of-M join and terminate end '+JSON.stringify(menu));
 console.log('errs',errs);ok(!errs.length,'no page errors');await b.close();app.close();})();
