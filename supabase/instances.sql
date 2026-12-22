-- پایگاه‌داده‌ی شخصی (حالت عملیاتی): رشتهٔ اتصال (رمزشده در مرورگر با نام یکتا) + شناسهٔ ادمین
-- نشانی ورود: https://<آدرس برنامه>/?n=<نام یکتا>#/login  ← برنامه با تابع fb_instance_by_slug رشتهٔ اتصال را می‌گیرد.
create table if not exists public.fb_instances (
  owner       uuid primary key references auth.users(id) on delete cascade,
  slug        text,
  name        text,
  db_type     text not null,
  conn_enc    text not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
alter table public.fb_instances add column if not exists slug text;
alter table public.fb_instances alter column conn_enc set not null;
do $$ begin
  if exists (select 1 from information_schema.columns where table_schema='public' and table_name='fb_instances' and column_name='gateway_url') then
    alter table public.fb_instances drop column gateway_url;
  end if;
end $$;
create unique index if not exists fb_instances_slug_key on public.fb_instances (slug) where slug is not null;
alter table public.fb_instances enable row level security;
revoke all on public.fb_instances from anon;
grant select, insert, update, delete on public.fb_instances to authenticated;
-- فقط ادمین (app_metadata.fb_role = admin) و فقط ردیف خودش
drop policy if exists fb_inst_owner on public.fb_instances;
create policy fb_inst_owner on public.fb_instances for all to authenticated
  using (owner = auth.uid() and (auth.jwt() -> 'app_metadata' ->> 'fb_role') = 'admin')
  with check (owner = auth.uid() and (auth.jwt() -> 'app_metadata' ->> 'fb_role') = 'admin');

drop function if exists public.fb_instance_public(uuid);
create or replace function public.fb_slug_free(p_slug text, p_owner uuid default null) returns boolean
language sql security definer stable set search_path = public as $$
  select not exists (select 1 from public.fb_instances where slug = lower(p_slug) and owner is distinct from p_owner) $$;
create or replace function public.fb_instance_by_slug(p_slug text) returns json
language sql security definer stable set search_path = public as $$
  select json_build_object('id', owner, 'name', name, 'db_type', db_type, 'conn_enc', conn_enc) from public.fb_instances where slug = lower(p_slug) $$;
revoke all on function public.fb_slug_free(text, uuid), public.fb_instance_by_slug(text) from public;
grant execute on function public.fb_slug_free(text, uuid), public.fb_instance_by_slug(text) to anon, authenticated;
