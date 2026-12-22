-- وب‌هوک فرایندها (از 1.27.0؛ workflowpatterns.com WDP-17/21/25 Environment→Case/Workflow Push و WDP-18/22/26 Pull از بیرون)
-- هر دستگاه/سازمان یک کلید تصادفی (۶۴ رقم hex) می‌سازد؛ فقط هش SHA-256 آن ذخیره می‌شود. هرکس کلید را داشته باشد می‌تواند
-- سیگنال بفرستد (fb_hook_push) یا داده‌های منتشرشده را بخواند (fb_hook_get)؛ برنامه سیگنال‌ها را با fb_hook_take برمی‌دارد
-- و داده را با fb_hook_put منتشر می‌کند. جدول‌ها مستقیم در دسترس نیستند (RLS بدون policy)؛ فقط این توابع.
create table if not exists public.fb_hooks (
  key_hash   text primary key,
  created_at timestamptz not null default now(),
  last_at    timestamptz
);
create table if not exists public.fb_hook_in (
  id         bigserial primary key,
  key_hash   text not null references public.fb_hooks(key_hash) on delete cascade,
  signal     text not null,
  payload    jsonb,
  created_at timestamptz not null default now()
);
create index if not exists fb_hook_in_key on public.fb_hook_in(key_hash, id);
create table if not exists public.fb_hook_out (
  key_hash   text not null references public.fb_hooks(key_hash) on delete cascade,
  name       text not null,
  data       jsonb,
  updated_at timestamptz not null default now(),
  primary key (key_hash, name)
);
alter table public.fb_hooks enable row level security;
alter table public.fb_hook_in enable row level security;
alter table public.fb_hook_out enable row level security;
revoke all on table public.fb_hooks, public.fb_hook_in, public.fb_hook_out from public, anon, authenticated;
revoke all on sequence public.fb_hook_in_id_seq from public, anon, authenticated;

create or replace function public.fb_hook_h(k text) returns text language sql immutable set search_path='' as $$
  select encode(extensions.digest(coalesce(k,''),'sha256'),'hex') $$;
create or replace function public.fb_hook_register(k text) returns jsonb language plpgsql volatile security definer set search_path='' as $$
begin
  if k is null or k !~ '^[0-9a-f]{64}$' then return jsonb_build_object('error','invalid'); end if;
  delete from public.fb_hooks where coalesce(last_at,created_at) < now()-interval '180 days';
  if (select count(*) from public.fb_hooks) > 20000 then return jsonb_build_object('error','busy'); end if;
  insert into public.fb_hooks(key_hash) values(public.fb_hook_h(k)) on conflict do nothing;
  return jsonb_build_object('ok',true);
end $$;
create or replace function public.fb_hook_push(k text, signal text, payload jsonb default '{}'::jsonb) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare h text := public.fb_hook_h(k); nid bigint;
begin
  if not exists(select 1 from public.fb_hooks where key_hash=h) then return jsonb_build_object('error','unknown key'); end if;
  if signal is null or length(btrim(signal))=0 or length(signal)>120 then return jsonb_build_object('error','signal name required (max 120)'); end if;
  if octet_length(coalesce(payload,'{}'::jsonb)::text) > 65536 then return jsonb_build_object('error','payload too large (max 64KB)'); end if;
  delete from public.fb_hook_in where key_hash=h and created_at < now()-interval '7 days';
  if (select count(*) from public.fb_hook_in where key_hash=h) >= 1000 then return jsonb_build_object('error','inbox full'); end if;
  insert into public.fb_hook_in(key_hash,signal,payload) values(h,btrim(signal),coalesce(payload,'{}'::jsonb)) returning id into nid;
  return jsonb_build_object('ok',true,'id',nid);
end $$;
create or replace function public.fb_hook_take(k text, lim int default 100) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare h text := public.fb_hook_h(k); r jsonb;
begin
  if not exists(select 1 from public.fb_hooks where key_hash=h) then return jsonb_build_object('error','unknown key'); end if;
  update public.fb_hooks set last_at=now() where key_hash=h;
  with d as (delete from public.fb_hook_in where id in (select id from public.fb_hook_in where key_hash=h order by id limit greatest(1,least(coalesce(lim,100),500))) returning id,signal,payload,created_at)
  select coalesce(jsonb_agg(jsonb_build_object('id',id,'signal',signal,'payload',payload,'at',created_at) order by id),'[]'::jsonb) into r from d;
  return jsonb_build_object('items',r);
end $$;
create or replace function public.fb_hook_put(k text, name text, data jsonb) returns jsonb language plpgsql volatile security definer set search_path='' as $$
#variable_conflict use_column
declare h text := public.fb_hook_h(k); nm text := btrim(fb_hook_put.name); d jsonb := fb_hook_put.data;
begin
  if not exists(select 1 from public.fb_hooks where key_hash=h) then return jsonb_build_object('error','unknown key'); end if;
  if nm is null or length(nm)=0 or length(nm)>120 then return jsonb_build_object('error','name required (max 120)'); end if;
  if octet_length(coalesce(d,'null'::jsonb)::text) > 262144 then return jsonb_build_object('error','data too large (max 256KB)'); end if;
  if not exists(select 1 from public.fb_hook_out o where o.key_hash=h and o.name=nm) and (select count(*) from public.fb_hook_out o where o.key_hash=h) >= 200 then return jsonb_build_object('error','too many names'); end if;
  insert into public.fb_hook_out as o (key_hash,name,data,updated_at) values(h,nm,d,now())
    on conflict (key_hash,name) do update set data=excluded.data, updated_at=now();
  update public.fb_hooks set last_at=now() where key_hash=h;
  return jsonb_build_object('ok',true);
end $$;
create or replace function public.fb_hook_get(k text, name text) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare h text := public.fb_hook_h(k); o public.fb_hook_out;
begin
  select * into o from public.fb_hook_out where key_hash=h and fb_hook_out.name=btrim(fb_hook_get.name);
  if o.key_hash is null then return jsonb_build_object('error','not found'); end if;
  return jsonb_build_object('name',o.name,'data',o.data,'updated_at',o.updated_at);
end $$;
revoke all on function public.fb_hook_h(text), public.fb_hook_register(text), public.fb_hook_push(text,text,jsonb), public.fb_hook_take(text,int),
  public.fb_hook_put(text,text,jsonb), public.fb_hook_get(text,text) from public, anon, authenticated;
grant execute on function public.fb_hook_register(text), public.fb_hook_push(text,text,jsonb), public.fb_hook_take(text,int),
  public.fb_hook_put(text,text,jsonb), public.fb_hook_get(text,text) to anon, authenticated;
