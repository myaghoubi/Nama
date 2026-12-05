// وظیفه با چند انجام‌دهنده (1.23.0؛ workflowpatterns.com WRP-43 Additional Resources؛ WRP-42)
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..');
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.xml':'application/xml'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:950}});
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});});await pg.reload();await pg.waitForTimeout(500);
 await pg.evaluate(()=>{
   DB.set('roles',[{id:'r1',name:'کمیته',perms:['records']}]);DB.set('users',['a','b','c','d'].map(x=>({id:'u'+x,name:'عضو '+x,username:x,roles:['کمیته'],active:true})));
   Store.forms=[...Store.forms,{id:'fv',title:'رأی',fields:[{id:'v',label:'رأی',type:'text'}]}];
   DB.set('processes',[{id:'p',name:'p',xml:blankXml('p','x'),status:'active',version:1,nodes:[{id:'s',type:'start'},{id:'t',type:'task',label:'رأی کمیته',formId:'fv',roles:['کمیته'],need:3},{id:'x',type:'xor'},{id:'ok',type:'task',label:'اجرا',formId:'fv',roles:['کمیته']},{id:'e',type:'end'},{id:'e2',type:'end'}],
     edges:[{id:'1',from:'s',to:'t'},{id:'2',from:'t',to:'x'},{id:'3',from:'x',to:'ok',label:'رأی = موافق'},{id:'4',from:'x',to:'e2',label:'پیش‌فرض'},{id:'5',from:'ok',to:'e'}]}]);});
 const id=await pg.evaluate(()=>startCase(DB.get('processes',[])[0],userById('ua')).id);
 const G=()=>pg.evaluate(id=>JSON.parse(JSON.stringify(casesAll().find(x=>x.id===id))),id);
 let c=await G();ok(c.tasks[0].need===3&&!c.tasks[0].assignee,'task needing 3 performers stays unassigned in the pool');
 const vote=async(u,v)=>{await pg.evaluate(([id,u])=>{sessionStorage.setItem('fb.actAs',u);viewTask(id,casesAll().find(x=>x.id===id).tasks[0].id);},[id,u]);await pg.waitForTimeout(400);
   await pg.locator('main input').first().fill(v);await pg.click('button:has-text("ثبت و ادامهٔ فرایند")');await pg.waitForTimeout(500);};
 await vote('ua','موافق');c=await G();ok(c.tasks[0].status==='open'&&c.tasks[0].subs.length===1,'first submission recorded; task still open');
 ok(await pg.evaluate(id=>{const t=casesAll().find(x=>x.id===id).tasks[0];return !canAct(t,userById('ua'))&&canAct(t,userById('ub'));},id),'a member cannot submit twice; others still can');
 await vote('ub','موافق');await vote('uc','موافق');c=await G();
 ok(c.tasks[0].status==='done'&&c.vars['رأی']==='موافق'&&c.tasks.some(t=>t.label==='اجرا'),'after 3 submissions the task completes and routing uses the merged value (WRP-43)');
 const recs=await pg.evaluate(()=>recordsOf('fv').length);ok(recs===3,'each performer has their own record');
 // آرای متفاوت ⇒ فهرست
 const id2=await pg.evaluate(()=>{const c=startCase(DB.get('processes',[])[0],userById('ua'));['ua','ub','uc'].forEach((u,i)=>{const cc=casesAll().find(x=>x.id===c.id);taskSubmit(cc,cc.tasks[0],userById(u),{v:i?'مخالف':'موافق'});});return c.id;});
 c=await pg.evaluate(id=>JSON.parse(JSON.stringify(casesAll().find(x=>x.id===id))),id2);
 ok(Array.isArray(c.vars['رأی'])&&c.vars['رأی'].length===2&&c.tasks[0].status==='done','different answers merged into a list');
 console.log('errs',errs);ok(!errs.length,'no page errors');await b.close();app.close();})();
