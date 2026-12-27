// 1.112.0: بارکد عضویت ماندگار و حذف دستگاه (supabase/orgs.sql) روی PostgreSQL واقعی — مهلت، سقف، مدیر/فعال خودکار، دسترسی‌ها، تعویض کلید
const fs=require('fs'),os=require('os'),path=require('path'),{execSync,spawnSync}=require('child_process');
const SRC=path.resolve(__dirname,'../..'),ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
let vs=[];try{vs=fs.readdirSync('/usr/lib/postgresql').map(Number).sort((a,b)=>b-a);}catch{}
const bin=vs.map(v=>`/usr/lib/postgresql/${v}/bin`).find(d=>fs.existsSync(d+'/postgres'));
if(!bin){console.log('SKIP PostgreSQL نیست');if(process.env.DBM_REQUIRE_PG)process.exitCode=1;}
else{
 const TMP=fs.mkdtempSync(path.join(os.tmpdir(),'inv-')),dir=path.join(TMP,'pg'),port=24000+Math.floor(Math.random()*900),root=process.getuid&&process.getuid()===0;fs.mkdirSync(dir);
 const as=c=>root?`su postgres -s /bin/sh -c ${JSON.stringify(c)}`:c;if(root){fs.chmodSync(TMP,0o755);execSync(`chown -R postgres ${dir}`);}
 execSync(as(`${bin}/initdb -D ${dir}/data -A trust -U postgres -E UTF8 --locale=C.UTF-8`),{stdio:'ignore'});
 execSync(as(`${bin}/pg_ctl -D ${dir}/data -o "-p ${port} -k ${dir} -c listen_addresses=127.0.0.1 -c fsync=off" -l ${dir}/log -w start`),{stdio:'ignore'});
 const run=s=>{const r=spawnSync('psql',['-h','127.0.0.1','-p',port,'-U','postgres','-v','ON_ERROR_STOP=1','-Atq','-f','-'],{input:s,encoding:'utf8'});if(r.status)throw new Error(r.stderr.trim());return r.stdout.trim();};
 // فراخوانی مانند PostgREST: نقش و ادعاهای JWT
 const rpc=(who,sql)=>{const c=who==='anon'?null:{email:who+'@x.org',role:'authenticated',app_metadata:who==='boss'?{fb_super:true}:{}};
   const t=run(`begin;select set_config('request.jwt.claims',${c?"'"+JSON.stringify(c)+"'":"'{}'"},true) is null;set local role ${c?'authenticated':'anon'};select ${sql};commit;`).split('\n').pop();try{return JSON.parse(t);}catch{return t;}};
 const err=(who,sql)=>{try{rpc(who,sql);return '';}catch(e){return e.message;}};
 try{
  run(fs.readFileSync(path.join(SRC,'gateway/main/shim.sql'),'utf8'));
  for(const f of ['schema','security','files','instances','public_links','orgs','org_items'])run(fs.readFileSync(path.join(SRC,`supabase/${f}.sql`),'utf8'));
  run(fs.readFileSync(path.join(SRC,'supabase/orgs.sql'),'utf8'));ok(true,'orgs.sql installs and is safe to re-run');
  rpc('boss',"public.fb_org_upsert('acme','آکمه')");rpc('boss',"public.fb_org_upsert('beta','بتا')");rpc('boss',"public.fb_org_admin_set('acme','ali@x.org',true)");
  const mk=(w,a)=>rpc(w,`public.fb_org_invite_new('acme',${a})`),en=(v,n,o='acme')=>rpc('anon',`public.fb_org_enroll_inv('${o}','${v.id}','${v.s}','${n}')`);
  const v=mk('ali',"'انبار',null,null,false,false");ok(v.expires_at===null&&v.max_uses===null&&/^[0-9a-f]{64}$/.test(v.s),'org admin makes a barcode without time or count limit');
  const d1=en(v,'اول'),d2=en(v,'دوم'),d3=en(v,'سوم');ok(d1.admin===true&&d2.admin===false&&d3.admin===false&&d1.token&&d2.org.id==='acme','devices enrol repeatedly; only the first device of the org is an admin device');
  const L=rpc('ali',"public.fb_org_devices_list('acme')");ok(L.length===3&&L.every(x=>x.via==='انبار'&&!x.activated_at),'device list shows the barcode used; no auto activation');
  {const u=mk('ali',"'',null,null,false,false"),du=en(u,'بی‌نام'),q0=rpc('boss',"public.fb_org_qr('acme')"),dq=rpc('anon',`public.fb_org_enroll('acme',${q0.t},'${q0.s}','چرخان')`),rs=x=>rpc('anon',`public.fb_org_resolve('${x.device}','${x.token}')`).inv;
   ok(rs(d1)===true&&rs(du)===true&&rs(dq)===false,'fb_org_resolve tells which devices joined with a lasting barcode (also an unnamed one)');for(const x of [du,dq])run(`delete from public.fb_org_devices where id='${x.device}';`);run(`delete from public.fb_org_invites where id='${u.id}';`);}
  const D1=`'${d1.device}','${d1.token}'`,D2=`'${d2.device}','${d2.token}'`;
  const a=mk('ali',"'مدیران',60,2,true,false"),e1=en(a,'م۱'),e2=en(a,'م۲'),e3=en(a,'م۳');ok(e1.admin&&e2.admin&&e3.error==='limit','auto-admin barcode; the third device is refused (max 2)');
  ok(Math.abs(Date.parse(a.expires_at)-Date.now()-36e5)<60000,'validity in minutes');
  run(`update public.fb_org_invites set expires_at=now()-interval '1 minute' where id='${a.id}';`);run(`update public.fb_org_invites set max_uses=null where id='${a.id}';`);ok(en(a,'x').error==='expired','expired barcode refused');
  ok(/only super admin/.test(err('ali',"public.fb_org_invite_new('acme','x',null,null,true,true)"))&&/only super admin/.test(err('anon',`public.fb_org_invite_new_dev(${D1},'x',null,null,true,true)`)),'org admin (account or device) cannot make an auto-activating barcode');
  const s=mk('boss',"'فعال',null,null,false,true"),f=en(s,'فعال۱');ok(s.admin===true&&f.admin===true&&rpc('anon',`public.fb_org_lic_dev('${f.device}','${f.token}')`).dev.act===true,'super admin barcode: new device is admin and activated');
  const sv=rpc('ali',"public.fb_org_invites('acme')").find(x=>x.id===s.id),bv=rpc('boss',"public.fb_org_invites('acme')").find(x=>x.id===s.id);ok(sv&&sv.s===null&&bv.s===s.s,'signature of an activating barcode is shown only to the super admin');
  ok(en({...v,s:'0'.repeat(64)},'x').error==='invalid'&&en(v,'x','beta').error==='invalid','forged signature or another org refused');
  const w=rpc('anon',`public.fb_org_invite_new_dev(${D1},'از دستگاه',1440,1,false,false)`);ok(en(w,'z').device&&rpc('anon',`public.fb_org_invites_dev(${D1})`).length===4,'admin device manages barcodes without an account');
  ok(/not admin device/.test(err('anon',`public.fb_org_invites_dev(${D2})`))&&/not org admin/.test(err('ali',"public.fb_org_invites('beta')"))&&/permission denied/.test(err('anon',"public.fb_org_invites('acme')"))&&/permission denied/.test(err('ali','count(*) from public.fb_org_invites')),'other devices, other orgs and direct table access are refused');
  rpc('anon',`public.fb_org_device_del_dev(${D1},'${d3.device}')`);ok(rpc('anon',`public.fb_org_resolve('${d3.device}','${d3.token}')`).error==='invalid'&&!rpc('ali',"public.fb_org_devices_list('acme')").some(x=>x.id===d3.device),'deleted device disappears and its credential stops working');
  ok(/not org admin/.test(err('ali',`public.fb_org_device_del('beta','${d1.device}')`)),'cannot delete through another org');
  rpc('ali',`public.fb_org_invite_del('acme','${w.id}')`);ok(en(w,'q').error==='invalid','deleted barcode stops working');
  rpc('ali',"public.fb_org_rotate('acme')");ok(en(v,'q').error==='invalid','rotating the org key voids printed barcodes');const v2=rpc('ali',"public.fb_org_invites('acme')").find(x=>x.id===v.id);ok(v2.s!==v.s&&en(v2,'q').device,'the same barcode shown again works with the new key');
  rpc('boss',"public.fb_org_upsert('acme','آکمه','suspended')");ok(en(v2,'q').error==='suspended','suspended org accepts no device');
  const qr=()=>rpc('boss',"public.fb_org_qr('beta')"),q=qr();ok(rpc('anon',`public.fb_org_enroll('beta',${q.t},'${q.s}','قدیمی')`).device,'the rotating 10-minute barcode still works');
 }catch(e){ok(false,e.message);}finally{try{execSync(as(`${bin}/pg_ctl -D ${dir}/data -m immediate stop`),{stdio:'ignore'});}catch{}}
}
