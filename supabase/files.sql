-- همگام‌سازی فایل‌ها و تصویرهای فرم‌ها (Supabase Storage)
-- یک‌بار در SQL Editor اجرا کنید. سطل خصوصی است و فقط کاربران واردشده (Supabase Auth) دسترسی دارند؛ دسترسی ناشناس (anon) بسته است.
insert into storage.buckets (id, name, public, file_size_limit)
values ('fb-files', 'fb-files', false, 52428800)
on conflict (id) do update set public = false, file_size_limit = 52428800;

drop policy if exists fb_files_select on storage.objects;
drop policy if exists fb_files_insert on storage.objects;
drop policy if exists fb_files_update on storage.objects;
drop policy if exists fb_files_delete on storage.objects;
create policy fb_files_select on storage.objects for select to authenticated using (bucket_id = 'fb-files');
create policy fb_files_insert on storage.objects for insert to authenticated with check (bucket_id = 'fb-files');
create policy fb_files_update on storage.objects for update to authenticated using (bucket_id = 'fb-files') with check (bucket_id = 'fb-files');
-- حذف (از 0.77.0): فقط وقتی موردی پس از ۳۰ روز از سطل بازیافت برنامه پاک شود، فایل‌های پیوست رکوردهایش حذف می‌شوند.
create policy fb_files_delete on storage.objects for delete to authenticated using (bucket_id = 'fb-files');
