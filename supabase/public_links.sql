-- لینک‌های عمومی فرم و فرایند (Supabase ← SQL Editor ← اجرا؛ پس از schema.sql)
-- بازدیدکنندهٔ ناشناس (anon) هیچ دسترسی مستقیمی به جدول‌ها ندارد؛ فقط دو تابع امن زیر را صدا می‌زند:
--   fb_public_get(token)         ← تعریف فرم (snapshot) را برمی‌گرداند
--   fb_public_submit(token,data) ← یک پاسخ ثبت می‌کند (با سقف اندازه و سقف نرخ)
create table if not exists public.fb_public_links (
  token       text primary key,                          -- رشتهٔ تصادفی ۱۹۲ بیتی (base64url)
  kind        text not null check (kind in ('form','process')),
  target_id   text not null,                             -- شناسهٔ فرم یا مدل فرایند
  title       text,
  snapshot    jsonb not null,                            -- تعریف فرمی که بازدیدکننده می‌بیند
  enabled     boolean not null default true,
  expires_at  timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists fb_public_links_target_idx on public.fb_public_links (kind, target_id);

create table if not exists public.fb_public_submissions (
  id          uuid primary key default gen_random_uuid(),
  token       text not null references public.fb_public_links(token) on delete cascade,
  kind        text not null,
  target_id   text not null,
  data        jsonb not null,
  imported    boolean not null default false,            -- پس از دریافت توسط برنامهٔ مالک true می‌شود
  created_at  timestamptz not null default now()
);
create index if not exists fb_public_sub_pending_idx on public.fb_public_submissions (imported, created_at);
create index if not exists fb_public_sub_token_idx on public.fb_public_submissions (token, created_at);

alter table public.fb_public_links enable row level security;
alter table public.fb_public_submissions enable row level security;
drop policy if exists fb_pub_links_auth on public.fb_public_links;
create policy fb_pub_links_auth on public.fb_public_links for all to authenticated using (true) with check (true);
drop policy if exists fb_pub_sub_auth on public.fb_public_submissions;
create policy fb_pub_sub_auth on public.fb_public_submissions for all to authenticated using (true) with check (true);

create or replace function public.fb_public_get(p_token text) returns jsonb
language sql security definer set search_path = public stable as $$
  select jsonb_build_object('kind', kind, 'title', title, 'snapshot', snapshot)
  from public.fb_public_links
  where token = p_token and enabled and (expires_at is null or expires_at > now());
$$;

create or replace function public.fb_public_submit(p_token text, p_data jsonb) returns boolean
language plpgsql security definer set search_path = public as $$
declare l public.fb_public_links;
begin
  select * into l from public.fb_public_links where token = p_token and enabled and (expires_at is null or expires_at > now());
  if not found then raise exception 'لینک نامعتبر یا غیرفعال است' using errcode = 'P0001'; end if;
  if jsonb_typeof(p_data) <> 'object' or pg_column_size(p_data) > 200000 then raise exception 'داده نامعتبر یا بزرگ است' using errcode = 'P0001'; end if;
  -- سقف نرخ: حداکثر ۶۰ پاسخ در دقیقه برای هر لینک
  if (select count(*) from public.fb_public_submissions where token = p_token and created_at > now() - interval '1 minute') >= 60 then
    raise exception 'تعداد درخواست‌ها زیاد است؛ کمی بعد دوباره تلاش کنید' using errcode = 'P0001'; end if;
  insert into public.fb_public_submissions(token, kind, target_id, data) values (p_token, l.kind, l.target_id, p_data);
  return true;
end $$;

revoke all on function public.fb_public_get(text) from public;
revoke all on function public.fb_public_submit(text, jsonb) from public;
grant execute on function public.fb_public_get(text) to anon, authenticated;
grant execute on function public.fb_public_submit(text, jsonb) to anon, authenticated;
