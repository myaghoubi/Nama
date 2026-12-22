const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||require('path').resolve(__dirname,'../..'),LANG=process.env.LANG2||'fa';
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.css':'text/css','.html':'text/html'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const pg=await (await b.newContext({viewport:{width:1100,height:900}})).newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(l=>{localStorage.setItem('fb.sample','1');localStorage.setItem('fbx.lang',l);},LANG);await pg.reload();await pg.waitForTimeout(400);
 await pg.evaluate(async()=>{
   DB.set('roles',[{id:'r1',name:'مدیر کل',perms:PERMS.map(p=>p[0])},{id:'r2',name:'کارشناس',perms:['records']}]);
   const c=await makeCred('secret1');
   DB.set('users',[{id:'adm',name:'مدیر',username:'adm',roles:['مدیر کل'],active:true,...c},{id:'u1',name:'علی',username:'ali',roles:['کارشناس'],active:true,...c},{id:'u2',name:'سارا',username:'sara',roles:['کارشناس'],active:true,...c},{id:'u3',name:'رضا',username:'reza',roles:['کارشناس'],active:true,...c}]);
   const f={id:'fu',title:'فرم کاربر',fields:[{id:'who',label:'مسئول',type:'user'},{id:'team',label:'تیم',type:'user',multiple:true}]};Store.forms=[...Store.forms,f];
   const R=Store.records;R.fu=[{id:'r1',by:'u1',data:{who:'u1',team:['u1','u2']}},{id:'r2',by:'adm',data:{who:'u3',team:['u2']}}];Store.records=R;
   DB.set('cases',[{id:'c1',processId:'p',status:'open',startedBy:{id:'u1',name:'علی'},history:[],tasks:[{id:'t1',label:'بررسی',status:'open',assignee:'u1',roles:['کارشناس']},{id:'t2',label:'تأیید',status:'open',assignee:'',cands:['u1','u2'],roles:['کارشناس']},{id:'t3',label:'امضا',status:'open',assignee:'',cands:['u2'],roles:['کارشناس']},{id:'t4',label:'قدیمی',status:'done',assignee:'u1',roles:[]}]}]);
   DB.set('auth',{on:true});setSession('adm',false);location.hash='#/users';});
 await pg.reload();await pg.waitForTimeout(800);
 // plain single delete of u1 blocked by open task
 const plan=(ids,c)=>pg.evaluate(([i,c])=>{const P=delPlan('users',i,c);return {block:P.block,lines:delLines(P)};},[ids,c]);
 let p=await plan(['u1'],false);console.log(p);ok(p.block.length===1,'plain delete blocked by open task');
 p=await plan(['adm'],true);ok(p.block.some(x=>/خودتان|own/.test(x)),'cannot delete self');
 p=await plan(['u3'],false);ok(!p.block.length&&p.lines.some(l=>/انتخاب کاربر|user/.test(l)),'u3 plain ok with warning on user field');
 // bulk cascade via UI
 const btxt=LANG==='fa'?'حذف جمعی کاربران':'Delete users in bulk';
 ok(await pg.locator('button',{hasText:LANG==='fa'?'حذف جمعی کاربران':'Delete users in bulk'}).count()>=1,'bulk delete button shown');
 await pg.locator('button',{hasText:LANG==='fa'?'حذف جمعی کاربران':'Delete users in bulk'}).first().click();await pg.waitForTimeout(300);
 const items=await pg.locator('.del-it').count();ok(items===3,'bulk list excludes current user ('+items+')');
 for(const n of ['علی','سارا'])await pg.locator('.del-it',{hasText:n}).locator('input').check();
 await pg.waitForTimeout(200);
 let eff=await pg.locator('.del-eff').innerText();console.log('plain:',eff.replace(/\n+/g,' | '));
 ok(await pg.locator('dialog .btn.danger, .dialog .btn.danger').last().isDisabled(),'plain bulk blocked');
 await pg.locator('.del-modes label').nth(1).click();await pg.waitForTimeout(200);
 eff=await pg.locator('.del-eff').innerText();console.log('casc:',eff.replace(/\n+/g,' | '));
 await pg.screenshot({path:`${process.env.SHOTS||require('os').tmpdir()}/udel_${LANG}.png`});
 await pg.locator('dialog .btn.danger, .dialog .btn.danger').last().click();await pg.waitForTimeout(600);
 const st=await pg.evaluate(()=>({users:DB.get('users',[]).map(u=>u.id),tasks:DB.get('cases',[])[0].tasks.map(t=>({id:t.id,a:t.assignee,c:t.cands})),hist:DB.get('cases',[])[0].history.map(h=>h.text),recs:Store.records.fu.map(r=>r.data),by:Store.records.fu[0].by}));
 console.log(JSON.stringify(st));
 ok(st.users.join()==='adm,u3','u1,u2 deleted');
 ok(st.tasks[0].a===''&&!st.tasks[1].c&&!st.tasks[2].c&&st.tasks[3].a==='u1','tasks released / cands cleaned / done task untouched');
 ok(st.hist.length===1,'case history logged');
 ok(st.recs[0].who===''&&st.recs[0].team.length===0&&st.recs[1].who==='u3'&&st.recs[1].team.length===0,'user fields cleaned');
 ok(st.by==='u1','record creator kept');
 // single delete via card/grid button
 await pg.evaluate(()=>location.hash='#/users');await pg.waitForTimeout(600);
 const tabsOk=await pg.evaluate(()=>!/خطایی رخ داد/.test(document.body.innerText));ok(tabsOk,'users page renders');
 console.log('errs',errs);await b.close();app.close();})();
