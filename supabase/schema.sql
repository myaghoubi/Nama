-- جدول همگام‌سازی برنامه (Supabase ← SQL Editor ← اجرا)
create table if not exists public.fb_items (
  coll       text        not null,            -- forms | records | processes | cases | roles | reports | domains | syscustom | users | gauth
  id         text        not null,            -- شناسهٔ مورد (برای رکورد: «شناسهٔ فرم/شناسهٔ رکورد»)
  data       jsonb,
  deleted    boolean     not null default false,
  updated_at timestamptz not null default now(),
  primary key (coll, id)
);
create index if not exists fb_items_updated_idx on public.fb_items (updated_at);

-- زمان به‌روزرسانی همیشه از سرور ثبت شود (هم‌ساعت نبودن دستگاه‌ها مهم نیست)
create or replace function public.fb_touch() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists fb_touch on public.fb_items;
create trigger fb_touch before insert or update on public.fb_items
  for each row execute function public.fb_touch();

-- فقط کاربران واردشده (Supabase Auth) دسترسی دارند؛ دسترسی ناشناس (anon) بسته است
alter table public.fb_items enable row level security;
drop policy if exists fb_all_authenticated on public.fb_items;
create policy fb_all_authenticated on public.fb_items
  for all to authenticated using (true) with check (true);
-- توصیه: در Authentication ← Providers ← Email گزینهٔ «Allow new users to sign up» را خاموش کنید
-- و کاربر همگام‌سازی را از Authentication ← Users بسازید.

-- فیلد «سیستم اطلاعاتی» (sys) فقط برای فرم‌ها، گزارش‌ها، فرایندها و نقش‌ها؛ از data->>'sys' پر می‌شود تا روی سرور هم بتوان فیلتر کرد
alter table public.fb_items add column if not exists sys text;
create or replace function public.fb_sys() returns trigger language plpgsql as $$
begin
  new.sys := case when new.coll in ('forms','reports','processes','roles','domains') and not new.deleted and jsonb_typeof(new.data) = 'object'
                  then nullif(new.data->>'sys','') else null end;
  return new;
end $$;
drop trigger if exists fb_sys on public.fb_items;
create trigger fb_sys before insert or update on public.fb_items
  for each row execute function public.fb_sys();
update public.fb_items set sys = nullif(data->>'sys','')
  where coll in ('forms','reports','processes','roles','domains') and not deleted and jsonb_typeof(data)='object';
create index if not exists fb_items_sys_idx on public.fb_items (coll, sys);
