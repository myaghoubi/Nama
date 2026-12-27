// 1.128.0: نگهبان SQL (gateway/sqlguard.mjs): همهٔ دستورهایی که برنامه در پنج گویش می‌سازد پذیرفته و هر SQL دیگر رد می‌شود؛ دروازه، ربات و Worker
const http=require('http'),fs=require('fs'),os=require('os'),path=require('path'),crypto=require('crypto'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SRC=path.resolve(__dirname,'../..'),TMP=fs.mkdtempSync(path.join(os.tmpdir(),'sg-'));
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
const listen=s=>new Promise(r=>s.listen(0,'127.0.0.1',()=>r(s.address().port))),sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const app=http.createServer((q,r)=>{const u=new URL(q.url,'http://x');if(u.pathname==='/auth/v1/user'){r.writeHead(200,{'content-type':'application/json'});return r.end(JSON.stringify({id:'a',app_metadata:{fb_role:'admin'}}));}
  let p=decodeURIComponent(u.pathname);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
(async()=>{
 const {checkSql}=await import(path.join(SRC,'gateway/sqlguard.mjs')),BOT=require(path.join(SRC,'bot/nama-bot.js')),base=`http://127.0.0.1:${await listen(app)}`;
 // ---- دستورهای واقعی برنامه، با درایور ضبط‌کننده برای هر گویش
 const br=await chromium.launch(),pg=await br.newPage(),errs=[];pg.on('pageerror',e=>errs.push(String(e)));await pg.route(/supabase\.co|googleapis/,r=>r.abort());await pg.goto(base+'/');await pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY);
 for(const dia of ['pg','sqlite','mysql','mssql','oracle']){
  const L=await pg.evaluate(async dia=>{
   const log=[],cols=new Map();let upd=1,noSys=true;
   const d={dialect:dia,async call(sql,p){log.push([sql,p]);const s=sql.replace(/[`"\[\]]/g,'');
     if(/SELECT sys FROM/.test(s)&&noSys){noSys=false;throw new Error('no column');}
     if(/^INSERT INTO fb_form_cols/.test(s)){const k=p[0];cols.set(k,[...(cols.get(k)||[]),{form_id:p[0],field_id:p[1],col_name:p[2],label:p[3],col_type:p[4],ord:p[5]}]);return {rows:[],changes:1};}
     if(/^SELECT DISTINCT form_id/.test(s))return {rows:[{form_id:'dead'}]};
     if(/FROM fb_form_cols WHERE form_id = \?/.test(s)&&/^SELECT/.test(s))return {rows:(cols.get(p[0])||[]).map(x=>({...x}))};
     if(/^DELETE FROM fb_form_cols WHERE form_id = \? AND/.test(s)){cols.set(p[0],(cols.get(p[0])||[]).filter(x=>x.field_id!==p[1]));return {rows:[],changes:1};}
     if(/^SELECT id, data FROM fb_items WHERE coll = 'records'/.test(s))return {rows:[{id:'F-1/r1',data:JSON.stringify({rec:{id:'r1',data:{a:'x'}}})}]};
     if(/COUNT|AS n|AS x/.test(s))return {rows:[{n:0,x:1}]};
     if(/^UPDATE/.test(s))return {rows:[],changes:(upd=1-upd)};return {rows:[],changes:1};}};
   await dbInit(d);await orgDbApplyFns(d).catch(()=>{});await orgDbSeedUsers(d);
   const T=[null,{t:'str',n:80},{t:'str',n:300},{t:'int'},{t:'big'},{t:'dec',n:10,s:2},{t:'float'},{t:'bool'},{t:'date'},{t:'dt'},{t:'time'},{t:'json'},{t:'text'}],types=['text','number','money','boolean','date','file','checkboxes','subform','signature','time'];
   const fields=[];T.forEach((t,i)=>fields.push({id:'t'+i,label:`نوع "${i}" it's? [x] \`y\` \\ (${i})`,type:'text',...(t?{dbt:t}:{}),idx:true}));types.forEach((t,i)=>fields.push({id:'y'+i,label:t+' ٪؛--/*',type:t,uniq:i===0}));fields[0].key=fields[3].key=true;
   const f={id:'F-1',title:'ف',fields},rec={id:'r1',createdAt:Date.now(),data:Object.fromEntries(fields.map((x,i)=>[x.id,['y1','t3','t4','t5','t6'].includes(x.id)?i:x.id==='y3'?true:x.dbt&&['date','dt'].includes(x.dbt.t)?'1403-02-03':"a'b"]))};
   const W=async a=>{const w=await dbWriteItems(d,a);if(w.length)throw new Error(w.join('|'));};
   await W([{coll:'forms',id:f.id,data:f},{coll:'records',id:'F-1/r1',data:{formId:f.id,rec}}]);
   f.fields[1].label="نام تازه 'q'";f.fields[2].dbt={t:'str',n:90};delete f.fields[4].idx;f.fields.splice(5,1);await W([{coll:'forms',id:f.id,data:f}]);
   await dbReadAll(d,'');await dbStats(d);
   await W([{coll:'records',id:'F-1/r1',deleted:true},{coll:'forms',id:f.id,deleted:true}]);
   return log;
  },dia);
  const ty=dia==='pg'?'postgres':dia,bad=L.map(([s,p])=>[checkSql(ty,s,JSON.parse(JSON.stringify(p||[])),sha),s]).filter(x=>x[0]);
  const forms=new Set(L.map(([s])=>s.trim().split(/\s+/).slice(0,2).join(' ').replace(/[^\w ].*/,'').toLowerCase()));
  ok(L.length>80&&!bad.length,`${dia}: ${L.length} دستور برنامه پذیرفته شد (${[...forms].join('، ')}) `+bad.slice(0,3).map(x=>x[0]+' ← '+x[1].slice(0,260)).join('\n   '));
 }
 // پیوست‌ها، ورود و کشیدن داده و ثبت‌نام
 const src=['js/15-sync.js','js/16-orgdb.js','js/24-profile.js'].map(f=>fs.readFileSync(path.join(SRC,f),'utf8')).join('\n'),lits=[...src.matchAll(/qs\(d,(['"])((?:(?!\1).)*\{fb_(?:(?!\1).)*)\1\)(\+pg\.sql)?/g)].map(m=>[m[2],m[3]]);let n=0;const no=[];
 for(const [ty,q] of [['postgres',s=>`"${s}"`],['mysql',s=>'`'+s+'`'],['mssql',s=>`[${s}]`]])for(const [t,page] of lits){const s=t.replace(/\{([^}]+)\}/g,(_,x)=>q(x))+(page?ty==='mssql'?' OFFSET ? ROWS FETCH NEXT ? ROWS ONLY':' LIMIT ? OFFSET ?':'');const w=checkSql(ty,s,Array((s.match(/\?/g)||[]).length).fill('x'),sha);n++;if(w)no.push(w+' ← '+s);}
 ok(n>50&&!no.length,`همهٔ ${n} دستور ثابت در کد برنامه `+no.slice(0,3).join('\n   '));
 for(const ty of ['postgres','mysql','mssql','oracle','sqlite']){const d={dialect:ty==='postgres'?'pg':ty},s=await pg.evaluate(d=>qs(d,`CREATE TABLE {fb_files} ({id} ${dVc(d,300)} NOT NULL, {part} ${dI32(d)} NOT NULL, {parts} ${dI32(d)} NOT NULL, {name} ${dVc(d,500)}, {type} ${dVc(d,200)}, {size} ${dBig(d)}, {data} ${dTxt(d)}, {updated_at} ${dVc(d,30)} NOT NULL, PRIMARY KEY ({id}, {part}))`),d);if(checkSql(ty,s,[],sha))ok(false,ty+' fb_files '+checkSql(ty,s,[],sha));}
 ok(!checkSql('postgres','SELECT public.fb_signup_multi(?::jsonb, ?::jsonb) AS r',['[]','{}'],sha),'ثبت‌نام نقش‌محور');
 const pgFns=await pg.evaluate(()=>ORG_FN_SQL);ok(pgFns.every(s=>!checkSql('postgres',s,[],sha))&&!!checkSql('postgres',pgFns[0].replace('v_active := false','v_active := true'),[],sha)&&!!checkSql('mysql',pgFns[0],[],sha),'توابع سرور فقط با متن دقیق');
 // ---- دستورهای غیرمجاز
 const X=[['postgres','DROP TABLE "fb_items"'],['postgres','DROP TABLE "users"'],['postgres','DELETE FROM "fb_items" WHERE "coll" = ? AND "id" = ?',['a','b']],['postgres','DELETE FROM "frm_x"'],['postgres','DELETE FROM "frm_x" WHERE "rec_id" LIKE ?',['%']],
  ['postgres','UPDATE "fb_items" SET "data" = ? WHERE "coll" = ?',['x','users']],['postgres','UPDATE "fb_items" SET "data" = ?',['x']],['postgres','SELECT * FROM "pg_shadow"'],['postgres','SELECT * FROM pg_shadow'],['postgres','SELECT * FROM fb_items'],
  ['postgres','SELECT "id" FROM "fb_items"; DROP TABLE "x"'],['postgres','SELECT "id" FROM "fb_items" -- x'],['postgres','SELECT "id" FROM "fb_items" /* x */'],['postgres','SELECT "id" FROM "fb_items" UNION SELECT "passwd" FROM "pg_shadow"'],
  ['postgres','SELECT "id", pg_read_file(\'/etc/passwd\') FROM "fb_items"'],['postgres',"COPY \"fb_items\" TO PROGRAM 'id'"],['postgres','CREATE TABLE "evil" ("a" text)'],['postgres','ALTER TABLE "fb_items" RENAME COLUMN "data" TO "x"'],['postgres','ALTER TABLE "fb_items" ADD COLUMN "zz" text'],
  ['postgres','SELECT "id" FROM "fb_items" WHERE "id" = ?',[]],['postgres','SELECT "id" FROM "fb_items" WHERE "id" IN (SELECT "id" FROM "secret" WHERE "id" = ?)',['a']],['postgres','DROP INDEX "users_pkey"'],['postgres',"SELECT \"id\" FROM \"fb_items\" WHERE \"id\" = 'a\\'"],['postgres','SELECT "id FROM "fb_items"'],['postgres','grant all on all tables in schema public to public'],['postgres','WITH "a" AS (SELECT 1) SELECT * FROM "a"'],['postgres','SELECT 1 AS x; SELECT 2'],['postgres','SELECT `id` FROM `fb_items`'],
  ['mysql','SELECT "id" FROM "fb_items"'],['mysql','SELECT `id` FROM `fb_items` WHERE `id` = ?',[{id:1}]],['mysql','SELECT `id` FROM `fb_items` WHERE `id` IN (?)',[['a']]],['mysql','UPDATE `frm_x` SET `a?` = ? WHERE `rec_id` = ?',['` = 1 -- ','x','y']],['mysql','SELECT `a` FROM `mysql`.`user`'],['mysql','SELECT * FROM `fb_items` INTO OUTFILE \'/tmp/x\''],
  ['mssql',"EXEC xp_cmdshell 'dir'"],['mssql',"EXEC sp_rename 'fb_items.data', 'x', 'COLUMN'"],['mssql',"EXEC sp_rename 'frm_x.a', 'b', 'OBJECT'"],['mssql','SELECT [id] FROM [master..syslogins]'],['oracle','SELECT "id" FROM "SYS"."USER$"'],['sqlite',"ATTACH DATABASE 'x' AS y"],['sqlite','PRAGMA writable_schema=1'],['sqlite','SELECT sql FROM sqlite_master'],['sqlite',''],['sqlite',null]];
 const leak=X.filter(([t,s,p])=>!checkSql(t,s,p||[],sha));ok(!leak.length,`${X.length} دستور غیرمجاز رد شد `+JSON.stringify(leak));
 const t0=Date.now();checkSql('postgres','SELECT "a"'+',"a"'.repeat(60000)+' FROM "x" x',[],sha);checkSql('postgres','CREATE TABLE "frm_x" ('+'"a" double precision not null,'.repeat(9000)+')',[],sha);ok(Date.now()-t0<1500,'دستور بلند ساختگی سرور را درگیر نمی‌کند '+(Date.now()-t0)+' ms');
 // ---- دروازه و ربات روی HTTP
 const {createGateway}=await import(path.join(SRC,'gateway/server.mjs')),cw=console.warn;let warned=0;console.warn=()=>{warned++;};
 const mkG=(m,i)=>createGateway({GATEWAY_SECRET:'s',SUPABASE_URL:base,SUPABASE_ANON_KEY:'k',ALLOW_SQLITE:'1',DATA_DIR:path.join(TMP,'g'+i),...(m?{GATEWAY_SQL:m}:{})}),mkB=(m,i)=>BOT.createGateway({sb:{url:base,key:'k',proxy:''},gateway:{secret:'0123456789abcdef',dataDir:path.join(TMP,'b'+i),allowSqlite:true,allowedDbHosts:[],anonKey:'k',sql:m||'strict',push:{enabled:true,heartbeatSec:25,debounceMs:250,maxClients:50},tls:{}}},()=>({}));
 for(const [nm,mk] of [['دروازه',mkG],['ربات',mkB]])for(const [i,m] of ['','warn','off'].entries()){
  const url=`http://127.0.0.1:${await listen(mk(m,i))}`,post=async(p,b,h)=>{const r=await fetch(url+p,{method:'POST',headers:{'content-type':'application/json',...h},body:JSON.stringify(b)});return {s:r.status,j:await r.json()};};
  const g=(await post('/register',{type:'sqlite',conn:'sqlite:///a.db'},{authorization:'Bearer x'})).j,q=(sql,params=[])=>post('/sql',{instance:g.instance,sql,params},{'x-key':g.key});
  const a=await q('SELECT 1 AS x'),b=await q('CREATE TABLE "evil" ("a" text)'),c=await q('SELECT name FROM sqlite_master'),h=await(await fetch(url+'/health')).json();
  ok(a.s===200&&h.sql===(m||'strict')&&(m?b.s===200&&c.j.rows.some(r=>r.name==='evil'):b.s===403&&c.s===403&&/مجاز نیست|not allowed/.test(b.j.error)),`${nm} (${m||'پیش‌فرض'}): ${b.s} ${b.j.error||''}`);
 }console.warn=cw;ok(warned>0,'رد شدن در کنسول دروازه ثبت می‌شود');
 ok(!errs.length,'بدون خطای صفحه '+errs.slice(0,2));await br.close();process.exit(process.exitCode||0);
})().catch(e=>{console.error('FAIL',e);process.exit(1);});
