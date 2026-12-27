// محافظ حذف گروهی در همگام‌سازی (1.152.0)
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SH=process.env.SHOTS||require('os').tmpdir(),DB=new Map();let down=false;
const app=http.createServer((q,r)=>{const u=new URL(q.url,'http://x');
  if(u.pathname==='/rest/v1/fb_items'){if(q.method==='GET'){const idq=u.searchParams.get('id'),cq=(u.searchParams.get('coll')||'').replace('eq.','');let rows;
      if(idq&&down){r.writeHead(500);return r.end('{}');}
      if(idq){const ids=idq.startsWith('in.')?idq.slice(4,-1).split(',').map(x=>x.replace(/"/g,'')):[idq.slice(3)];rows=[...DB.values()].filter(x=>x.coll===cq&&ids.includes(x.id));}
      else{const since=(u.searchParams.get('updated_at')||'gte.1970').slice(4),off=+u.searchParams.get('offset')||0;rows=[...DB.values()].filter(x=>x.updated_at>=since).sort((a,b)=>(a.updated_at+a.coll+a.id)<(b.updated_at+b.coll+b.id)?-1:1).slice(off,off+1000);}
      r.writeHead(200,{'content-type':'application/json'});return r.end(JSON.stringify(rows));}
    let body='';q.on('data',d=>body+=d);q.on('end',()=>{const now=new Date().toISOString();JSON.parse(body).forEach(x=>DB.set(x.coll+'/'+x.id,{...x,updated_at:now}));r.writeHead(201);r.end();});return;}
  let p=decodeURIComponent(u.pathname);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.css':'text/css','.html':'text/html'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(c?'':' '+JSON.stringify(x===undefined?'':x).slice(0,700)));if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const base=`http://localhost:${app.address().port}`,b=await chromium.launch(),pg=await (await b.newContext({serviceWorkers:'block'})).newPage(),errs=[];pg.setDefaultTimeout(12000);pg.on('pageerror',e=>errs.push(String(e.stack||e)));pg.on('dialog',d=>d.accept());
 const J=(f,a)=>pg.evaluate(f,a),W=n=>pg.waitForTimeout(n),rdy=()=>pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY),live=c=>[...DB.values()].filter(x=>x.coll===c&&!x.deleted).length;
 await pg.goto(base+'/');await rdy();await J(u=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});Store.forms=Array.from({length:30},(_,i)=>({id:'f'+i,title:'فرم '+i,fields:[{id:'t',label:'ت',type:'text'}]}));sbSet({url:u,anon:'x',session:{access_token:'t',refresh_token:'r',expires_at:Date.now()+864e5,email:'a@b.c'},on:true});},base);await pg.reload();await rdy();await W(300);
 const sync=()=>J(async()=>{for(let i=0;i<50&&sbBusy;i++)await sbBusy.catch(()=>{});clearTimeout(sbTimer);sbAgain=false;return sbSync({why:'manual'}).then(x=>x,e=>({err:e.message}));});
 await sync();ok(live('forms')===30,'30 forms on the server',live('forms'));
 // خالی شدن ناگهانی فهرست فرم‌ها همراه با یک تغییر عادی
 await J(()=>{Store.forms=[];DB.set('reports',[{id:'rr',title:'ر',v:2,base:'f1'}]);});await sync();await W(700);
 ok(live('forms')===30&&live('reports')===1,'sudden loss of all forms is not pushed; other changes are',[live('forms'),live('reports')]);
 ok(/فرم[^:]*: ۳۰/.test(await pg.textContent('dialog[open]')),'dialog tells what is held');await pg.screenshot({path:SH+'/bulkguard.png'});
 await sync();ok(live('forms')===30,'still held in the next run');
 // تغییر دستگاه دیگر روی مورد نگه‌داشته پذیرفته می‌شود و کم شدن تعداد، بقیه را حذف نمی‌کند
 for(let i=0;i<22;i++){const k='forms/f'+i,x=DB.get(k);DB.set(k,{...x,data:{...x.data,title:'تازه '+i},updated_at:new Date().toISOString()});}await sync();await sync();ok(live('forms')===30&&await J(()=>Store.forms.length===22&&SB_HOLD.length===8&&Store.forms[0].title.startsWith('تازه')),'newer server versions of held items come in; the rest stay held below the limit',[live('forms')]);await J(()=>{document.querySelector('dialog[open]').close();sbHoldDialog();});await W(200);
 down=true;await pg.click('dialog[open] .sb-hold-back');await W(600);ok(await J(()=>Store.forms.length===22&&!!SB_HOLD)&&live('forms')===30,'server error while restoring changes nothing');down=false;
 await pg.click('dialog[open] .sb-hold-back');await W(700);ok(await J(()=>Store.forms.length===30&&!SB_HOLD),'restore brings the forms back from the server');await sync();ok(live('forms')===30&&await J(()=>!SB_HOLD),'nothing pending afterwards');
 // حذف کم یا حذف تأییدشده در خود برنامه
 await J(()=>{Store.forms=Store.forms.slice(3);});await sync();ok(live('forms')===27,'a few deletions go normally',live('forms'));
 await J(()=>{delApply(delPlan('forms',Store.forms.slice(0,20).map(f=>f.id),true));});await sync();ok(live('forms')===7&&await J(()=>!SB_HOLD),'bulk delete confirmed in the app is not asked twice',live('forms'));await sync();ok(await J(()=>!localStorage.getItem('fbx.bulkok')),'approval list is cleared after sending');
 // تأیید دستی از صفحهٔ همگام‌سازی
 await J(()=>{Store.forms=[...Store.forms,...Array.from({length:12},(_,i)=>({id:'g'+i,title:'ج'+i,fields:[]}))];});await sync();ok(live('forms')===19,'12 new forms',live('forms'));
 await J(()=>{Store.forms=Store.forms.filter(f=>!f.id.startsWith('g'));});await sync();await W(600);ok(live('forms')===19,'12 of 19 is held');await J(()=>{document.querySelector('dialog[open]').close();location.hash='#/sync';});await W(500);
 await pg.click('.sb-hold-card .sb-hold-del');await sync();ok(live('forms')===7&&await J(()=>!SB_HOLD),'approved on the sync page: deleted on the server',live('forms'));
 ok(!errs.length,'no page errors '+errs.join('|'));await b.close();app.close();})().catch(e=>{console.error(e);process.exit(1);});
