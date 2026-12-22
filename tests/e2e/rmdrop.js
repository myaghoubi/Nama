const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const {DatabaseSync}=require('node:sqlite');
const ROOT=process.env.ROOT||require('path').resolve(__dirname,'../..');
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.css':'text/css','.html':'text/html'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const db=new DatabaseSync(':memory:');const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
app.listen(0,async()=>{const b=await chromium.launch(),p=await b.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.exposeFunction('sqlCall',(sql,params)=>{try{const st=db.prepare(sql);if(/^\s*(select|pragma)/i.test(sql))return {rows:st.all(...params.map(x=>x===true?1:x===false?0:x))};const r=st.run(...params.map(x=>x===true?1:x===false?0:x));return {rows:[],changes:Number(r.changes)};}catch(e){return {err:e.message};}});
 await p.goto('http://127.0.0.1:'+app.address().port+'/');await p.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});});await p.reload();await p.waitForTimeout(500);
 const tbls=()=>db.prepare("select name from sqlite_master where type='table' and name like 'frm_%' order by name").all().map(x=>x.name);
 await p.evaluate(async()=>{window.__d={dialect:'sqlite',call:async(s,pr)=>{const r=await window.sqlCall(s,pr||[]);if(r.err)throw new Error(r.err);return r;}};await dbInit(__d);
   const F=(id)=>({coll:'forms',id,data:{id,title:id,fields:[{id:'a',label:'نام',type:'text'}]},deleted:false});
   const R=(f,r)=>({coll:'records',id:f+'/'+r,data:{formId:f,rec:{id:r,data:{a:'x'}}},deleted:false});
   const w=await dbWriteItems(__d,[F('fa1'),F('fb2'),F('fc3'),R('fa1','r1'),R('fb2','r1'),R('fc3','r1')]);if(w.length)throw new Error(w.join());});
 ok(tbls().join()==='frm_fa1,frm_fb2,frm_fc3','three form tables created');
 // single delete: records + form in one batch (form first in array to test ordering)
 let w=await p.evaluate(()=>dbWriteItems(__d,[{coll:'forms',id:'fa1',data:null,deleted:true},{coll:'records',id:'fa1/r1',data:null,deleted:true}]));
 ok(w.length===0,'no warnings '+JSON.stringify(w));ok(tbls().join()==='frm_fb2,frm_fc3','single delete drops its table');
 ok(db.prepare("select count(*) n from fb_form_cols where form_id='fa1'").get().n===0,'column map removed');
 // bulk delete
 w=await p.evaluate(()=>dbWriteItems(__d,['fb2','fc3'].flatMap(f=>[{coll:'records',id:f+'/r1',data:null,deleted:true},{coll:'forms',id:f,data:null,deleted:true}])));
 ok(w.length===0&&tbls().length===0,'bulk delete drops both tables');
 // orphan cleanup on init: simulate a deleted form whose table remained
 db.exec("create table frm_old1 (rec_id text primary key)");db.prepare("insert into fb_form_cols(form_id,field_id,col_name,label,col_type,ord) values ('old1','a','x','x','text',0)").run();
 db.prepare("insert into fb_items(coll,id,data,deleted,updated_at) values ('forms','old1','null',1,'2026')").run();
 db.exec("create table frm_live (rec_id text primary key)");db.prepare("insert into fb_form_cols(form_id,field_id,col_name,label,col_type,ord) values ('live','a','x','x','text',0)").run();
 db.prepare("insert into fb_items(coll,id,data,deleted,updated_at) values ('forms','live','{}',0,'2026')").run();
 await p.evaluate(()=>dbInit(__d));ok(tbls().join()==='frm_live','dbInit removes leftover table of deleted form only');
 // re-created form after delete gets table again
 await p.evaluate(()=>dbWriteItems(__d,[{coll:'forms',id:'fa1',data:{id:'fa1',title:'x',fields:[{id:'a',label:'نام',type:'text'}]},deleted:false}]));ok(tbls().includes('frm_fa1'),'restored form recreates table');
 console.log('errs',errs);await b.close();app.close();});
