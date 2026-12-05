// ناحیهٔ لغو (1.17.0؛ workflowpatterns.com WCP-25): تایمر مرزی روی زیرفرایند؛ و لغو یک کپی (WCP-26)
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.xml':'application/xml'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
const pos={s:[0,150,36,36],sp:[100,50,520,240],ss:[130,150,36,36],t1:[200,128,100,80],t2:[340,128,100,80],se:[500,150,36,36],bt:[580,272,36,36],t4:[700,128,100,80],t3:[700,330,100,80],e:[860,150,36,36],e2:[860,352,36,36]};
const fl={f1:['s','sp'],f2:['ss','t1'],f3:['t1','t2'],f4:['t2','se'],f5:['sp','t4'],f6:['t4','e'],f7:['bt','t3'],f8:['t3','e2']};
const cen=k=>[pos[k][0]+pos[k][2]/2,pos[k][1]+pos[k][3]/2];
const di=`<bpmndi:BPMNDiagram xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI" xmlns:dc="http://www.omg.org/spec/DD/20100524/DC" xmlns:di="http://www.omg.org/spec/DD/20100524/DI" id="D"><bpmndi:BPMNPlane id="PL" bpmnElement="P">`+Object.entries(pos).map(([k,[x,y,w,h]])=>`<bpmndi:BPMNShape id="S_${k}" bpmnElement="${k}"${k==='sp'?' isExpanded="true"':''}><dc:Bounds x="${x}" y="${y}" width="${w}" height="${h}"/></bpmndi:BPMNShape>`).join('')+Object.entries(fl).map(([k,[a,b]])=>`<bpmndi:BPMNEdge id="E_${k}" bpmnElement="${k}"><di:waypoint x="${cen(a)[0]}" y="${cen(a)[1]}"/><di:waypoint x="${cen(b)[0]}" y="${cen(b)[1]}"/></bpmndi:BPMNEdge>`).join('')+`</bpmndi:BPMNPlane></bpmndi:BPMNDiagram>`;
const U=(id,n)=>`<bpmn:userTask id="${id}" name="${n}" fb:formId="fq" fb:roles="کارشناس"/>`;
const xml=`<?xml version="1.0" encoding="UTF-8"?><bpmn:definitions xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL" xmlns:fb="urn:formbuilder" id="d"><bpmn:process id="P" isExecutable="false">
<bpmn:startEvent id="s"/><bpmn:subProcess id="sp" name="بررسی فنی"><bpmn:startEvent id="ss"/>${U('t1','آزمون')}${U('t2','گزارش')}<bpmn:endEvent id="se"/>
<bpmn:sequenceFlow id="f2" sourceRef="ss" targetRef="t1"/><bpmn:sequenceFlow id="f3" sourceRef="t1" targetRef="t2"/><bpmn:sequenceFlow id="f4" sourceRef="t2" targetRef="se"/></bpmn:subProcess>
<bpmn:boundaryEvent id="bt" name="مهلت" attachedToRef="sp"><bpmn:timerEventDefinition id="td"><bpmn:timeDuration>PT2H</bpmn:timeDuration></bpmn:timerEventDefinition></bpmn:boundaryEvent>
${U('t4','تأیید')}${U('t3','پیگیری دیرکرد')}<bpmn:endEvent id="e"/><bpmn:endEvent id="e2"/>
<bpmn:sequenceFlow id="f1" sourceRef="s" targetRef="sp"/><bpmn:sequenceFlow id="f5" sourceRef="sp" targetRef="t4"/><bpmn:sequenceFlow id="f6" sourceRef="t4" targetRef="e"/><bpmn:sequenceFlow id="f7" sourceRef="bt" targetRef="t3"/><bpmn:sequenceFlow id="f8" sourceRef="t3" targetRef="e2"/></bpmn:process>${di}</bpmn:definitions>`;
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:950}});
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});});await pg.reload();await pg.waitForTimeout(500);
 const g=await pg.evaluate(async xml=>{
   DB.set('roles',[{id:'r1',name:'کارشناس',perms:['records','process']}]);DB.set('users',[{id:'u1',name:'علی',username:'a',roles:['کارشناس'],active:true}]);
   Store.forms=[...Store.forms,{id:'fq',title:'فرم',fields:[{id:'k',label:'نظر',type:'text'}]}];
   const L=await loadBpmn('modeler');const d=document.createElement('div');d.style.cssText='width:900px;height:500px';document.body.append(d);
   const bp=new L({container:d,moddleExtensions:{fb:FB_MODDLE}});await bp.importXML(xml);const m=readGraph(bp);const v=validateModel(m);bp.destroy();d.remove();
   DB.set('processes',[{id:'pr',name:'pr',status:'active',version:1,xml,nodes:m.nodes,edges:m.edges}]);
   return {rb:m.nodes.find(n=>n.id==='bt'),errs:v.errors};},xml);
 ok(g.rb.type==='rboundary'&&g.rb.region.sort().join()==='t1,t2'&&g.rb.dur===120&&!g.errs.length,'boundary timer on a subprocess becomes a cancel region over its steps '+JSON.stringify(g.errs));
 const st=()=>pg.evaluate(()=>startCase(DB.get('processes',[])[0],userById('u1')).id);
 const G=id=>pg.evaluate(id=>JSON.parse(JSON.stringify(casesAll().find(x=>x.id===id))),id);
 const done=(id,l)=>pg.evaluate(([id,l])=>{const c=casesAll().find(x=>x.id===id);completeTask(c,c.tasks.find(t=>t.label===l&&t.status==='open'),userById('u1'),{k:'x'});},[id,l]);
 let id=await st();let c=await G(id);ok(c.timers.some(t=>t.kind==='region'),'entering the region starts its timer');
 await done(id,'آزمون');c=await G(id);ok(c.timers.some(t=>t.kind==='region')&&c.tasks.some(t=>t.label==='گزارش'&&t.status==='open'),'timer persists while work remains inside');
 await done(id,'گزارش');c=await G(id);ok(!c.timers.length&&c.tasks.some(t=>t.label==='تأیید'&&t.status==='open'),'leaving the region in time removes the timer; normal path continues');
 id=await st();await done(id,'آزمون');await pg.evaluate(()=>timersTick(Date.now()+3*36e5));c=await G(id);
 ok(c.tasks.find(t=>t.label==='گزارش').status==='cancelled'&&c.tasks.some(t=>t.label==='پیگیری دیرکرد'&&t.status==='open')&&!c.tasks.some(t=>t.label==='تأیید'),'region deadline cancels all work inside and takes the boundary path (WCP-25)');
 await done(id,'پیگیری دیرکرد');c=await G(id);ok(c.status==='completed','case completes via boundary path');
 console.log('errs',errs);ok(!errs.length,'no page errors');await b.close();app.close();})();
