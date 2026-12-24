-- دفتر سازمان‌ها در پایگاه اصلی (چندسازمانی) — پس از schema.sql و security.sql اجرا شود.
-- جدول‌ها هیچ سیاست RLS ندارند (دسترسی مستقیم بسته است)؛ همهٔ کارها از راه تابع‌های SECURITY DEFINER زیر انجام می‌شود.
-- کلید اختصاصی هر سازمان (secret) هرگز از سرور بیرون نمی‌رود: بارکد = HMAC-SHA256(secret, org.iat) و بررسی آن هم روی سرور است.
--   نقش‌ها (app_metadata در Supabase Auth):  fb_super=true ← مدیر کل سامانه (ساختن سازمان‌ها)
--   مدیر سازمان: ایمیلش در fb_org_admins برای آن سازمان ثبت شده است.

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.fb_orgs(
  id text primary key check (id ~ '^[a-z0-9_-]{1,40}$'),
  name text not null,
  status text not null default 'active' check (status in ('active','suspended')),
  db jsonb not null default '{"kind":"shared"}'::jsonb,         -- محل پایگاه دادهٔ سازمان (shared = همین پایگاه اصلی، جدا با ستون org)
  secret text not null default encode(extensions.gen_random_bytes(32),'hex'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now());
create table if not exists public.fb_org_admins(
  org_id text not null references public.fb_orgs(id) on delete cascade,
  email text not null,
  primary key(org_id,email));
create table if not exists public.fb_org_devices(
  id uuid primary key default gen_random_uuid(),
  org_id text not null references public.fb_orgs(id) on delete cascade,
  token_hash text not null,
  name text,
  created_at timestamptz not null default now(),
  last_seen timestamptz,
  revoked_at timestamptz);
create index if not exists fb_org_devices_org on public.fb_org_devices(org_id);
alter table public.fb_orgs enable row level security;
alter table public.fb_org_admins enable row level security;
alter table public.fb_org_devices enable row level security;
revoke all on public.fb_orgs, public.fb_org_admins, public.fb_org_devices from anon, authenticated;

create or replace function public.fb_is_super() returns boolean language sql stable set search_path='' as $$
  select coalesce((auth.jwt()->'app_metadata'->>'fb_super')::boolean,false) $$;
create or replace function public.fb_is_org_admin(o text) returns boolean language sql stable security definer set search_path='' as $$
  select public.fb_is_super() or exists(select 1 from public.fb_org_admins a where a.org_id=o and lower(a.email)=lower(coalesce(auth.jwt()->>'email',''))) $$;
-- آنچه از محل پایگاه به کلاینت داده می‌شود (بدون هیچ راز سمت سرور)
create or replace function public.fb_org_pub(o public.fb_orgs) returns jsonb language sql stable set search_path='' as $$
  select jsonb_build_object('id',o.id,'name',o.name,'status',o.status,'db',o.db) $$;

-- سازمان‌هایی که کاربر واردشده مدیر آن‌هاست (مدیر کل: همه)
create or replace function public.fb_my_orgs() returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(public.fb_org_pub(o)||jsonb_build_object('admins',(select coalesce(jsonb_agg(a.email order by a.email),'[]') from public.fb_org_admins a where a.org_id=o.id),
    'devices',(select count(*) from public.fb_org_devices d where d.org_id=o.id and d.revoked_at is null)) order by o.name),'[]'::jsonb)
  from public.fb_orgs o where public.fb_is_org_admin(o.id) $$;

-- بارکد زمانی: {o,t,s}؛ ۱۰ دقیقه معتبر
create or replace function public.fb_org_qr(o text) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare r public.fb_orgs; t bigint := extract(epoch from now())::bigint;
begin
  if not public.fb_is_org_admin(o) then raise exception 'not org admin' using errcode='42501'; end if;
  select * into r from public.fb_orgs where id=o;
  if r.id is null or r.status<>'active' then raise exception 'org not active'; end if;
  return jsonb_build_object('o',o,'t',t,'s',encode(extensions.hmac(o||'.'||t,r.secret,'sha256'),'hex'),'ttl',600,'name',r.name);
end $$;

-- عضویت دستگاه با بارکد ⇒ گواهی دائمی دستگاه {device, token}
create or replace function public.fb_org_enroll(o text, t bigint, s text, dev_name text default null) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare r public.fb_orgs; tok text; did uuid; now_s bigint := extract(epoch from now())::bigint;
begin
  select * into r from public.fb_orgs where id=o;
  if r.id is null or s is null or encode(extensions.hmac(o||'.'||t,r.secret,'sha256'),'hex')<>lower(s) then return jsonb_build_object('error','invalid'); end if;
  if now_s-t>600 or t-now_s>60 then return jsonb_build_object('error','expired'); end if;
  if r.status<>'active' then return jsonb_build_object('error','suspended'); end if;
  tok := encode(extensions.gen_random_bytes(32),'hex');
  insert into public.fb_org_devices(org_id,token_hash,name,last_seen) values(o,encode(extensions.digest(tok,'sha256'),'hex'),left(dev_name,120),now()) returning id into did;
  return jsonb_build_object('device',did,'token',tok,'org',public.fb_org_pub(r));
end $$;

-- هنگام ورود: بررسی گواهی دستگاه و گرفتن محل فعلی پایگاه سازمان
create or replace function public.fb_org_resolve(d uuid, tok text) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare x public.fb_org_devices; r public.fb_orgs;
begin
  select * into x from public.fb_org_devices where id=d;
  if x.id is null or x.token_hash<>encode(extensions.digest(coalesce(tok,''),'sha256'),'hex') then return jsonb_build_object('error','invalid'); end if;
  if x.revoked_at is not null then return jsonb_build_object('error','revoked'); end if;
  select * into r from public.fb_orgs where id=x.org_id;
  if r.status<>'active' then return jsonb_build_object('error','suspended','org',public.fb_org_pub(r)); end if;
  update public.fb_org_devices set last_seen=now() where id=d;
  return jsonb_build_object('org',public.fb_org_pub(r));
end $$;

-- مدیریت دستگاه‌ها و کلید (مدیر سازمان)
create or replace function public.fb_org_devices_list(o text) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if not public.fb_is_org_admin(o) then raise exception 'not org admin' using errcode='42501'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name,'created_at',created_at,'last_seen',last_seen,'revoked_at',revoked_at) order by created_at desc),'[]') from public.fb_org_devices where org_id=o);
end $$;
create or replace function public.fb_org_device_revoke(o text, d uuid) returns void language plpgsql volatile security definer set search_path='' as $$
begin
  if not public.fb_is_org_admin(o) then raise exception 'not org admin' using errcode='42501'; end if;
  update public.fb_org_devices set revoked_at=now() where id=d and org_id=o and revoked_at is null;
end $$;
-- کلید نو: بارکدهای قبلی (هنوز منقضی‌نشده) باطل می‌شوند؛ دستگاه‌های عضو شده سر جایشان می‌مانند
create or replace function public.fb_org_rotate(o text) returns void language plpgsql volatile security definer set search_path='' as $$
begin
  if not public.fb_is_org_admin(o) then raise exception 'not org admin' using errcode='42501'; end if;
  update public.fb_orgs set secret=encode(extensions.gen_random_bytes(32),'hex'),updated_at=now() where id=o;
end $$;
-- تغییر محل پایگاه دادهٔ سازمان (مدیر سازمان) — کلاینت‌ها هنگام ورود بعدی نشانی تازه را می‌گیرند
create or replace function public.fb_org_set_db(o text, newdb jsonb) returns jsonb language plpgsql volatile security definer set search_path='' as $$
begin
  if not public.fb_is_org_admin(o) then raise exception 'not org admin' using errcode='42501'; end if;
  if jsonb_typeof(newdb)<>'object' or not (newdb->>'kind' in ('shared','supabase','remote')) then raise exception 'bad db'; end if;
  if newdb ? 'service_key' or newdb ? 'secret' or newdb ? 'password' then raise exception 'secrets are not allowed in db config'; end if;
  update public.fb_orgs set db=newdb,updated_at=now() where id=o;
  return (select public.fb_org_pub(r) from public.fb_orgs r where id=o);
end $$;

-- مدیر کل سامانه
create or replace function public.fb_org_upsert(o text, nm text, st text default 'active') returns jsonb language plpgsql volatile security definer set search_path='' as $$
begin
  if not public.fb_is_super() then raise exception 'not super admin' using errcode='42501'; end if;
  insert into public.fb_orgs(id,name,status) values(o,nm,coalesce(st,'active'))
    on conflict(id) do update set name=excluded.name,status=excluded.status,updated_at=now();
  return (select public.fb_org_pub(r) from public.fb_orgs r where id=o);
end $$;
create or replace function public.fb_org_admin_set(o text, em text, on_ boolean) returns void language plpgsql volatile security definer set search_path='' as $$
begin
  if not public.fb_is_super() then raise exception 'not super admin' using errcode='42501'; end if;
  if on_ then insert into public.fb_org_admins values(o,lower(trim(em))) on conflict do nothing;
  else delete from public.fb_org_admins where org_id=o and email=lower(trim(em)); end if;
end $$;
create or replace function public.fb_org_delete(o text) returns void language plpgsql volatile security definer set search_path='' as $$
begin
  if not public.fb_is_super() then raise exception 'not super admin' using errcode='42501'; end if;
  delete from public.fb_orgs where id=o;
end $$;

revoke all on function public.fb_my_orgs(), public.fb_org_qr(text), public.fb_org_enroll(text,bigint,text,text), public.fb_org_resolve(uuid,text),
  public.fb_org_devices_list(text), public.fb_org_device_revoke(text,uuid), public.fb_org_rotate(text), public.fb_org_set_db(text,jsonb),
  public.fb_org_upsert(text,text,text), public.fb_org_admin_set(text,text,boolean), public.fb_org_delete(text), public.fb_is_org_admin(text) from public, anon, authenticated;
-- (Supabase به‌طور پیش‌فرض اجرای تابع‌های public را به anon و authenticated می‌دهد؛ بالا پس گرفته و زیر دقیق داده می‌شود)
grant execute on function public.fb_org_enroll(text,bigint,text,text), public.fb_org_resolve(uuid,text) to anon, authenticated;
grant execute on function public.fb_my_orgs(), public.fb_org_qr(text), public.fb_org_devices_list(text), public.fb_org_device_revoke(text,uuid),
  public.fb_org_rotate(text), public.fb_org_set_db(text,jsonb), public.fb_org_upsert(text,text,text), public.fb_org_admin_set(text,text,boolean),
  public.fb_org_delete(text), public.fb_is_org_admin(text) to authenticated;

-- مالک پروژه: مدیر کل سامانه
update auth.users set raw_app_meta_data = coalesce(raw_app_meta_data,'{}'::jsonb) || '{"fb_super":true}'::jsonb where lower(email)='mehdi.yaghoubi@gmail.com';

-- ===== لوگوی سازمان (از نسخهٔ 0.88.0) =====
alter table public.fb_orgs add column if not exists logo text;
alter table public.fb_orgs drop constraint if exists fb_orgs_logo_chk;
alter table public.fb_orgs add constraint fb_orgs_logo_chk check (logo is null or (logo ~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$' and length(logo) <= 200000));

create or replace function public.fb_org_pub(o public.fb_orgs) returns jsonb language sql stable set search_path='' as $$
  select jsonb_build_object('id',o.id,'name',o.name,'status',o.status,'db',o.db,'logo',o.logo) $$;

drop function if exists public.fb_org_upsert(text,text,text);
create or replace function public.fb_org_upsert(o text, nm text, st text default 'active', lg text default null) returns jsonb language plpgsql volatile security definer set search_path='' as $$
begin
  if not public.fb_is_super() then raise exception 'not super admin' using errcode='42501'; end if;
  insert into public.fb_orgs(id,name,status,logo) values(o,nm,coalesce(st,'active'),nullif(lg,''))
    on conflict(id) do update set name=excluded.name,status=excluded.status,logo=coalesce(nullif(lg,''),public.fb_orgs.logo),updated_at=now();
  return (select public.fb_org_pub(r) from public.fb_orgs r where id=o);
end $$;
-- لوگو و نام سازمان (مدیر سازمان)؛ lg='' لوگو را برمی‌دارد، null دست نمی‌زند
create or replace function public.fb_org_set_brand(o text, nm text default null, lg text default null) returns jsonb language plpgsql volatile security definer set search_path='' as $$
begin
  if not public.fb_is_org_admin(o) then raise exception 'not org admin' using errcode='42501'; end if;
  update public.fb_orgs set name=coalesce(nullif(trim(nm),''),name), logo=case when lg is null then logo when lg='' then null else lg end, updated_at=now() where id=o;
  return (select public.fb_org_pub(r) from public.fb_orgs r where id=o);
end $$;
revoke all on function public.fb_org_upsert(text,text,text,text), public.fb_org_set_brand(text,text,text) from public, anon, authenticated;
grant execute on function public.fb_org_upsert(text,text,text,text), public.fb_org_set_brand(text,text,text) to authenticated;

-- ===== بارکد عضویت با گواهی دستگاه (از نسخهٔ 0.91.0) =====
-- مدیرِ خودِ سازمان (کاربر سازمان با دسترسی کاربران/تنظیمات) بدون حساب پایگاه اصلی، روی دستگاه عضو بارکد می‌سازد؛ کنترل نقش در برنامه است
create or replace function public.fb_org_qr_dev(d uuid, tok text) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare o text := public.fb_org_dev_org(d,tok); r public.fb_orgs; t bigint := extract(epoch from now())::bigint;
begin
  if o is null then raise exception 'device not enrolled' using errcode='42501'; end if;
  select * into r from public.fb_orgs where id=o;
  return jsonb_build_object('o',o,'t',t,'s',encode(extensions.hmac(o||'.'||t,r.secret,'sha256'),'hex'),'ttl',600,'name',r.name);
end $$;
revoke all on function public.fb_org_qr_dev(uuid,text) from public, anon, authenticated;
grant execute on function public.fb_org_qr_dev(uuid,text) to anon, authenticated;
-- ===== مدیریت سازمان با «دستگاه مدیر» بدون حساب پایگاه اصلی (از نسخهٔ 0.92.0) =====
-- نخستین دستگاه عضو هر سازمان «دستگاه مدیر» است و دستگاه مدیر می‌تواند دستگاه‌های دیگر را هم مدیر کند. کارهای مدیریتی سازمان
-- (بارکد، دستگاه‌ها، کلید، نام و لوگو، محل پایگاه، گزارش) از دستگاه مدیر و با گواهی آن انجام می‌شود؛ نقش کاربر در برنامه کنترل می‌شود.
alter table public.fb_org_devices add column if not exists admin boolean not null default false;
update public.fb_org_devices set admin=true where id in (select distinct on (org_id) id from public.fb_org_devices where revoked_at is null order by org_id, created_at)
  and not exists (select 1 from public.fb_org_devices x where x.org_id=fb_org_devices.org_id and x.admin);

create or replace function public.fb_org_enroll(o text, t bigint, s text, dev_name text default null) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare r public.fb_orgs; tok text; did uuid; now_s bigint := extract(epoch from now())::bigint; adm boolean;
begin
  select * into r from public.fb_orgs where id=o;
  if r.id is null or s is null or encode(extensions.hmac(o||'.'||t,r.secret,'sha256'),'hex')<>lower(s) then return jsonb_build_object('error','invalid'); end if;
  if now_s-t>600 or t-now_s>60 then return jsonb_build_object('error','expired'); end if;
  if r.status<>'active' then return jsonb_build_object('error','suspended'); end if;
  tok := encode(extensions.gen_random_bytes(32),'hex');
  adm := not exists(select 1 from public.fb_org_devices where org_id=o and revoked_at is null);
  insert into public.fb_org_devices(org_id,token_hash,name,last_seen,admin) values(o,encode(extensions.digest(tok,'sha256'),'hex'),left(dev_name,120),now(),adm) returning id into did;
  return jsonb_build_object('device',did,'token',tok,'admin',adm,'org',public.fb_org_pub(r));
end $$;

create or replace function public.fb_org_dev_admin(d uuid, tok text) returns text language sql stable security definer set search_path='' as $$
  select x.org_id from public.fb_org_devices x join public.fb_orgs o on o.id=x.org_id
  where x.id=d and x.admin and x.revoked_at is null and o.status='active' and x.token_hash=encode(extensions.digest(coalesce(tok,''),'sha256'),'hex') $$;
create or replace function public.fb_org_dev_need_admin(d uuid, tok text) returns text language plpgsql stable security definer set search_path='' as $$
declare o text := public.fb_org_dev_admin(d,tok);
begin
  if o is null then
    if public.fb_org_dev_org(d,tok) is null then raise exception 'device not enrolled' using errcode='42501'; end if;
    raise exception 'not admin device' using errcode='42501';
  end if;
  return o;
end $$;
create or replace function public.fb_org_db_check(newdb jsonb) returns void language plpgsql immutable set search_path='' as $$
begin
  if jsonb_typeof(newdb)<>'object' or not (newdb->>'kind' in ('shared','supabase','remote')) then raise exception 'bad db'; end if;
  if newdb ? 'service_key' or newdb ? 'secret' or newdb ? 'password' then raise exception 'secrets are not allowed in db config'; end if;
end $$;

-- اطلاعات سازمان برای دستگاه عضو (هر دستگاه؛ me.admin می‌گوید دستگاه مدیر است یا نه)
create or replace function public.fb_org_info_dev(d uuid, tok text) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare o text := public.fb_org_dev_org(d,tok); r public.fb_orgs;
begin
  if o is null then raise exception 'device not enrolled' using errcode='42501'; end if;
  select * into r from public.fb_orgs where id=o;
  return public.fb_org_pub(r)||jsonb_build_object('admins',(select coalesce(jsonb_agg(a.email order by a.email),'[]') from public.fb_org_admins a where a.org_id=o),
    'devices',(select count(*) from public.fb_org_devices x where x.org_id=o and x.revoked_at is null),'me',jsonb_build_object('admin',public.fb_org_dev_admin(d,tok) is not null));
end $$;
create or replace function public.fb_org_qr_dev(d uuid, tok text) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare o text := public.fb_org_dev_need_admin(d,tok); r public.fb_orgs; t bigint := extract(epoch from now())::bigint;
begin
  select * into r from public.fb_orgs where id=o;
  return jsonb_build_object('o',o,'t',t,'s',encode(extensions.hmac(o||'.'||t,r.secret,'sha256'),'hex'),'ttl',600,'name',r.name);
end $$;
create or replace function public.fb_org_devices_json(o text) returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name,'created_at',created_at,'last_seen',last_seen,'revoked_at',revoked_at,'admin',admin) order by created_at desc),'[]') from public.fb_org_devices where org_id=o $$;
create or replace function public.fb_org_devices_list(o text) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if not public.fb_is_org_admin(o) then raise exception 'not org admin' using errcode='42501'; end if;
  return public.fb_org_devices_json(o);
end $$;
create or replace function public.fb_org_devices_list_dev(d uuid, tok text) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin return public.fb_org_devices_json(public.fb_org_dev_need_admin(d,tok)); end $$;
create or replace function public.fb_org_device_revoke_dev(d uuid, tok text, x uuid) returns void language plpgsql volatile security definer set search_path='' as $$
declare o text := public.fb_org_dev_need_admin(d,tok);
begin update public.fb_org_devices set revoked_at=now() where id=x and org_id=o and revoked_at is null; end $$;
create or replace function public.fb_org_device_admin(o text, x uuid, on_ boolean) returns void language plpgsql volatile security definer set search_path='' as $$
begin
  if not public.fb_is_org_admin(o) then raise exception 'not org admin' using errcode='42501'; end if;
  update public.fb_org_devices set admin=coalesce(on_,false) where id=x and org_id=o;
end $$;
create or replace function public.fb_org_device_admin_dev(d uuid, tok text, x uuid, on_ boolean) returns void language plpgsql volatile security definer set search_path='' as $$
declare o text := public.fb_org_dev_need_admin(d,tok);
begin update public.fb_org_devices set admin=coalesce(on_,false) where id=x and org_id=o; end $$;
create or replace function public.fb_org_rotate_dev(d uuid, tok text) returns void language plpgsql volatile security definer set search_path='' as $$
declare o text := public.fb_org_dev_need_admin(d,tok);
begin update public.fb_orgs set secret=encode(extensions.gen_random_bytes(32),'hex'),updated_at=now() where id=o; end $$;
create or replace function public.fb_org_set_brand_dev(d uuid, tok text, nm text default null, lg text default null) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare o text := public.fb_org_dev_need_admin(d,tok);
begin
  update public.fb_orgs set name=coalesce(nullif(trim(nm),''),name), logo=case when lg is null then logo when lg='' then null else lg end, updated_at=now() where id=o;
  return (select public.fb_org_pub(r) from public.fb_orgs r where id=o);
end $$;
create or replace function public.fb_org_set_db_dev(d uuid, tok text, newdb jsonb) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare o text := public.fb_org_dev_need_admin(d,tok);
begin
  perform public.fb_org_db_check(newdb);
  update public.fb_orgs set db=newdb,updated_at=now() where id=o;
  return (select public.fb_org_pub(r) from public.fb_orgs r where id=o);
end $$;
create or replace function public.fb_org_shared_stats_dev(d uuid, tok text) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare o text := public.fb_org_dev_need_admin(d,tok);
begin
  return (select jsonb_build_object('users',count(*) filter (where coll='users' and not deleted),'forms',count(*) filter (where coll='forms' and not deleted),
    'records',count(*) filter (where coll='records' and not deleted),'items',count(*),'size',coalesce(sum(pg_column_size(data)),0)) from public.fb_org_items where org=o);
end $$;
-- گزارش همهٔ سازمان‌ها (مدیر کل سامانه): پایگاه مشترک ← کاربران و حجم از fb_org_items؛ پایگاه دلخواه را برنامه از خود پایگاه می‌خواند
create or replace function public.fb_org_stats_all() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if not public.fb_is_super() then raise exception 'not super admin' using errcode='42501'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id',o.id,'name',o.name,'status',o.status,'kind',coalesce(o.db->>'kind','shared'),'created_at',o.created_at,
    'devices',(select count(*) from public.fb_org_devices x where x.org_id=o.id and x.revoked_at is null),
    'shared_users',(select count(*) from public.fb_org_items i where i.org=o.id and i.coll='users' and not i.deleted),
    'shared_records',(select count(*) from public.fb_org_items i where i.org=o.id and i.coll='records' and not i.deleted),
    'shared_size',(select coalesce(sum(pg_column_size(i.data)),0) from public.fb_org_items i where i.org=o.id)) order by o.name),'[]'::jsonb) from public.fb_orgs o);
end $$;

revoke all on function public.fb_org_dev_admin(uuid,text), public.fb_org_dev_need_admin(uuid,text), public.fb_org_db_check(jsonb), public.fb_org_devices_json(text),
  public.fb_org_info_dev(uuid,text), public.fb_org_qr_dev(uuid,text), public.fb_org_devices_list_dev(uuid,text), public.fb_org_device_revoke_dev(uuid,text,uuid),
  public.fb_org_device_admin(text,uuid,boolean), public.fb_org_device_admin_dev(uuid,text,uuid,boolean), public.fb_org_rotate_dev(uuid,text),
  public.fb_org_set_brand_dev(uuid,text,text,text), public.fb_org_set_db_dev(uuid,text,jsonb), public.fb_org_shared_stats_dev(uuid,text), public.fb_org_stats_all() from public, anon, authenticated;
grant execute on function public.fb_org_info_dev(uuid,text), public.fb_org_qr_dev(uuid,text), public.fb_org_devices_list_dev(uuid,text), public.fb_org_device_revoke_dev(uuid,text,uuid),
  public.fb_org_device_admin_dev(uuid,text,uuid,boolean), public.fb_org_rotate_dev(uuid,text), public.fb_org_set_brand_dev(uuid,text,text,text), public.fb_org_set_db_dev(uuid,text,jsonb),
  public.fb_org_shared_stats_dev(uuid,text) to anon, authenticated;
grant execute on function public.fb_org_device_admin(text,uuid,boolean), public.fb_org_stats_all() to authenticated;

-- ===== تاریخچهٔ پیکربندی پایگاه سازمان (از نسخهٔ 0.93.1) =====
-- هر بار که db سازمان عوض شود، پیکربندی پیشین نگه داشته می‌شود تا مدیر بتواند آن را برگرداند (مثلاً اگر اتصال‌های چند پایگاه به‌اشتباه با «پایگاه مشترک» جایگزین شود).
create table if not exists public.fb_org_db_hist (
  id      bigserial primary key,
  org_id  text not null references public.fb_orgs(id) on delete cascade,
  db      jsonb not null,
  at      timestamptz not null default now());
create index if not exists fb_org_db_hist_org on public.fb_org_db_hist (org_id, at desc);
alter table public.fb_org_db_hist enable row level security;
revoke all on public.fb_org_db_hist from anon, authenticated;
create or replace function public.fb_org_db_hist_trg() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if old.db is distinct from new.db and old.db is not null then
    insert into public.fb_org_db_hist(org_id,db) values(old.id,old.db);
    delete from public.fb_org_db_hist where org_id=old.id and id not in (select id from public.fb_org_db_hist where org_id=old.id order by at desc limit 20);
  end if;
  return new;
end $$;
drop trigger if exists fb_org_db_hist on public.fb_orgs;
create trigger fb_org_db_hist before update of db on public.fb_orgs for each row execute function public.fb_org_db_hist_trg();
create or replace function public.fb_org_db_history_of(o text) returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object('at',h.at,'db',h.db) order by h.at desc),'[]'::jsonb) from (select * from public.fb_org_db_hist where org_id=o order by at desc limit 10) h $$;
create or replace function public.fb_org_db_history(o text) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if not public.fb_is_org_admin(o) then raise exception 'not org admin' using errcode='42501'; end if;
  return public.fb_org_db_history_of(o);
end $$;
create or replace function public.fb_org_db_history_dev(d uuid, tok text) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  return public.fb_org_db_history_of(public.fb_org_dev_need_admin(d,tok));
end $$;
revoke all on function public.fb_org_db_hist_trg(), public.fb_org_db_history_of(text), public.fb_org_db_history(text), public.fb_org_db_history_dev(uuid,text) from public, anon, authenticated;
grant execute on function public.fb_org_db_history(text) to authenticated;
grant execute on function public.fb_org_db_history_dev(uuid,text) to anon, authenticated;

-- ===== پوستهٔ صفحهٔ ورود سازمان (از نسخهٔ 1.05.1) =====
-- مدیر سازمان پوستهٔ صفحهٔ ورود را برای همهٔ دستگاه‌های سازمان تعیین می‌کند: {k} برای پوستهٔ پیش‌فرض برنامه، یا کل پوستهٔ نصب‌شده
-- (k, n, layout, css, bg, art, t, feats, carousel). دستگاه‌ها آن را پیش از ورود با fb_org_resolve می‌گیرند.
alter table public.fb_orgs add column if not exists lskin jsonb;
alter table public.fb_orgs drop constraint if exists fb_orgs_lskin_chk;
alter table public.fb_orgs add constraint fb_orgs_lskin_chk check (lskin is null or (jsonb_typeof(lskin)='object' and length(lskin::text) <= 400000));
create or replace function public.fb_org_resolve(d uuid, tok text) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare x public.fb_org_devices; r public.fb_orgs;
begin
  select * into x from public.fb_org_devices where id=d;
  if x.id is null or x.token_hash<>encode(extensions.digest(coalesce(tok,''),'sha256'),'hex') then return jsonb_build_object('error','invalid'); end if;
  if x.revoked_at is not null then return jsonb_build_object('error','revoked'); end if;
  select * into r from public.fb_orgs where id=x.org_id;
  if r.status<>'active' then return jsonb_build_object('error','suspended','org',public.fb_org_pub(r)); end if;
  update public.fb_org_devices set last_seen=now() where id=d;
  return jsonb_build_object('org',public.fb_org_pub(r)||jsonb_build_object('lskin',r.lskin));
end $$;
create or replace function public.fb_org_set_lskin(o text, sk jsonb) returns jsonb language plpgsql volatile security definer set search_path='' as $$
begin
  if not public.fb_is_org_admin(o) then raise exception 'not org admin' using errcode='42501'; end if;
  update public.fb_orgs set lskin=sk, updated_at=now() where id=o;
  return jsonb_build_object('ok',true);
end $$;
create or replace function public.fb_org_set_lskin_dev(d uuid, tok text, sk jsonb) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare o text := public.fb_org_dev_need_admin(d,tok);
begin
  update public.fb_orgs set lskin=sk, updated_at=now() where id=o;
  return jsonb_build_object('ok',true);
end $$;
revoke all on function public.fb_org_set_lskin(text,jsonb), public.fb_org_set_lskin_dev(uuid,text,jsonb) from public, anon, authenticated;
grant execute on function public.fb_org_set_lskin(text,jsonb) to authenticated;
grant execute on function public.fb_org_set_lskin_dev(uuid,text,jsonb) to anon, authenticated;

-- ===== پلت رنگی سازمان (از نسخهٔ 1.06.0) =====
-- {on, light:{pri,pri2,bg,card}, dark:{…}}؛ همهٔ پوسته‌های برنامه و صفحهٔ ورود همهٔ دستگاه‌ها از آن پیروی می‌کنند.
alter table public.fb_orgs add column if not exists pal jsonb;
alter table public.fb_orgs drop constraint if exists fb_orgs_pal_chk;
alter table public.fb_orgs add constraint fb_orgs_pal_chk check (pal is null or (jsonb_typeof(pal)='object' and length(pal::text) <= 4000));
create or replace function public.fb_org_resolve(d uuid, tok text) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare x public.fb_org_devices; r public.fb_orgs;
begin
  select * into x from public.fb_org_devices where id=d;
  if x.id is null or x.token_hash<>encode(extensions.digest(coalesce(tok,''),'sha256'),'hex') then return jsonb_build_object('error','invalid'); end if;
  if x.revoked_at is not null then return jsonb_build_object('error','revoked'); end if;
  select * into r from public.fb_orgs where id=x.org_id;
  if r.status<>'active' then return jsonb_build_object('error','suspended','org',public.fb_org_pub(r)); end if;
  update public.fb_org_devices set last_seen=now() where id=d;
  return jsonb_build_object('org',public.fb_org_pub(r)||jsonb_build_object('lskin',r.lskin,'pal',r.pal));
end $$;
create or replace function public.fb_org_set_pal(o text, p jsonb) returns jsonb language plpgsql volatile security definer set search_path='' as $$
begin
  if not public.fb_is_org_admin(o) then raise exception 'not org admin' using errcode='42501'; end if;
  update public.fb_orgs set pal=p, updated_at=now() where id=o;
  return jsonb_build_object('ok',true);
end $$;
create or replace function public.fb_org_set_pal_dev(d uuid, tok text, p jsonb) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare o text := public.fb_org_dev_need_admin(d,tok);
begin
  update public.fb_orgs set pal=p, updated_at=now() where id=o;
  return jsonb_build_object('ok',true);
end $$;
revoke all on function public.fb_org_set_pal(text,jsonb), public.fb_org_set_pal_dev(uuid,text,jsonb) from public, anon, authenticated;
grant execute on function public.fb_org_set_pal(text,jsonb) to authenticated;
grant execute on function public.fb_org_set_pal_dev(uuid,text,jsonb) to anon, authenticated;

-- ===== عضویت دستگاه بدون دوربین (از نسخهٔ 1.07.0) =====
-- دستگاه بدون دوربین یک درخواست (شناسه + رمز) می‌سازد و بارکد آن را نشان می‌دهد؛ مدیر سازمان با گوشی اسکن و تأیید می‌کند؛
-- دستگاه با پرسش دوره‌ای (fb_org_join_poll و همان رمز) گواهی عضویتش را یک بار تحویل می‌گیرد. درخواست‌ها ۱۰ دقیقه معتبرند.
create table if not exists public.fb_org_join_reqs (
  id          uuid primary key,
  secret_hash text not null,
  dev_name    text,
  created_at  timestamptz not null default now(),
  org_id      text references public.fb_orgs(id) on delete cascade,
  device      uuid,
  token       text,
  approved_at timestamptz
);
alter table public.fb_org_join_reqs enable row level security;
revoke all on table public.fb_org_join_reqs from public, anon, authenticated;
create or replace function public.fb_org_join_req(r uuid, rs text, dev_name text default null) returns jsonb language plpgsql volatile security definer set search_path='' as $$
begin
  if r is null or rs is null or length(rs)<32 then return jsonb_build_object('error','invalid'); end if;
  delete from public.fb_org_join_reqs where created_at < now()-interval '15 minutes';
  if (select count(*) from public.fb_org_join_reqs where approved_at is null) > 2000 then return jsonb_build_object('error','busy'); end if;
  insert into public.fb_org_join_reqs(id,secret_hash,dev_name) values(r,encode(extensions.digest(rs,'sha256'),'hex'),left(coalesce(dev_name,''),120))
    on conflict(id) do nothing;
  return jsonb_build_object('ok',true,'ttl',600);
end $$;
create or replace function public.fb_org_join_peek(r uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare q public.fb_org_join_reqs;
begin
  select * into q from public.fb_org_join_reqs where id=r;
  if q.id is null or q.created_at < now()-interval '10 minutes' then return jsonb_build_object('error','expired'); end if;
  if q.approved_at is not null then return jsonb_build_object('error','used'); end if;
  return jsonb_build_object('name',q.dev_name,'age',extract(epoch from now()-q.created_at)::int);
end $$;
create or replace function public.fb_org_join_poll(r uuid, rs text) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare q public.fb_org_join_reqs; o public.fb_orgs;
begin
  select * into q from public.fb_org_join_reqs where id=r;
  if q.id is null or q.secret_hash<>encode(extensions.digest(coalesce(rs,''),'sha256'),'hex') then return jsonb_build_object('error','invalid'); end if;
  if q.approved_at is null then
    if q.created_at < now()-interval '10 minutes' then return jsonb_build_object('error','expired'); end if;
    return jsonb_build_object('status','pending');
  end if;
  select * into o from public.fb_orgs where id=q.org_id;
  delete from public.fb_org_join_reqs where id=r; -- گواهی فقط یک بار تحویل می‌شود
  return jsonb_build_object('status','approved','device',q.device,'token',q.token,'admin',false,'org',public.fb_org_pub(o)||jsonb_build_object('lskin',o.lskin,'pal',o.pal));
end $$;
create or replace function public.fb_org_join_do(o text, r uuid) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare q public.fb_org_join_reqs; st text; tok text; did uuid;
begin
  select status into st from public.fb_orgs where id=o;
  if st is null or st<>'active' then return jsonb_build_object('error','suspended'); end if;
  select * into q from public.fb_org_join_reqs where id=r for update;
  if q.id is null or q.created_at < now()-interval '10 minutes' then return jsonb_build_object('error','expired'); end if;
  if q.approved_at is not null then return jsonb_build_object('error','used'); end if;
  tok := encode(extensions.gen_random_bytes(32),'hex');
  insert into public.fb_org_devices(org_id,token_hash,name,last_seen,admin) values(o,encode(extensions.digest(tok,'sha256'),'hex'),left(nullif(q.dev_name,''),120),now(),false) returning id into did;
  update public.fb_org_join_reqs set org_id=o, device=did, token=tok, approved_at=now() where id=r;
  return jsonb_build_object('ok',true,'name',q.dev_name,'device',did);
end $$;
create or replace function public.fb_org_join_approve(o text, r uuid) returns jsonb language plpgsql volatile security definer set search_path='' as $$
begin
  if not public.fb_is_org_admin(o) then raise exception 'not org admin' using errcode='42501'; end if;
  return public.fb_org_join_do(o,r);
end $$;
create or replace function public.fb_org_join_approve_dev(d uuid, tok text, r uuid) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare o text := public.fb_org_dev_need_admin(d,tok);
begin
  return public.fb_org_join_do(o,r);
end $$;
revoke all on function public.fb_org_join_req(uuid,text,text), public.fb_org_join_peek(uuid), public.fb_org_join_poll(uuid,text), public.fb_org_join_do(text,uuid),
  public.fb_org_join_approve(text,uuid), public.fb_org_join_approve_dev(uuid,text,uuid) from public, anon, authenticated;
grant execute on function public.fb_org_join_req(uuid,text,text), public.fb_org_join_peek(uuid), public.fb_org_join_poll(uuid,text), public.fb_org_join_approve_dev(uuid,text,uuid) to anon, authenticated;
grant execute on function public.fb_org_join_approve(text,uuid) to authenticated;

-- ========== فعال‌سازی دستگاه مدیر سازمان و نسخهٔ آزمایشی (از 1.53.0) ==========
-- هر سازمانی که هیچ «دستگاه مدیرِ فعال‌شده» ندارد در نسخهٔ آزمایشی است (محدودیت‌ها در برنامه اعمال می‌شود).
-- کلید فعال‌سازی هر دستگاه = HMAC شناسهٔ دستگاه با راز fb_lic (فقط سرور)؛ مدیر کل سامانه کلید را می‌گیرد (fb_lic_key) یا مستقیم فعال می‌کند (fb_lic_set)،
-- و دستگاه مدیر سازمان با واردکردن کلید خودش را فعال می‌کند (fb_org_activate_dev).
alter table public.fb_org_devices add column if not exists activated_at timestamptz;
create table if not exists public.fb_lic(id int primary key default 1 check (id=1), secret text not null default encode(extensions.gen_random_bytes(32),'hex'));
alter table public.fb_lic enable row level security;
revoke all on public.fb_lic from anon, authenticated;
insert into public.fb_lic(id) values(1) on conflict do nothing;
create or replace function public.fb_lic_key_of(d uuid) returns text language sql stable security definer set search_path='' as $$
  select upper(regexp_replace(substr(encode(extensions.hmac(d::text,(select secret from public.fb_lic where id=1),'sha256'),'hex'),1,16),'(....)(....)(....)(....)','\1-\2-\3-\4')) $$;
-- وضعیت مجوز سازمان و یک دستگاه
create or replace function public.fb_org_lic(o text, d uuid) returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('act',exists(select 1 from public.fb_org_devices x where x.org_id=o and x.admin and x.activated_at is not null and x.revoked_at is null),
    'dev',(select jsonb_build_object('admin',x.admin,'act',x.activated_at is not null) from public.fb_org_devices x where x.id=d)) $$;
create or replace function public.fb_lic_key(x uuid) returns text language plpgsql stable security definer set search_path='' as $$
begin
  if not public.fb_is_super() then raise exception 'not super admin' using errcode='42501'; end if;
  if not exists(select 1 from public.fb_org_devices where id=x) then raise exception 'no such device'; end if;
  return public.fb_lic_key_of(x);
end $$;
create or replace function public.fb_lic_set(x uuid, on_ boolean) returns void language plpgsql volatile security definer set search_path='' as $$
begin
  if not public.fb_is_super() then raise exception 'not super admin' using errcode='42501'; end if;
  update public.fb_org_devices set activated_at=case when coalesce(on_,false) then coalesce(activated_at,now()) else null end where id=x;
end $$;
create or replace function public.fb_org_activate_dev(d uuid, tok text, k text) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare o text := public.fb_org_dev_org(d,tok);
begin
  if o is null then raise exception 'device not enrolled' using errcode='42501'; end if;
  if public.fb_org_dev_admin(d,tok) is null then return jsonb_build_object('error','notadmin'); end if;
  if upper(regexp_replace(coalesce(k,''),'[^0-9A-Fa-f]','','g')) <> replace(public.fb_lic_key_of(d),'-','') then
    perform pg_sleep(1); return jsonb_build_object('error','badkey'); end if;
  update public.fb_org_devices set activated_at=coalesce(activated_at,now()) where id=d;
  return jsonb_build_object('ok',true,'lic',public.fb_org_lic(o,d));
end $$;
create or replace function public.fb_org_lic_dev(d uuid, tok text) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare o text := public.fb_org_dev_org(d,tok);
begin
  if o is null then raise exception 'device not enrolled' using errcode='42501'; end if;
  return public.fb_org_lic(o,d);
end $$;
create or replace function public.fb_org_devices_json(o text) returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name,'created_at',created_at,'last_seen',last_seen,'revoked_at',revoked_at,'admin',admin,'activated_at',activated_at) order by created_at desc),'[]') from public.fb_org_devices where org_id=o $$;
create or replace function public.fb_org_resolve(d uuid, tok text) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare x public.fb_org_devices; r public.fb_orgs;
begin
  select * into x from public.fb_org_devices where id=d;
  if x.id is null or x.token_hash<>encode(extensions.digest(coalesce(tok,''),'sha256'),'hex') then return jsonb_build_object('error','invalid'); end if;
  if x.revoked_at is not null then return jsonb_build_object('error','revoked'); end if;
  select * into r from public.fb_orgs where id=x.org_id;
  if r.status<>'active' then return jsonb_build_object('error','suspended','org',public.fb_org_pub(r)); end if;
  update public.fb_org_devices set last_seen=now() where id=d;
  return jsonb_build_object('org',public.fb_org_pub(r)||jsonb_build_object('lskin',r.lskin,'pal',r.pal),'lic',public.fb_org_lic(r.id,d),'inv',x.via is not null);
end $$;
revoke all on function public.fb_lic_key_of(uuid), public.fb_org_lic(text,uuid) from public, anon, authenticated;
revoke all on function public.fb_lic_key(uuid), public.fb_lic_set(uuid,boolean), public.fb_org_activate_dev(uuid,text,text), public.fb_org_lic_dev(uuid,text) from public, anon, authenticated;
grant execute on function public.fb_lic_key(uuid), public.fb_lic_set(uuid,boolean) to authenticated;
grant execute on function public.fb_org_activate_dev(uuid,text,text), public.fb_org_lic_dev(uuid,text) to anon, authenticated;

-- ===== پورتال سازمان (CMS عمومی، از 1.77.0) =====
-- آرایهٔ صفحه‌های پورتال؛ برای نمایش عمومی بدون عضویت از این آینه در پایگاه اصلی خوانده می‌شود (fb_portal_get برای anon).
alter table public.fb_orgs add column if not exists portal jsonb;
alter table public.fb_orgs drop constraint if exists fb_orgs_portal_chk;
alter table public.fb_orgs add constraint fb_orgs_portal_chk check (portal is null or (jsonb_typeof(portal)='array' and length(portal::text) <= 3000000));
create or replace function public.fb_portal_get(o text) returns jsonb language sql stable security definer set search_path='' as $$
  select case when r.status='active' then coalesce(r.portal,'[]'::jsonb) else null end from public.fb_orgs r where r.id=o $$;
create or replace function public.fb_portal_set_dev(d uuid, tok text, data jsonb) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare o text := public.fb_org_dev_need_admin(d,tok);
begin
  if data is not null and jsonb_typeof(data)<>'array' then raise exception 'portal must be an array'; end if;
  update public.fb_orgs set portal=data, updated_at=now() where id=o;
  return jsonb_build_object('ok',true);
end $$;
revoke all on function public.fb_portal_set_dev(uuid,text,jsonb) from public, anon, authenticated;
grant execute on function public.fb_portal_get(text) to anon, authenticated;
grant execute on function public.fb_portal_set_dev(uuid,text,jsonb) to anon, authenticated;

-- ===== پاسخ‌های فرم‌های پورتال عمومی (از 1.83.0) =====
-- بازدیدکنندهٔ بدون عضویت فرمِ قرارگرفته در پورتال منتشرشده را پر می‌کند ⇒ fb_portal_submit (anon) فقط اگر آن فرم واقعاً در پورتال
-- همان سازمان باشد می‌پذیرد (سقف اندازه و نرخ). دستگاه‌های عضو سازمان با fb_portal_inbox_take_dev پاسخ‌ها را «ادعا» و به رکورد تبدیل می‌کنند.
create table if not exists public.fb_portal_inbox (
  id         uuid primary key default gen_random_uuid(),
  org_id     text not null references public.fb_orgs(id) on delete cascade,
  form_id    text not null,
  data       jsonb not null,
  created_at timestamptz not null default now(),
  taken_at   timestamptz,          -- ادعا شد (دستگاه taken_by در حال واردکردن)
  taken_by   uuid,
  done_at    timestamptz           -- وارد شد (ack)
);
alter table public.fb_portal_inbox add column if not exists done_at timestamptz;
create index if not exists fb_portal_inbox_pending_idx on public.fb_portal_inbox (org_id, done_at, created_at);
alter table public.fb_portal_inbox enable row level security; -- بدون سیاست: فقط از راه توابع زیر
create or replace function public.fb_portal_has_form(p jsonb, f text) returns boolean language sql immutable set search_path='' as $$
  select exists (select 1 from jsonb_array_elements(coalesce(p,'[]'::jsonb)) pg, jsonb_array_elements(coalesce(pg->'blocks','[]'::jsonb)) b
                 where b->>'t'='form' and b->>'formId'=f)
      or exists (select 1 from jsonb_array_elements(coalesce(p,'[]'::jsonb)) pg, jsonb_array_elements(coalesce(pg->'rows','[]'::jsonb)) r, jsonb_array_elements(coalesce(r->'cols','[]'::jsonb)) c
                 where c->'b'->>'t'='form' and c->'b'->>'formId'=f)
      -- از 1.86.0: فرم با «دسترسی عمومی» (نشانی منحصربه‌فرد) در صفحهٔ پنهان __pub
      or exists (select 1 from jsonb_array_elements(coalesce(p,'[]'::jsonb)) pg
                 where pg->>'id'='__pub' and coalesce(pg->'pub'->'fill','[]'::jsonb) ? f) $$;
create or replace function public.fb_portal_submit(o text, f text, data jsonb) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare p jsonb;
begin
  select r.portal into p from public.fb_orgs r where r.id=o and r.status='active';
  if p is null or not public.fb_portal_has_form(p,f) then raise exception 'این فرم در پورتال این سازمان نیست' using errcode='P0001'; end if;
  if data is null or jsonb_typeof(data)<>'object' or pg_column_size(data)>200000 then raise exception 'داده نامعتبر یا بزرگ است' using errcode='P0001'; end if;
  if (select count(*) from public.fb_portal_inbox x where x.org_id=o and x.created_at>now()-interval '1 minute')>=60 then
    raise exception 'تعداد درخواست‌ها زیاد است؛ کمی بعد دوباره تلاش کنید' using errcode='P0001'; end if;
  insert into public.fb_portal_inbox(org_id,form_id,data) values (o,f,data);
  return jsonb_build_object('ok',true);
end $$;
-- ادعای پاسخ‌های در انتظار (هر دستگاه عضوِ معتبر). ادعای بی‌پاسخِ قدیمی‌تر از ۱۰ دقیقه (دستگاه وسط کار از کار افتاده) دوباره ادعاپذیر است؛
-- کلاینت شناسهٔ رکورد را از شناسهٔ همین ردیف می‌سازد تا واردکردن دوباره تکراری نشود. پاسخ‌های واردشدهٔ قدیمی‌تر از ۳۰ روز پاک می‌شوند.
create or replace function public.fb_portal_inbox_take_dev(d uuid, tok text, lim int default 50) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare o text := public.fb_org_dev_org(d,tok); res jsonb;
begin
  if o is null then raise exception 'device not enrolled' using errcode='42501'; end if;
  delete from public.fb_portal_inbox x where x.org_id=o and x.done_at is not null and x.done_at<now()-interval '30 days';
  with c as (select x.id from public.fb_portal_inbox x
             where x.org_id=o and x.done_at is null and (x.taken_at is null or x.taken_at<now()-interval '10 minutes')
             order by x.created_at limit greatest(1,least(coalesce(lim,50),200)) for update skip locked),
       u as (update public.fb_portal_inbox x set taken_at=now(), taken_by=d from c where x.id=c.id returning x.id, x.form_id, x.data, x.created_at)
  select coalesce(jsonb_agg(jsonb_build_object('id',u.id,'form',u.form_id,'data',u.data,'at',u.created_at) order by u.created_at),'[]'::jsonb) into res from u;
  return res;
end $$;
-- تأیید واردشدن
create or replace function public.fb_portal_inbox_ack_dev(d uuid, tok text, ids uuid[]) returns int language plpgsql volatile security definer set search_path='' as $$
declare o text := public.fb_org_dev_org(d,tok); n int;
begin
  if o is null then raise exception 'device not enrolled' using errcode='42501'; end if;
  update public.fb_portal_inbox x set done_at=now() where x.org_id=o and x.id=any(ids) and x.done_at is null;
  get diagnostics n=row_count; return n;
end $$;
-- بازگرداندن پاسخ‌هایی که این دستگاه نتوانست وارد کند (مثلاً فرم هنوز همگام نشده)
create or replace function public.fb_portal_inbox_release_dev(d uuid, tok text, ids uuid[]) returns int language plpgsql volatile security definer set search_path='' as $$
declare o text := public.fb_org_dev_org(d,tok); n int;
begin
  if o is null then raise exception 'device not enrolled' using errcode='42501'; end if;
  update public.fb_portal_inbox x set taken_at=null, taken_by=null where x.org_id=o and x.taken_by=d and x.id=any(ids);
  get diagnostics n=row_count; return n;
end $$;
revoke all on function public.fb_portal_has_form(jsonb,text), public.fb_portal_submit(text,text,jsonb), public.fb_portal_inbox_take_dev(uuid,text,int), public.fb_portal_inbox_ack_dev(uuid,text,uuid[]), public.fb_portal_inbox_release_dev(uuid,text,uuid[]) from public, anon, authenticated;
grant execute on function public.fb_portal_submit(text,text,jsonb) to anon, authenticated;
grant execute on function public.fb_portal_inbox_take_dev(uuid,text,int), public.fb_portal_inbox_ack_dev(uuid,text,uuid[]), public.fb_portal_inbox_release_dev(uuid,text,uuid[]) to anon, authenticated;

-- ===== تصاویر رکوردهای منتشرشده در پورتال عمومی (از 1.93.0) =====
-- دستگاه مدیر تصویرهای فیلدهای فایلِ رکوردهای منتشرشده را (کوچک‌شده، data URL) اینجا می‌گذارد؛ بازدیدکنندهٔ بدون عضویت هر تصویر را
-- فقط وقتی در صفحه دیده شود با fb_portal_file_get می‌گیرد. شناسهٔ فایل همان شناسهٔ تصادفی فایل در رکورد است.
create table if not exists public.fb_portal_files (
  org_id     text not null references public.fb_orgs(id) on delete cascade,
  id         text not null,
  mime       text not null default 'image/jpeg',
  data       text not null,
  updated_at timestamptz not null default now(),
  primary key (org_id, id),
  constraint fb_portal_files_size check (length(data) <= 1200000 and length(id) <= 80)
);
alter table public.fb_portal_files enable row level security; -- بدون سیاست: فقط از راه توابع زیر
create or replace function public.fb_portal_file_get(o text, fid text) returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('mime',f.mime,'data',f.data) from public.fb_portal_files f join public.fb_orgs r on r.id=f.org_id
   where f.org_id=o and f.id=fid and r.status='active' $$;
create or replace function public.fb_portal_file_ids_dev(d uuid, tok text) returns text[] language plpgsql stable security definer set search_path='' as $$
declare o text := public.fb_org_dev_need_admin(d,tok);
begin return coalesce((select array_agg(f.id) from public.fb_portal_files f where f.org_id=o),'{}'); end $$;
create or replace function public.fb_portal_file_put_dev(d uuid, tok text, fid text, mime text, data text) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare o text := public.fb_org_dev_need_admin(d,tok);
begin
  if length(fid)>80 or mime !~ '^image/' or data !~ '^data:image/' then raise exception 'فقط تصویر' using errcode='P0001'; end if;
  if (select count(*) from public.fb_portal_files f where f.org_id=o) >= 5000 then raise exception 'سقف تصویرهای پورتال پر است' using errcode='P0001'; end if;
  insert into public.fb_portal_files(org_id,id,mime,data) values (o,fid,mime,data)
    on conflict (org_id,id) do update set mime=excluded.mime, data=excluded.data, updated_at=now();
  return jsonb_build_object('ok',true);
end $$;
create or replace function public.fb_portal_file_del_dev(d uuid, tok text, ids text[]) returns int language plpgsql volatile security definer set search_path='' as $$
declare o text := public.fb_org_dev_need_admin(d,tok); n int;
begin delete from public.fb_portal_files f where f.org_id=o and f.id = any(ids); get diagnostics n=row_count; return n; end $$;
revoke all on function public.fb_portal_file_get(text,text), public.fb_portal_file_ids_dev(uuid,text), public.fb_portal_file_put_dev(uuid,text,text,text,text), public.fb_portal_file_del_dev(uuid,text,text[]) from public, anon, authenticated;
grant execute on function public.fb_portal_file_get(text,text), public.fb_portal_file_ids_dev(uuid,text), public.fb_portal_file_put_dev(uuid,text,text,text,text), public.fb_portal_file_del_dev(uuid,text,text[]) to anon, authenticated;

-- ===== بارکد عضویت ماندگار و حذف دستگاه (از نسخهٔ 1.112.0) =====
-- بارکد با مدت اعتبار دلخواه (expires_at تهی = بدون محدودیت) و سقف تعداد (max_uses تهی = نامحدود). امضا = HMAC(کلید سازمان، 'inv.'+شناسه) و ذخیره
-- نمی‌شود؛ پس «تعویض کلید سازمان» بارکدهای پخش‌شده را باطل می‌کند. admin ⇒ دستگاه تازه «دستگاه مدیر» می‌شود؛ activate ⇒ فعال‌سازی خودکار دستگاه
-- مدیر، که فقط مدیر کل سامانه می‌تواند روی بارکد بگذارد (مانند fb_lic_set) و امضای چنین بارکدی فقط به خود او نشان داده می‌شود.
create table if not exists public.fb_org_invites(
  id uuid primary key default gen_random_uuid(),
  org_id text not null references public.fb_orgs(id) on delete cascade,
  label text not null default '',
  admin boolean not null default false,
  activate boolean not null default false,
  expires_at timestamptz,
  max_uses int check (max_uses is null or max_uses>0),
  uses int not null default 0,
  last_used timestamptz,
  created_at timestamptz not null default now());
create index if not exists fb_org_invites_org on public.fb_org_invites(org_id);
alter table public.fb_org_invites enable row level security;
revoke all on public.fb_org_invites from public, anon, authenticated;
alter table public.fb_org_devices add column if not exists via text; -- نام بارکدی که دستگاه با آن عضو شده است

create or replace function public.fb_org_devices_json(o text) returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name,'created_at',created_at,'last_seen',last_seen,'revoked_at',revoked_at,'admin',admin,'activated_at',activated_at,'via',via) order by created_at desc),'[]') from public.fb_org_devices where org_id=o $$;
create or replace function public.fb_org_invite_json(v public.fb_org_invites) returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('id',v.id,'o',v.org_id,'label',v.label,'admin',v.admin,'activate',v.activate,'expires_at',v.expires_at,'max_uses',v.max_uses,'uses',v.uses,'last_used',v.last_used,'created_at',v.created_at,
    's',case when v.activate and not public.fb_is_super() then null else (select encode(extensions.hmac('inv.'||v.id::text,r.secret,'sha256'),'hex') from public.fb_orgs r where r.id=v.org_id) end) $$;
create or replace function public.fb_org_invite_make(o text, lbl text, mins int, uses int, adm boolean, act boolean) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare v public.fb_org_invites;
begin
  if coalesce(act,false) and not public.fb_is_super() then raise exception 'only super admin can auto-activate' using errcode='42501'; end if;
  if mins is not null and (mins<1 or mins>5256000) then raise exception 'bad validity'; end if;
  if uses is not null and uses<1 then raise exception 'bad max uses'; end if;
  if (select count(*) from public.fb_org_invites i where i.org_id=o)>=200 then raise exception 'too many barcodes'; end if;
  insert into public.fb_org_invites(org_id,label,admin,activate,expires_at,max_uses)
    values(o,left(trim(coalesce(lbl,'')),80),coalesce(adm,false) or coalesce(act,false),coalesce(act,false),case when mins is null then null else now()+make_interval(mins=>mins) end,uses) returning * into v;
  return public.fb_org_invite_json(v);
end $$;
create or replace function public.fb_org_invites_of(o text) returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(public.fb_org_invite_json(i) order by i.created_at desc),'[]'::jsonb) from public.fb_org_invites i where i.org_id=o $$;

create or replace function public.fb_org_invite_new(o text, lbl text, mins int default null, uses int default null, adm boolean default false, act boolean default false) returns jsonb language plpgsql volatile security definer set search_path='' as $$
begin
  if not public.fb_is_org_admin(o) then raise exception 'not org admin' using errcode='42501'; end if;
  return public.fb_org_invite_make(o,lbl,mins,uses,adm,act);
end $$;
create or replace function public.fb_org_invite_new_dev(d uuid, tok text, lbl text, mins int default null, uses int default null, adm boolean default false, act boolean default false) returns jsonb language plpgsql volatile security definer set search_path='' as $$
begin return public.fb_org_invite_make(public.fb_org_dev_need_admin(d,tok),lbl,mins,uses,adm,act); end $$;
create or replace function public.fb_org_invites(o text) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if not public.fb_is_org_admin(o) then raise exception 'not org admin' using errcode='42501'; end if;
  return public.fb_org_invites_of(o);
end $$;
create or replace function public.fb_org_invites_dev(d uuid, tok text) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin return public.fb_org_invites_of(public.fb_org_dev_need_admin(d,tok)); end $$;
create or replace function public.fb_org_invite_del(o text, x uuid) returns void language plpgsql volatile security definer set search_path='' as $$
begin
  if not public.fb_is_org_admin(o) then raise exception 'not org admin' using errcode='42501'; end if;
  delete from public.fb_org_invites where id=x and org_id=o;
end $$;
create or replace function public.fb_org_invite_del_dev(d uuid, tok text, x uuid) returns void language plpgsql volatile security definer set search_path='' as $$
declare o text := public.fb_org_dev_need_admin(d,tok);
begin delete from public.fb_org_invites where id=x and org_id=o; end $$;

-- عضویت دستگاه با بارکد ماندگار
create or replace function public.fb_org_enroll_inv(o text, i uuid, s text, dev_name text default null) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare r public.fb_orgs; v public.fb_org_invites; tok text; did uuid; adm boolean;
begin
  select * into r from public.fb_orgs where id=o;
  if r.id is null or i is null or s is null or encode(extensions.hmac('inv.'||i::text,r.secret,'sha256'),'hex')<>lower(s) then return jsonb_build_object('error','invalid'); end if;
  select * into v from public.fb_org_invites where id=i and org_id=o for update;
  if v.id is null then return jsonb_build_object('error','invalid'); end if;
  if v.expires_at is not null and v.expires_at<now() then return jsonb_build_object('error','expired'); end if;
  if v.max_uses is not null and v.uses>=v.max_uses then return jsonb_build_object('error','limit'); end if;
  if r.status<>'active' then return jsonb_build_object('error','suspended'); end if;
  tok := encode(extensions.gen_random_bytes(32),'hex');
  adm := v.admin or not exists(select 1 from public.fb_org_devices where org_id=o and revoked_at is null);
  insert into public.fb_org_devices(org_id,token_hash,name,last_seen,admin,activated_at,via)
    values(o,encode(extensions.digest(tok,'sha256'),'hex'),left(dev_name,120),now(),adm,case when v.activate and adm then now() end,coalesce(nullif(v.label,''),'بارکد ماندگار')) returning id into did;
  update public.fb_org_invites set uses=uses+1, last_used=now() where id=i;
  return jsonb_build_object('device',did,'token',tok,'admin',adm,'org',public.fb_org_pub(r)||jsonb_build_object('lskin',r.lskin,'pal',r.pal));
end $$;

-- حذف کامل دستگاه از فهرست (گواهی آن هم از کار می‌افتد)
create or replace function public.fb_org_device_del(o text, x uuid) returns void language plpgsql volatile security definer set search_path='' as $$
begin
  if not public.fb_is_org_admin(o) then raise exception 'not org admin' using errcode='42501'; end if;
  delete from public.fb_org_devices where id=x and org_id=o;
end $$;
create or replace function public.fb_org_device_del_dev(d uuid, tok text, x uuid) returns void language plpgsql volatile security definer set search_path='' as $$
declare o text := public.fb_org_dev_need_admin(d,tok);
begin delete from public.fb_org_devices where id=x and org_id=o; end $$;

revoke all on function public.fb_org_invite_json(public.fb_org_invites), public.fb_org_invite_make(text,text,int,int,boolean,boolean), public.fb_org_invites_of(text),
  public.fb_org_invite_new(text,text,int,int,boolean,boolean), public.fb_org_invite_new_dev(uuid,text,text,int,int,boolean,boolean), public.fb_org_invites(text), public.fb_org_invites_dev(uuid,text),
  public.fb_org_invite_del(text,uuid), public.fb_org_invite_del_dev(uuid,text,uuid), public.fb_org_enroll_inv(text,uuid,text,text), public.fb_org_device_del(text,uuid), public.fb_org_device_del_dev(uuid,text,uuid) from public, anon, authenticated;
grant execute on function public.fb_org_invite_new(text,text,int,int,boolean,boolean), public.fb_org_invites(text), public.fb_org_invite_del(text,uuid), public.fb_org_device_del(text,uuid) to authenticated;
grant execute on function public.fb_org_invite_new_dev(uuid,text,text,int,int,boolean,boolean), public.fb_org_invites_dev(uuid,text), public.fb_org_invite_del_dev(uuid,text,uuid),
  public.fb_org_enroll_inv(text,uuid,text,text), public.fb_org_device_del_dev(uuid,text,uuid) to anon, authenticated;
