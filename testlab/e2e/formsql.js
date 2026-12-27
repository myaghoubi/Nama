// 1.110.0: supabase/form_tables.sql روی PostgreSQL واقعی — نوع دلخواه ستون، شاخص کلید/یکتا/شاخص، ارتقای پایگاه نسخهٔ قبل، هم‌خوانی با تبدیل سمت برنامه
const fs=require('fs'),os=require('os'),path=require('path'),{execSync,spawnSync}=require('child_process');
const SRC=path.resolve(__dirname,'../..'),ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
let vs=[];try{vs=fs.readdirSync('/usr/lib/postgresql').map(Number).sort((a,b)=>b-a);}catch{}
const bin=vs.map(v=>`/usr/lib/postgresql/${v}/bin`).find(d=>fs.existsSync(d+'/postgres'));
if(!bin){console.log('SKIP PostgreSQL نیست');if(process.env.DBM_REQUIRE_PG)process.exitCode=1;}
else{
 const TMP=fs.mkdtempSync(path.join(os.tmpdir(),'fsq-')),dir=path.join(TMP,'pg'),port=23000+Math.floor(Math.random()*900),root=process.getuid&&process.getuid()===0;fs.mkdirSync(dir);
 const as=c=>root?`su postgres -s /bin/sh -c ${JSON.stringify(c)}`:c;if(root){fs.chmodSync(TMP,0o755);execSync(`chown -R postgres ${dir}`);}
 execSync(as(`${bin}/initdb -D ${dir}/data -A trust -U postgres -E UTF8 --locale=C.UTF-8`),{stdio:'ignore'});
 execSync(as(`${bin}/pg_ctl -D ${dir}/data -o "-p ${port} -k ${dir} -c listen_addresses=127.0.0.1 -c fsync=off" -l ${dir}/log -w start`),{stdio:'ignore'});
 const run=s=>{const r=spawnSync('psql',['-h','127.0.0.1','-p',port,'-U','postgres','-v','ON_ERROR_STOP=1','-Atq','-f','-'],{input:s,encoding:'utf8'});if(r.status)throw new Error(r.stderr);if(/WARNING/.test(r.stderr))console.log(r.stderr);return r.stdout.trim();};
 const lit=o=>"'"+JSON.stringify(o).replace(/'/g,"''")+"'";
 const put=(c,id,o)=>run(`insert into public.fb_items values('${c}','${id}',${lit(o)}::jsonb,false,now()) on conflict (coll,id) do update set data=excluded.data,deleted=false;`);
 const row=id=>{const s=run(`select row_to_json(t) from public.frm_f1 t where rec_id='${id}';`);return s?JSON.parse(s):null;};
 try{
  run(`create role anon; create role authenticated; create table public.fb_items(coll text,id text,data jsonb,deleted boolean default false,updated_at timestamptz default now(),primary key(coll,id));`);
  const sql=fs.readFileSync(path.join(SRC,'supabase/form_tables.sql'),'utf8');run(sql);
  const f={id:'f1',title:'فرم',fields:[{id:'k1',label:'کد',type:'text',key:true},{id:'k2',label:'سال',type:'number',key:true},{id:'u',label:'ایمیل',type:'email',uniq:true},{id:'i',label:'مبلغ',type:'money',idx:true},{id:'j',label:'تاریخ',type:'jdate'},{id:'h',label:'ساعت',type:'time'},{id:'n',label:'شماره',type:'text'}]};
  // پایگاه نسخهٔ قبل: نوع خودکار
  const old=JSON.parse(JSON.stringify(f));old.fields.forEach(x=>{delete x.key;delete x.uniq;delete x.idx;});put('forms','f1',old);
  put('records','f1/a',{rec:{id:'a',createdAt:1,data:{k1:"it's ABC",k2:1403,u:'a@b.c',i:1234.567,j:'1403-01-01',h:'14:30',n:'۱۲۳۴'}}});
  ok(row('a')['مبلغ']===1234.567&&row('a')['تاریخ']==='1403-01-01','automatic types as before');
  const ix=()=>run("select string_agg(indexdef,' | ' order by indexdef) from pg_indexes where tablename='frm_f1' and indexname like 'ix_%';");
  ok(ix()==='','no index by default');
  put('forms','f1',f);ok((ix().match(/CREATE INDEX/g)||[]).length===3&&/\("?کد"?, "?سال"?\)/.test(ix()),'composite key, unique and index fields get indexes: '+ix());
  Object.assign(f.fields[0],{dbt:{t:'str',n:4}});f.fields[1].dbt={t:'int'};f.fields[3].dbt={t:'dec',n:10,s:1};f.fields[4].dbt={t:'date'};f.fields[5].dbt={t:'time'};f.fields[6].dbt={t:'big'};
  put('forms','f1',f);let r=row('a');
  ok(r['کد']==="it's"&&r['سال']===1403&&r['مبلغ']===1234.6&&r['تاریخ']==='2024-03-20'&&r['ساعت']==='14:30:00'&&r['شماره']===1234,'custom types: existing rows converted '+JSON.stringify(r));
  ok((ix().match(/CREATE INDEX/g)||[]).length===3&&!/_old_/.test(ix()),'indexes rebuilt on the new columns');
  ok(run("select string_agg(col_type,',' order by ord) from public.fb_form_cols where form_id='f1';")==='varchar(4),integer,text,numeric(10,1),date,time,bigint','column map stores the types');
  put('records','f1/b',{rec:{id:'b',createdAt:1,data:{k1:'x',k2:9e12,i:1e12,j:'1403-13-40',h:'99:99',n:'abc'}}});r=row('b');
  ok(r&&['سال','مبلغ','تاریخ','ساعت','شماره'].every(k=>r[k]===null),'incompatible values become null; the row is kept');
  put('records','f1/c',{rec:{id:'c',createdAt:1,data:{k1:"it's",k2:1403,u:'a@b.c'}}});ok(row('c'),'a duplicate arriving from another device keeps its row (index is not UNIQUE)');
  // تبدیل تاریخ: هم‌خوانی با تقویم برنامه برای همهٔ سال‌های ۱۳۰۰ تا ۱۴۵۰
  const src=fs.readFileSync(path.join(SRC,'js/01-core.js'),'utf8');const J=new Function(src.slice(src.indexOf('const J=(()=>{'),src.indexOf('})();',src.indexOf('const J=(()=>{'))+5)+';return J;')();
  const D=[];for(let y=1300;y<=1450;y++)for(const [m,d] of [[1,1],[6,31],[7,1],[12,29]]){const g=J.toG(y,m,d);D.push([`${y}-${m}-${d}`,`${g.gy}-${String(g.gm).padStart(2,'0')}-${String(g.gd).padStart(2,'0')}`]);}
  const bad=run(`select count(*) from (values ${D.map(x=>`('${x[0]}','${x[1]}')`).join(',')}) v(a,b) where public.fb_ts(a)::date::text<>b;`);ok(bad==='0',`Jalali conversion matches the app for ${D.length} dates (mismatch ${bad})`);
  delete f.fields[0].key;delete f.fields[1].key;delete f.fields[2].uniq;delete f.fields[3].idx;put('forms','f1',f);ok(ix()==='','removing the options drops the indexes');
  run(sql);ok(row('a')['شماره']===1234,'re-running the file is safe');
  run(`update public.fb_items set deleted=true where coll='forms';`);ok(run("select count(*) from public.fb_form_cols;")==='0','deleting the form clears its map');
 }catch(e){ok(false,e.message);}finally{try{execSync(as(`${bin}/pg_ctl -D ${dir}/data -m immediate stop`),{stdio:'ignore'});}catch{}}
}
