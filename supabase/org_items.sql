-- چندسازمانی — داده‌های سازمان‌هایی که «پایگاه مشترک» (db.kind='shared') دارند، در پایگاه اصلی و جدا از fb_items (سازمان پیش‌فرض).
-- پس از orgs.sql اجرا شود. هر ردیف ستون org دارد و RLS آن را به اعضای همان سازمان محدود می‌کند.
-- عضو سازمان: حساب Supabase (ایمیل) که مدیر سازمان در fb_org_members ثبت کرده است؛ نقش‌ها از تعریف نقش‌های همان سازمان (coll='roles').
-- مدیر سازمان (fb_org_admins) و مدیر کل (fb_super) همهٔ دسترسی‌ها را دارند.

create table if not exists public.fb_org_items (
  org        text        not null references public.fb_orgs(id) on delete cascade,
  coll       text        not null,
  id         text        not null,
  data       jsonb,
  deleted    boolean     not null default false,
  updated_at timestamptz not null default now(),
  primary key (org, coll, id));
create index if not exists fb_org_items_upd on public.fb_org_items (org, updated_at);
drop trigger if exists fb_touch on public.fb_org_items;
create trigger fb_touch before insert or update on public.fb_org_items for each row execute function public.fb_touch();

create table if not exists public.fb_org_members (
  org_id text not null references public.fb_orgs(id) on delete cascade,
  email  text not null,
  roles  jsonb not null default '[]'::jsonb,   -- نام نقش‌ها در همان سازمان
  admin  boolean not null default false,       -- دسترسی کامل در داده‌های سازمان
  primary key (org_id, email));
alter table public.fb_org_members enable row level security;
revoke all on public.fb_org_members from anon, authenticated;

create or replace function public.fb_jwt_email() returns text language sql stable set search_path='' as $$
  select lower(coalesce(auth.jwt()->>'email','')) $$;
-- عضویت حساب واردشده در سازمان: null = عضو نیست
create or replace function public.fb_org_me(o text) returns jsonb language sql stable security definer set search_path='' as $$
  select case
    when public.fb_is_org_admin(o) then jsonb_build_object('admin',true,'roles','[]'::jsonb,'orgAdmin',true)
    else (select jsonb_build_object('admin',m.admin,'roles',m.roles,'orgAdmin',false) from public.fb_org_members m where m.org_id=o and m.email=public.fb_jwt_email())
  end $$;
create or replace function public.fb_org_perm(o text, p text) returns boolean language sql stable security definer set search_path='' as $$
  with me as (select public.fb_org_me(o) j)
  select coalesce((select (j->>'admin')::boolean from me),false) or exists (
    select 1 from public.fb_org_items r, me
    where r.org=o and r.coll='roles' and not r.deleted and me.j is not null
      and r.data->>'name' in (select jsonb_array_elements_text(coalesce(me.j->'roles','[]'::jsonb)))
      and (coalesce(r.data->'perms','[]'::jsonb) ? p or coalesce(r.data->'perms','[]'::jsonb) ? 'settings' or coalesce(r.data->'ops'->'design'->>p,'')='true')) $$;
create or replace function public.fb_org_can_write(o text, c text) returns boolean language sql stable security definer set search_path='' as $$
  select public.fb_org_me(o) is not null and case
    when c in ('records','cases') then true
    when c in ('forms','domains') then public.fb_org_perm(o,'forms')
    when c = 'reports' then public.fb_org_perm(o,'reports') or public.fb_org_perm(o,'forms')
    when c = 'processes' then public.fb_org_perm(o,'process')
    else public.fb_org_perm(o,'users') end $$;

alter table public.fb_org_items enable row level security;
drop policy if exists fb_org_read on public.fb_org_items;
drop policy if exists fb_org_insert on public.fb_org_items;
drop policy if exists fb_org_update on public.fb_org_items;
drop policy if exists fb_org_delete on public.fb_org_items;
create policy fb_org_read   on public.fb_org_items for select to authenticated using (public.fb_org_me(org) is not null and (coll <> 'ucred' or public.fb_org_perm(org,'users')));
create policy fb_org_insert on public.fb_org_items for insert to authenticated with check (public.fb_org_can_write(org, coll));
create policy fb_org_update on public.fb_org_items for update to authenticated using (public.fb_org_can_write(org, coll)) with check (public.fb_org_can_write(org, coll));
create policy fb_org_delete on public.fb_org_items for delete to authenticated using (public.fb_org_can_write(org, coll));
revoke all on public.fb_org_items from anon;
grant select, insert, update, delete on public.fb_org_items to authenticated;

-- اعضا (مدیر سازمان)
create or replace function public.fb_org_members_list(o text) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if not public.fb_is_org_admin(o) then raise exception 'not org admin' using errcode='42501'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('email',email,'roles',roles,'admin',admin) order by email),'[]') from public.fb_org_members where org_id=o);
end $$;
create or replace function public.fb_org_member_set(o text, em text, rl jsonb, adm boolean) returns void language plpgsql volatile security definer set search_path='' as $$
begin
  if not public.fb_is_org_admin(o) then raise exception 'not org admin' using errcode='42501'; end if;
  if coalesce(trim(em),'')='' then raise exception 'email required'; end if;
  insert into public.fb_org_members(org_id,email,roles,admin) values(o,lower(trim(em)),coalesce(rl,'[]'::jsonb),coalesce(adm,false))
    on conflict(org_id,email) do update set roles=excluded.roles,admin=excluded.admin;
end $$;
create or replace function public.fb_org_member_del(o text, em text) returns void language plpgsql volatile security definer set search_path='' as $$
begin
  if not public.fb_is_org_admin(o) then raise exception 'not org admin' using errcode='42501'; end if;
  delete from public.fb_org_members where org_id=o and email=lower(trim(em));
end $$;

revoke all on function public.fb_org_me(text), public.fb_org_perm(text,text), public.fb_org_can_write(text,text),
  public.fb_org_members_list(text), public.fb_org_member_set(text,text,jsonb,boolean), public.fb_org_member_del(text,text) from public, anon, authenticated;
grant execute on function public.fb_org_me(text), public.fb_org_perm(text,text), public.fb_org_can_write(text,text),
  public.fb_org_members_list(text), public.fb_org_member_set(text,text,jsonb,boolean), public.fb_org_member_del(text,text) to authenticated;

-- فایل‌های پیوست سازمان‌های مشترک: مسیر o/<org>/<id> در همان سطل fb-files؛ فقط اعضای همان سازمان
drop policy if exists fb_files_select on storage.objects;
drop policy if exists fb_files_insert on storage.objects;
drop policy if exists fb_files_update on storage.objects;
drop policy if exists fb_files_delete on storage.objects;
create or replace function public.fb_file_ok(name text) returns boolean language sql stable security definer set search_path='' as $$
  select case when name like 'o/%' then public.fb_org_me(split_part(name,'/',2)) is not null else true end $$;
grant execute on function public.fb_file_ok(text) to authenticated;
create policy fb_files_select on storage.objects for select to authenticated using (bucket_id = 'fb-files' and public.fb_file_ok(name));
create policy fb_files_insert on storage.objects for insert to authenticated with check (bucket_id = 'fb-files' and public.fb_file_ok(name));
create policy fb_files_update on storage.objects for update to authenticated using (bucket_id = 'fb-files' and public.fb_file_ok(name)) with check (bucket_id = 'fb-files' and public.fb_file_ok(name));
create policy fb_files_delete on storage.objects for delete to authenticated using (bucket_id = 'fb-files' and public.fb_file_ok(name));

-- ===== دسترسی دستگاه‌های عضو به پایگاه مشترک با گواهی دستگاه (از نسخهٔ 0.90.0) =====
-- سازمان «پایگاه مشترک» مانند پایگاه‌دادهٔ دلخواه کار می‌کند: کاربران و همهٔ داده‌ها در fb_org_items همان سازمان؛ دستگاه عضو با گواهی
-- عضویت (fb_org_devices) می‌خواند و می‌نویسد و ورود کاربران در برنامه با کاربران همین جدول بررسی می‌شود (حساب Supabase لازم نیست).
create or replace function public.fb_org_dev_org(d uuid, tok text) returns text language sql stable security definer set search_path='' as $$
  select x.org_id from public.fb_org_devices x join public.fb_orgs o on o.id=x.org_id
  where x.id=d and x.revoked_at is null and o.status='active' and x.token_hash=encode(extensions.digest(coalesce(tok,''),'sha256'),'hex') $$;
-- fb_org_pull / fb_org_push: از 1.08.0 با نشست کاربر (بخش «ورود کاربران سازمان روی سرور» در انتهای همین فایل)
-- گزارش کوتاه پایگاه مشترک برای مدیر سازمان
create or replace function public.fb_org_shared_stats(o text) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if not public.fb_is_org_admin(o) then raise exception 'not org admin' using errcode='42501'; end if;
  return (select jsonb_build_object('users',count(*) filter (where coll='users' and not deleted),'forms',count(*) filter (where coll='forms' and not deleted),
    'records',count(*) filter (where coll='records' and not deleted),'items',count(*),'size',coalesce(sum(pg_column_size(data)),0)) from public.fb_org_items where org=o);
end $$;
revoke all on function public.fb_org_dev_org(uuid,text), public.fb_org_shared_stats(text) from public, anon, authenticated;
grant execute on function public.fb_org_shared_stats(text) to authenticated;

-- ===== ورود کاربران سازمان روی سرور و کنترل دسترسی پایگاه مشترک (از نسخهٔ 1.08.0) =====
-- پیش از این، هر دستگاه عضو فقط با گواهی دستگاه (d, tok) همهٔ fb_org_items سازمان را می‌خواند و هر چیزی را می‌نوشت و نقش‌ها
-- فقط در برنامه اعمال می‌شد؛ کاربر فنی با ابزار مرورگر می‌توانست خودش را «مدیر کل» کند. اکنون:
--  • ورود (fb_org_login) گذرواژه را روی سرور بررسی می‌کند (همان PBKDF2-SHA256 ۱۵۰هزار دور یا روش js برنامه) و نشست ۱۲ ساعته می‌دهد؛
--  • fb_org_pull / fb_org_push گواهی دستگاه + نشست کاربر می‌خواهند و نقش‌ها را در هر فراخوانی از خود پایگاه می‌خوانند
--    (کاربر غیرفعال یا نقش کم‌شده فوراً اثر دارد)؛
--  • هش/نمک گذرواژه هرگز به کلاینت داده نمی‌شود (به‌جایش hash='*'، kdf='server')؛ اگر کلاینت کاربری را بدون هش واقعی بفرستد، هش قبلی حفظ می‌شود؛
--  • کاربران و نقش‌ها را فقط دارندهٔ «مدیریت کاربران» می‌نویسد؛ طراحی‌ها (فرم، دامنه، فرایند، گزارش، …) با دسترسی مربوط؛
--    حذف رکورد/پرونده فقط با دسترسی رکورد/فرایند؛ موارد غیرمجاز رد و در پاسخ گزارش می‌شوند؛
--  • سازمانی که هنوز هیچ کاربری ندارد (راه‌اندازی): فقط «دستگاه مدیر» بدون نشست می‌نویسد/می‌خواند.

create table if not exists public.fb_org_sess (
  hash       text primary key,
  org        text not null references public.fb_orgs(id) on delete cascade,
  device     uuid not null,
  uid        text not null,
  sup        boolean not null default false,
  exp        timestamptz not null,
  created_at timestamptz not null default now());
create index if not exists fb_org_sess_org on public.fb_org_sess(org, exp);
alter table public.fb_org_sess enable row level security;
revoke all on table public.fb_org_sess from public, anon, authenticated;

create table if not exists public.fb_org_login_fail (
  org   text not null references public.fb_orgs(id) on delete cascade,
  uname text not null,
  n     int  not null default 0,
  until timestamptz,
  at    timestamptz not null default now(),
  primary key (org, uname));
alter table public.fb_org_login_fail enable row level security;
revoke all on table public.fb_org_login_fail from public, anon, authenticated;

-- همان deriveHash برنامه (js/03-shell.js): pbkdf2 ← base64(PBKDF2-HMAC-SHA256(pw, base64→salt, 150000, 32 بایت))؛ js ← ۲۰۰۰۱ بار sha256hex
create or replace function public.fb_org_kdf(pw text, salt text, kdf text) returns text language plpgsql immutable set search_path='' as $$
declare u bytea; a bit(256); k bytea := convert_to(coalesce(pw,''),'UTF8'); x text; s text := coalesce(salt,'');
begin
  if kdf='pbkdf2' then
    u := extensions.hmac(decode(s,'base64') || '\x00000001'::bytea, k, 'sha256'); a := ('x'||encode(u,'hex'))::bit(256);
    for i in 2..150000 loop u := extensions.hmac(u, k, 'sha256'); a := a # ('x'||encode(u,'hex'))::bit(256); end loop;
    x := '';
    for i in 0..31 loop x := x || lpad(to_hex(substring(a from i*8+1 for 8)::int),2,'0'); end loop;
    return encode(decode(x,'hex'),'base64');
  end if;
  x := encode(extensions.digest(convert_to(s||coalesce(pw,''),'UTF8'),'sha256'),'hex');
  for i in 1..20000 loop x := encode(extensions.digest(convert_to(x||s||coalesce(pw,''),'UTF8'),'sha256'),'hex'); end loop;
  return x;
end $$;

-- دسترسی‌های کاربر سازمان (اجتماع perms نقش‌هایش در همان سازمان)
create or replace function public.fb_org_uperms(o text, u jsonb) returns text[] language sql stable security definer set search_path='' as $$
  select coalesce(array_agg(distinct p),'{}'::text[]) from public.fb_org_items r
    cross join lateral jsonb_array_elements_text(case when jsonb_typeof(r.data->'perms')='array' then r.data->'perms' else '[]'::jsonb end) p
  where r.org=o and r.coll='roles' and not r.deleted
    and r.data->>'name' in (select jsonb_array_elements_text(case when jsonb_typeof(u->'roles')='array' then u->'roles' else '[]'::jsonb end)) $$;
create or replace function public.fb_org_has_users(o text) returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.fb_org_items where org=o and coll='users' and not deleted and data ? 'hash') $$;
-- کاربر بدون اطلاعات ورود (برای کلاینت): هش واقعی و نمک حذف و به‌جایش نشانهٔ «گذرواژه روی سرور» (hash='*', kdf='server') گذاشته می‌شود
create or replace function public.fb_org_nocred(x jsonb) returns jsonb language sql immutable set search_path='' as $$
  select case when jsonb_typeof(x)<>'object' then x
    when x ? 'hash' then (x - 'hash' - 'salt' - 'kdf') || '{"hash":"*","kdf":"server"}'::jsonb
    else x end $$;

-- زمینهٔ فراخوانی: {o, uid, adm, perms[]}؛ بدون نشست فقط در راه‌اندازی (بی‌کاربر) و فقط دستگاه مدیر
create or replace function public.fb_org_ctx(d uuid, tok text, s text) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare o text := public.fb_org_dev_org(d,tok); se public.fb_org_sess; u jsonb; p text[];
begin
  if o is null then raise exception 'device not enrolled' using errcode='42501'; end if;
  if coalesce(s,'')='' then
    if not public.fb_org_has_users(o) and public.fb_org_dev_admin(d,tok) is not null then
      return jsonb_build_object('o',o,'uid',null,'adm',true,'boot',true,'perms','{}'::text[]);
    end if;
    raise exception 'login required' using errcode='28000';
  end if;
  select * into se from public.fb_org_sess where hash=encode(extensions.digest(s,'sha256'),'hex') and org=o and device=d and exp>now();
  if se.hash is null then raise exception 'session expired' using errcode='28000'; end if;
  if se.sup then return jsonb_build_object('o',o,'uid',se.uid,'adm',true,'perms',array['forms','records','reports','users','process','settings']); end if;
  select data into u from public.fb_org_items where org=o and coll='users' and id=se.uid and not deleted;
  if u is null or coalesce(u->>'active','true')='false' then raise exception 'session expired' using errcode='28000'; end if;
  p := public.fb_org_uperms(o,u);
  return jsonb_build_object('o',o,'uid',se.uid,'adm','users'=any(p),'perms',p);
end $$;

-- ورود کاربر سازمان روی سرور
create or replace function public.fb_org_login(d uuid, tok text, un text, pw text) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare o text := public.fb_org_dev_org(d,tok); nm text := lower(trim(coalesce(un,''))); f public.fb_org_login_fail; r record; ok jsonb; tried boolean := false; st text; p text[]; n int;
begin
  if o is null then raise exception 'device not enrolled' using errcode='42501'; end if;
  if nm='' or coalesce(pw,'')='' then return jsonb_build_object('error','bad'); end if;
  if not public.fb_org_has_users(o) then return jsonb_build_object('error','nousers'); end if;
  select * into f from public.fb_org_login_fail where org=o and uname=nm;
  if f.until is not null and f.until>now() then return jsonb_build_object('error','locked','wait',ceil(extract(epoch from f.until-now()))::int); end if;
  for r in select id, data from public.fb_org_items where org=o and coll='users' and not deleted and lower(data->>'username')=nm and data ? 'hash' loop
    tried := true;
    if coalesce(r.data->>'active','true')<>'false' and public.fb_org_kdf(pw, r.data->>'salt', r.data->>'kdf') = r.data->>'hash' then ok := r.data || jsonb_build_object('id',r.id); exit; end if;
  end loop;
  if not tried then perform public.fb_org_kdf(pw,'x','js'); end if; -- زمان پاسخ برای کاربر ناموجود هم مشابه
  if ok is null then
    n := coalesce(f.n,0)+1;
    insert into public.fb_org_login_fail(org,uname,n,until,at) values(o,nm,n,case when n>=5 then now()+make_interval(secs=>30*(n-4)) end,now())
      on conflict(org,uname) do update set n=excluded.n, until=excluded.until, at=now();
    return jsonb_build_object('error','bad');
  end if;
  delete from public.fb_org_login_fail where org=o and uname=nm;
  delete from public.fb_org_sess where exp<now();
  st := encode(extensions.gen_random_bytes(32),'hex');
  insert into public.fb_org_sess(hash,org,device,uid,exp) values(encode(extensions.digest(st,'sha256'),'hex'),o,d,ok->>'id',now()+interval '12 hours');
  update public.fb_org_devices set last_seen=now() where id=d;
  p := public.fb_org_uperms(o,ok);
  return jsonb_build_object('s',st,'exp',(extract(epoch from now()+interval '12 hours')*1000)::bigint,'user',public.fb_org_nocred(ok),'admin','users'=any(p),'perms',p);
end $$;

-- مدیر کل سامانه / مدیر سازمان (حساب پایگاه اصلی) روی دستگاه عضو: نشست با دسترسی کامل
create or replace function public.fb_org_login_super(d uuid, tok text) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare o text := public.fb_org_dev_org(d,tok); st text;
begin
  if o is null then raise exception 'device not enrolled' using errcode='42501'; end if;
  if not public.fb_is_org_admin(o) then raise exception 'not org admin' using errcode='42501'; end if;
  st := encode(extensions.gen_random_bytes(32),'hex');
  insert into public.fb_org_sess(hash,org,device,uid,sup,exp) values(encode(extensions.digest(st,'sha256'),'hex'),o,d,'super:'||lower(coalesce(auth.jwt()->>'email','')),true,now()+interval '12 hours');
  return jsonb_build_object('s',st,'exp',(extract(epoch from now()+interval '12 hours')*1000)::bigint);
end $$;

create or replace function public.fb_org_logout(d uuid, tok text, s text) returns void language sql volatile security definer set search_path='' as $$
  delete from public.fb_org_sess where hash=encode(extensions.digest(coalesce(s,''),'sha256'),'hex') and device=d $$;

-- آیا پایگاه مشترک سازمان داده دارد؟ (انتقال یک‌بارهٔ داده‌های محلی پیش از ورود)
create or replace function public.fb_org_has_data(d uuid, tok text) returns boolean language plpgsql stable security definer set search_path='' as $$
declare o text := public.fb_org_dev_org(d,tok);
begin
  if o is null then raise exception 'device not enrolled' using errcode='42501'; end if;
  return exists(select 1 from public.fb_org_items where org=o);
end $$;

-- اجازهٔ نوشتن یک قلم برای کاربر غیرمدیر
create or replace function public.fb_org_may(perms text[], c text, del boolean) returns boolean language sql immutable set search_path='' as $$
  select case
    when c in ('users','roles') then false
    when c in ('records','cases') then (not del) or perms && array['records','forms','process','settings']
    when c in ('forms','domains','syscustom','sysmenus') then perms && array['forms','settings']
    when c in ('filters','cards','prints','reports') then perms && array['forms','reports','settings']
    when c = 'processes' then perms && array['process','settings']
    else 'settings'=any(perms) end $$;

drop function if exists public.fb_org_pull(uuid,text,text,int,int,text[]);
drop function if exists public.fb_org_push(uuid,text,jsonb);
create or replace function public.fb_org_pull(d uuid, tok text, s text, since text default '', off int default 0, lim int default 1000, colls text[] default null) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare c jsonb := public.fb_org_ctx(d,tok,s); o text := c->>'o'; t timestamptz;
begin
  t := case when coalesce(since,'')='' then '-infinity'::timestamptz else since::timestamptz end;
  return (select coalesce(jsonb_agg(jsonb_build_object('coll',i.coll,'id',i.id,'data',case when i.coll='users' then public.fb_org_nocred(i.data) else i.data end,'deleted',i.deleted,
      'updated_at',to_char(i.updated_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')) order by i.updated_at,i.coll,i.id),'[]'::jsonb)
    from (select * from public.fb_org_items where org=o and updated_at>=t and coll<>'ucred' and (colls is null or coll=any(colls)) order by updated_at,coll,id offset greatest(off,0) limit least(greatest(lim,1),2000)) i);
end $$;
create or replace function public.fb_org_push(d uuid, tok text, s text, items jsonb) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare c jsonb := public.fb_org_ctx(d,tok,s); o text := c->>'o'; adm boolean := (c->>'adm')::boolean;
  p text[] := array(select jsonb_array_elements_text(c->'perms')); it jsonb; dt jsonb; old jsonb; del boolean; n int := 0; den jsonb := '[]'::jsonb;
begin
  if jsonb_typeof(items)<>'array' or jsonb_array_length(items)>500 then raise exception 'bad items'; end if;
  for it in select * from jsonb_array_elements(items) loop
    if coalesce(it->>'coll','')='' or coalesce(it->>'id','')='' or length(it->>'coll')>64 or length(it->>'id')>300 then raise exception 'bad item'; end if;
    del := coalesce((it->>'deleted')::boolean,false); dt := case when del then null else it->'data' end;
    if it->>'coll'='ucred' or (it->>'coll'='users' and coalesce(dt->>'sysSuper','')='true') or not (adm or public.fb_org_may(p,it->>'coll',del)) then
      den := den || jsonb_build_array((it->>'coll')||'/'||(it->>'id')); continue;
    end if;
    if it->>'coll'='users' and dt is not null and (not (dt ? 'salt') or dt->>'hash'='*') then -- کلاینت هش واقعی ندارد ⇒ هش قبلی حفظ شود
      select data into old from public.fb_org_items where org=o and coll='users' and id=it->>'id';
      dt := dt - 'hash' - 'salt' - 'kdf';
      if old ? 'hash' then dt := dt || jsonb_build_object('hash',old->'hash','salt',old->'salt') || case when old ? 'kdf' then jsonb_build_object('kdf',old->'kdf') else '{}'::jsonb end; end if;
    end if;
    insert into public.fb_org_items(org,coll,id,data,deleted) values(o,it->>'coll',it->>'id',dt,del)
      on conflict(org,coll,id) do update set data=excluded.data,deleted=excluded.deleted;
    n := n+1;
  end loop;
  return jsonb_build_object('n',n,'denied',den);
end $$;

-- «تنظیمات برنامه» دیگر به‌خودی‌خود «مدیریت کاربران» را برای اعضای حساب‌دار (RLS) نمی‌دهد
create or replace function public.fb_org_perm(o text, p text) returns boolean language sql stable security definer set search_path='' as $$
  with me as (select public.fb_org_me(o) j)
  select coalesce((select (j->>'admin')::boolean from me),false) or exists (
    select 1 from public.fb_org_items r, me
    where r.org=o and r.coll='roles' and not r.deleted and me.j is not null
      and r.data->>'name' in (select jsonb_array_elements_text(coalesce(me.j->'roles','[]'::jsonb)))
      and (coalesce(r.data->'perms','[]'::jsonb) ? p or (p<>'users' and coalesce(r.data->'perms','[]'::jsonb) ? 'settings') or coalesce(r.data->'ops'->'design'->>p,'')='true')) $$;

revoke all on function public.fb_org_kdf(text,text,text), public.fb_org_uperms(text,jsonb), public.fb_org_has_users(text), public.fb_org_nocred(jsonb), public.fb_org_ctx(uuid,text,text),
  public.fb_org_may(text[],text,boolean), public.fb_org_login(uuid,text,text,text), public.fb_org_login_super(uuid,text), public.fb_org_logout(uuid,text,text), public.fb_org_has_data(uuid,text),
  public.fb_org_pull(uuid,text,text,text,int,int,text[]), public.fb_org_push(uuid,text,text,jsonb) from public, anon, authenticated;
grant execute on function public.fb_org_login(uuid,text,text,text), public.fb_org_logout(uuid,text,text), public.fb_org_has_data(uuid,text),
  public.fb_org_pull(uuid,text,text,text,int,int,text[]), public.fb_org_push(uuid,text,text,jsonb) to anon, authenticated;
grant execute on function public.fb_org_login_super(uuid,text) to authenticated;

-- تغییر گذرواژهٔ خود کاربر در صفحهٔ «اطلاعات پروفایل کاربر» (از 1.51.0): کاربر غیرمدیر نمی‌تواند ردیف users را بنویسد (fb_org_may)،
-- پس سرور گذرواژهٔ فعلی را با هش ذخیره‌شده می‌سنجد و فقط هش/نمک ردیف همان کاربرِ نشست را عوض می‌کند. هش تازه در کلاینت ساخته می‌شود (makeCred).
create or replace function public.fb_org_setpw(d uuid, tok text, s text, old text, h text, salt text, kdf text) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare c jsonb := public.fb_org_ctx(d,tok,s); o text := c->>'o'; u text := c->>'uid'; r jsonb;
begin
  if coalesce(u,'')='' then return jsonb_build_object('error','nouser'); end if;
  if coalesce(h,'')='' or coalesce(salt,'')='' or length(h)>200 or length(salt)>100 or coalesce(kdf,'') not in ('pbkdf2','js') then return jsonb_build_object('error','bad'); end if;
  select data into r from public.fb_org_items where org=o and coll='users' and id=u and not deleted;
  if r is null or not (r ? 'hash') then return jsonb_build_object('error','nohash'); end if;
  if public.fb_org_kdf(coalesce(old,''), r->>'salt', r->>'kdf') is distinct from r->>'hash' then return jsonb_build_object('error','wrong'); end if;
  update public.fb_org_items set data = (data - 'hash' - 'salt' - 'kdf') || jsonb_build_object('hash',h,'salt',salt,'kdf',kdf) where org=o and coll='users' and id=u;
  return jsonb_build_object('ok',true);
end $$;
revoke all on function public.fb_org_setpw(uuid,text,text,text,text,text,text) from public, anon, authenticated;
grant execute on function public.fb_org_setpw(uuid,text,text,text,text,text,text) to anon, authenticated;

-- ========== محدود کردن سرور به دامنهٔ مجاز (از 1.55.0) ==========
-- سرور فقط به درخواست‌هایی از دامنه‌های فهرست fb_origins پاسخ می‌دهد (وقتی fb_origin_cfg.enforce روشن باشد).
-- پیش‌فرض enforce خاموش است تا چیزی نشکند؛ مالک با «مجاز کردن دامنه» (بک‌دور برنامه، fb_origin_add) دامنهٔ خود را مجاز و enforce را روشن می‌کند.
-- مبدأ از هدر Origin درخواست خوانده می‌شود (مرورگر آن را جعل‌ناپذیر می‌فرستد)؛ درخواست بدون Origin (سمت‌سرور) مجاز است.
create table if not exists public.fb_origin_cfg(id int primary key default 1 check(id=1), enforce boolean not null default false);
insert into public.fb_origin_cfg(id) values(1) on conflict do nothing;
create table if not exists public.fb_origins(origin text primary key, created_at timestamptz not null default now());
alter table public.fb_origin_cfg enable row level security;
alter table public.fb_origins enable row level security;
revoke all on public.fb_origin_cfg, public.fb_origins from anon, authenticated;
insert into public.fb_origins(origin) values('https://myaghoubi.github.io') on conflict do nothing;
create or replace function public.fb_origin_cur() returns text language sql stable set search_path='' as $$
  select lower(coalesce(nullif(((nullif(current_setting('request.headers', true),'')::json)->>'origin'),''),'')) $$;
create or replace function public.fb_origin_ok() returns boolean language sql stable security definer set search_path='' as $$
  select (not (select enforce from public.fb_origin_cfg where id=1))
      or public.fb_origin_cur()=''
      or exists(select 1 from public.fb_origins where origin=public.fb_origin_cur()) $$;
-- گیت: fb_org_dev_org چوک‌پوینت ورود/pull/push/فعال‌سازی دستگاه است (همهٔ عملیات گواهی دستگاه از آن می‌گذرد)
create or replace function public.fb_org_dev_org(d uuid, tok text) returns text language sql stable security definer set search_path='' as $$
  select x.org_id from public.fb_org_devices x join public.fb_orgs o on o.id=x.org_id
  where x.id=d and x.revoked_at is null and o.status='active'
    and x.token_hash=encode(extensions.digest(coalesce(tok,''),'sha256'),'hex')
    and public.fb_origin_ok() $$;
create or replace function public.fb_org_resolve(d uuid, tok text) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare x public.fb_org_devices; r public.fb_orgs;
begin
  if not public.fb_origin_ok() then return jsonb_build_object('error','origin'); end if;
  select * into x from public.fb_org_devices where id=d;
  if x.id is null or x.token_hash<>encode(extensions.digest(coalesce(tok,''),'sha256'),'hex') then return jsonb_build_object('error','invalid'); end if;
  if x.revoked_at is not null then return jsonb_build_object('error','revoked'); end if;
  select * into r from public.fb_orgs where id=x.org_id;
  if r.status<>'active' then return jsonb_build_object('error','suspended','org',public.fb_org_pub(r)); end if;
  update public.fb_org_devices set last_seen=now() where id=d;
  return jsonb_build_object('org',public.fb_org_pub(r)||jsonb_build_object('lskin',r.lskin,'pal',r.pal),'lic',public.fb_org_lic(r.id,d),'inv',x.via is not null); -- inv: با لینک/بارکد ماندگار عضو شده (1.118.0)
end $$;
create or replace function public.fb_org_enroll(o text, t bigint, s text, dev_name text default null) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare r public.fb_orgs; tok text; did uuid; now_s bigint := extract(epoch from now())::bigint; adm boolean;
begin
  if not public.fb_origin_ok() then return jsonb_build_object('error','origin'); end if;
  select * into r from public.fb_orgs where id=o;
  if r.id is null or s is null or encode(extensions.hmac(o||'.'||t,r.secret,'sha256'),'hex')<>lower(s) then return jsonb_build_object('error','invalid'); end if;
  if now_s-t>600 or t-now_s>60 then return jsonb_build_object('error','expired'); end if;
  if r.status<>'active' then return jsonb_build_object('error','suspended'); end if;
  tok := encode(extensions.gen_random_bytes(32),'hex');
  adm := not exists(select 1 from public.fb_org_devices where org_id=o and revoked_at is null);
  insert into public.fb_org_devices(org_id,token_hash,name,last_seen,admin) values(o,encode(extensions.digest(tok,'sha256'),'hex'),left(dev_name,120),now(),adm) returning id into did;
  return jsonb_build_object('device',did,'token',tok,'admin',adm,'org',public.fb_org_pub(r));
end $$;
-- مدیریت فهرست مجاز (فقط مدیر کل سامانه)؛ گیت مبدأ روی خودِ این توابع اعمال نمی‌شود تا از هر دامنه بتوان مجاز کرد
create or replace function public.fb_origin_add(o text, enforce boolean default true) returns jsonb language plpgsql volatile security definer set search_path='' as $$
begin
  if not public.fb_is_super() then raise exception 'not super admin' using errcode='42501'; end if;
  if coalesce(trim(o),'')='' or length(o)>200 then return jsonb_build_object('error','bad'); end if;
  insert into public.fb_origins(origin) values(lower(trim(o))) on conflict do nothing;
  update public.fb_origin_cfg set enforce=coalesce(fb_origin_add.enforce,true) where id=1; -- ارجاع صریح به پارامتر (ابهام با ستون enforce)
  return jsonb_build_object('ok',true,'origins',(select coalesce(jsonb_agg(origin order by origin),'[]') from public.fb_origins),'enforce',(select c.enforce from public.fb_origin_cfg c where c.id=1));
end $$;
create or replace function public.fb_origin_del(o text) returns jsonb language plpgsql volatile security definer set search_path='' as $$
begin
  if not public.fb_is_super() then raise exception 'not super admin' using errcode='42501'; end if;
  delete from public.fb_origins where origin=lower(trim(o));
  return jsonb_build_object('ok',true,'origins',(select coalesce(jsonb_agg(origin order by origin),'[]') from public.fb_origins),'enforce',(select enforce from public.fb_origin_cfg where id=1));
end $$;
create or replace function public.fb_origin_enforce(on_ boolean) returns jsonb language plpgsql volatile security definer set search_path='' as $$
begin
  if not public.fb_is_super() then raise exception 'not super admin' using errcode='42501'; end if;
  update public.fb_origin_cfg set enforce=coalesce(on_,false) where id=1;
  return jsonb_build_object('ok',true,'origins',(select coalesce(jsonb_agg(origin order by origin),'[]') from public.fb_origins),'enforce',(select enforce from public.fb_origin_cfg where id=1));
end $$;
create or replace function public.fb_origin_list() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if not public.fb_is_super() then raise exception 'not super admin' using errcode='42501'; end if;
  return jsonb_build_object('origins',(select coalesce(jsonb_agg(origin order by origin),'[]') from public.fb_origins),'enforce',(select enforce from public.fb_origin_cfg where id=1),'cur',public.fb_origin_cur());
end $$;
revoke all on function public.fb_origin_cur(), public.fb_origin_ok() from public, anon, authenticated;
revoke all on function public.fb_origin_add(text,boolean), public.fb_origin_del(text), public.fb_origin_enforce(boolean), public.fb_origin_list() from public, anon, authenticated;
grant execute on function public.fb_origin_add(text,boolean), public.fb_origin_del(text), public.fb_origin_enforce(boolean), public.fb_origin_list() to authenticated;
