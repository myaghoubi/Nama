// نقش در جایگاه: اثر بر دسترسی، دامنهٔ رکورد، تعیین مسئول و وظیفه‌های باز (1.148.1)
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..');
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(c?'':' '+JSON.stringify(x===undefined?'':x).slice(0,900)));if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch(),cx=await b.newContext({viewport:{width:1200,height:950},serviceWorkers:'block'}),pg=await cx.newPage(),errs=[],dl=[];pg.setDefaultTimeout(12000);pg.on('pageerror',e=>errs.push(String(e.stack||e)));let acc=true;pg.on('dialog',d=>{dl.push(d.message());acc?d.accept():d.dismiss();});await cx.route(/googleapis|supabase/,r=>r.abort());
 const J=(f,a)=>pg.evaluate(f,a),W=n=>pg.waitForTimeout(n),boot=async()=>{await pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY);await W(300);};await pg.goto(`http://localhost:${app.address().port}/`);await boot();await J(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});});await W(300);await pg.reload();await boot();
 await J(()=>{const P=(...a)=>a.map(([role,unit])=>({role,unit:unit?'org:'+unit:''})),U=(id,name,posts)=>userSetPosts({id,name,username:id,active:true,hash:'x'},P(...posts));
  DB.set('domains',[{id:'org',name:'واحد',org:true,parent:'',items:[{key:'a',value:'مالی'},{key:'b',value:'فنی'},{key:'c',value:'اداری'}]}]);
  DB.set('roles',[{id:'r0',name:'راهبر',perms:['users','process','records']},{id:'r1',name:'کارمند',perms:['records']},{id:'r2',name:'رئیس',perms:['records'],recScope:'unit'},{id:'r3',name:'دبیر',perms:['records'],recScope:'own'}]);
  DB.set('users',[U('adm','راهبر',[['راهبر','']]),U('e1','کارمند یک',[['کارمند','a'],['دبیر','b']]),U('m1','رئیس مالی',[['رئیس','a'],['دبیر','b']]),U('m2','رئیس فنی',[['رئیس','b']]),U('m3','رئیس دوم مالی',[['رئیس','c']])]);
  Store.forms=[{id:'fr',title:'درخواست',fields:[{id:'t',label:'شرح',type:'text'}]},{id:'fk',title:'بررسی',fields:[{id:'k',label:'نظر',type:'text'}]}];
  const p={id:'p1',name:'درخواست',status:'active',version:1,xml:'',nodes:[{id:'s',type:'start',label:'ش'},{id:'A',type:'task',label:'ثبت',formId:'fr',roles:['کارمند'],assign:'initiator'},{id:'B',type:'task',label:'تأیید رئیس',formId:'fk',roles:['رئیس'],assign:'starter'},{id:'e',type:'end',label:'پ'}],edges:[['s','A'],['A','B'],['B','e']].map(([f,t])=>({id:f+t,from:f,to:t,label:''}))};window.PR=JSON.stringify(p);
  window.run=()=>{const c=startCase(JSON.parse(PR),DB.get('users',[]).find(u=>u.id==='e1'));const g=()=>casesAll().find(x=>x.id===c.id),t=g().tasks[0];completeTask(g(),t,{id:'e1',name:'کارمند یک'},{t:'x'});return c.id;};window.T=id=>casesAll().find(x=>x.id===id).tasks.find(t=>t.nodeId==='B');});
 const cid=await J(()=>run());let r=await J(id=>[T(id).assignee,T(id).cands],cid);
 ok(r[0]==='m1','«same unit as the starter»: the unit of the role that started the case, not every unit of the person',r);
 ok(await J(()=>{const u={id:'e9',active:true,roles:['کارمند','دبیر'],units:['org:a','org:b']};return starterUnits(casesAll()[0],u).length===2;}),'users from before 1.147 keep all their units');
 // تغییر ترکیب در زبانه ⇒ پیشنهاد انتقال وظیفهٔ باز
 await J(()=>{location.hash='#/users/uposts';});await pg.waitForSelector('.up-form');await W(900);
 const edit=async(name,from,to)=>{await pg.locator(`.tabulator-row:has-text("${name}"):has-text("${from}") .up-edit`).first().click();await W(300);await pg.selectOption('.up-form [data-k=unit]',to);dl.length=0;await pg.click('.up-save');await W(700);};
 await pg.selectOption('.up-form [data-k=user]','m3');await pg.selectOption('.up-form [data-k=role]','رئیس');await pg.selectOption('.up-form [data-k=unit]','org:a');await pg.click('.up-save');await W(600);ok(await J(id=>T(id).assignee,cid)==='m1'&&!dl.length,'a second holder does not take an assigned task away',dl);
 const c2=await J(()=>run());r=await J(id=>[T(id).assignee,(T(id).cands||[]).slice().sort().join()],c2);ok(!r[0]&&r[1]==='m1,m3','two holders in the unit: shared pool of the two',r);
 acc=false;await edit('رئیس مالی','مالی','org:c');acc=true;ok(/۱ وظیفهٔ باز/.test(dl[0]||'')&&await J(id=>T(id).assignee,cid)==='m1','admin is asked; «no» leaves the assigned task where it is',dl);
 ok(await J(id=>(T(id).cands||[]).join(),c2)==='m3','shared pool of an open task is refreshed');
 await J(()=>{DB.set('users',DB.get('users',[]).map(u=>u.id==='m1'?userSetPosts(u,[{role:'رئیس',unit:'org:a'}]):u));location.hash='#/users';});await W(300);await J(()=>{location.hash='#/users/uposts';});await W(900);await edit('رئیس مالی','مالی','org:c');
 r=await J(id=>({a:T(id).assignee,h:JSON.stringify(casesAll().find(x=>x.id===id).history).includes('رئیس دوم مالی')}),cid);ok(r.a==='m3'&&r.h,'«yes» gives the task to the new person and logs it',r);
 const inb=await J(()=>{const f=id=>openTasksFor?openTasksFor(id):0;return ['m1','m3'].map(id=>casesAll().flatMap(c=>c.tasks).filter(t=>t.status==='open'&&canAct(t,DB.get('users',[]).find(u=>u.id===id))).length);}).catch(()=>J(()=>['m1','m3'].map(id=>casesAll().flatMap(c=>c.tasks).filter(t=>t.status==='open'&&canAct(t,DB.get('users',[]).find(u=>u.id===id))).length)));ok(inb.join()==='0,2','inbox of the old and the new person',inb);
 // تفویض دستی دست نمی‌خورد
 r=await J(id=>{const c=casesAll().find(x=>x.id===id),t=c.tasks.find(x=>x.nodeId==='B');taskAssignTo(c,t,{id:'m3',name:'م'},{id:'adm',name:'راهبر'},'delegate');const s=postTasksSnap();return s.has(id+'/'+t.id);},cid);ok(r===false,'delegated tasks are not touched');
 // کش دسترسی: محدودهٔ رکورد بلافاصله با جایگاه عوض می‌شود
 r=await J(()=>{const D={by:'e1'},o=[];let me='m2';DB.set('auth',{on:true});window.currentUser=()=>DB.get('users',[]).find(u=>u.id===me);setRecords('fr',[{id:'z1',createdAt:1,by:'e1',data:{t:'1'}},{id:'z2',createdAt:2,by:'m3',data:{t:'2'}}]);
   const see=()=>recordsVisible('fr').map(x=>x.id).join();const put=u=>DB.set('users',DB.get('users',[]).map(x=>x.id===me?userSetPosts(x,[{role:'رئیس',unit:u}]):x));put('org:c');o.push(see());put('org:a');o.push(see());put('');o.push(see());DB.set('auth',{on:false});return o;});
 ok(r.join('/')==='z2/z1,z2/','record scope follows the position at once, without a reload; no position ⇒ own records only',r);
 r=await J(()=>{const u=DB.get('users',[]).find(x=>x.id==='adm');return [permsOf(u).length,formCanEdit('fr'),roleCands(['رئیس']).length];});ok(r[0]===3&&r[1]&&r[2]===3,'general permissions still come from the role alone',r);
 await pg.reload();await boot();
 // هشدار نقش وابسته به جایگاه، تغییر کلید واحد
 await J(()=>{location.hash='#/users/uposts';});await pg.waitForSelector('.up-form');await W(600);ok(/رئیس فنی/.test(await pg.textContent('.up-warn')),'warning for a unit-based role without a position');
 await J(()=>{location.hash='#/domains/org';});await W(900);r=await J(()=>{const u=DB.get('users',[]).find(x=>x.id==='e1');return JSON.stringify(u.posts);});
 await pg.locator('.tabulator-row:has-text("مالی") [aria-label="ویرایش"]').first().click();await W(300);await pg.locator('dialog[open] input[type=text]').first().fill('a2');await pg.locator('dialog[open] .btn.primary').last().click();await W(500);
 r=await J(()=>{const u=DB.get('users',[]).find(x=>x.id==='e1');return {p:JSON.stringify(u.posts),l:userPosts(u).map(postText).join('،')};});ok(/org:a2/.test(r.p)&&/کارمند — مالی/.test(r.l),'changing the key of a unit keeps the positions',r);
 ok(!errs.length,'no page errors '+errs.join('|'));await b.close();app.close();})().catch(e=>{console.error(e);process.exit(1);});
