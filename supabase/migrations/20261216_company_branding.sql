-- KBEM TECHNOLOGY: logo d'entreprise administrable
alter table public.company_settings
  add column if not exists logo_url text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('company-branding', 'company-branding', true, 2097152,
        array['image/png','image/jpeg','image/webp','image/svg+xml'])
on conflict (id) do update
set public = true,
    file_size_limit = 2097152,
    allowed_mime_types = array['image/png','image/jpeg','image/webp','image/svg+xml'];

drop policy if exists "Public read company branding" on storage.objects;
create policy "Public read company branding"
on storage.objects for select to public
using (bucket_id = 'company-branding');

drop policy if exists "Admin upload company branding" on storage.objects;
create policy "Admin upload company branding"
on storage.objects for insert to authenticated
with check (bucket_id = 'company-branding' and (select private.is_admin()));

drop policy if exists "Admin update company branding" on storage.objects;
create policy "Admin update company branding"
on storage.objects for update to authenticated
using (bucket_id = 'company-branding' and (select private.is_admin()))
with check (bucket_id = 'company-branding' and (select private.is_admin()));

drop policy if exists "Admin delete company branding" on storage.objects;
create policy "Admin delete company branding"
on storage.objects for delete to authenticated
using (bucket_id = 'company-branding' and (select private.is_admin()));
