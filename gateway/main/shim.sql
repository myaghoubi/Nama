-- پایهٔ «پایگاه اصلی» دروازه روی PostgreSQL ساده (از 1.96.0) — آنچه SQLهای پوشهٔ supabase/ از Supabase انتظار دارند:
--   نقش‌های anon / authenticated / service_role، شِمای extensions با pgcrypto، شِمای auth (کاربران، توکن‌های تازه‌سازی،
--   auth.uid() / auth.jwt() / auth.role() / auth.email()) و شِمای storage (سطل‌ها و فایل‌ها؛ محتوا در ستون bytea).
-- دروازه برای هر درخواست نقش و ادعاهای JWT را با set_config('role') و set_config('request.jwt.claims') در یک تراکنش می‌گذارد؛
-- پس سیاست‌های RLS و دسترسی EXECUTE همان‌طور که در Supabase تعریف شده‌اند اعمال می‌شوند. اجرای دوباره بی‌خطر است.
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin noinherit; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin noinherit; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin noinherit bypassrls; end if;
end $$;
-- کاربر اتصال دروازه باید بتواند به این نقش‌ها تغییر نقش دهد (ابرکاربر نیازی ندارد)
do $$ begin
  if not (select rolsuper from pg_roles where rolname = current_user) then
    execute format('grant anon, authenticated, service_role to %I', current_user);
  end if;
end $$;

grant usage on schema public, extensions to anon, authenticated, service_role;
-- مانند Supabase: جدول‌ها و تابع‌های تازهٔ public به این نقش‌ها داده می‌شوند و محافظت با RLS و revokeهای خود SQLهاست
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;

-- ---------- auth ----------
create schema if not exists auth;
grant usage on schema auth to anon, authenticated, service_role;
create table if not exists auth.users (
  id                 uuid primary key default gen_random_uuid(),
  aud                text not null default 'authenticated',
  role               text not null default 'authenticated',
  email              text unique,
  encrypted_password text,
  raw_app_meta_data  jsonb not null default '{"provider":"email","providers":["email"]}'::jsonb,
  raw_user_meta_data jsonb not null default '{}'::jsonb,
  email_confirmed_at timestamptz default now(),
  last_sign_in_at    timestamptz,
  banned_until       timestamptz,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create unique index if not exists users_email_lower_idx on auth.users (lower(email));
create table if not exists auth.refresh_tokens (
  token_hash text primary key,
  user_id    uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked    boolean not null default false
);
create index if not exists refresh_tokens_user_idx on auth.refresh_tokens (user_id);
revoke all on auth.users, auth.refresh_tokens from public, anon, authenticated;

create or replace function auth.jwt() returns jsonb language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
create or replace function auth.uid() returns uuid language sql stable as $$
  select nullif(auth.jwt()->>'sub', '')::uuid $$;
create or replace function auth.role() returns text language sql stable as $$
  select coalesce(auth.jwt()->>'role', current_setting('role', true)) $$;
create or replace function auth.email() returns text language sql stable as $$
  select auth.jwt()->>'email' $$;
grant execute on function auth.jwt(), auth.uid(), auth.role(), auth.email() to anon, authenticated, service_role;

-- ---------- storage ----------
create schema if not exists storage;
grant usage on schema storage to anon, authenticated, service_role;
create table if not exists storage.buckets (
  id                 text primary key,
  name               text not null,
  public             boolean not null default false,
  file_size_limit    bigint,
  allowed_mime_types text[],
  owner              uuid,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create table if not exists storage.objects (
  id         uuid primary key default gen_random_uuid(),
  bucket_id  text not null references storage.buckets(id),
  name       text not null,
  owner      uuid default auth.uid(),
  metadata   jsonb not null default '{}'::jsonb,
  data       bytea not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (bucket_id, name)
);
alter table storage.objects enable row level security;
grant select on storage.buckets to anon, authenticated;
grant select, insert, update, delete on storage.objects to anon, authenticated;
grant all on storage.buckets, storage.objects to service_role;
