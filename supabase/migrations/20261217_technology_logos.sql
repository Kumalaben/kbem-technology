-- KBEM TECHNOLOGY: logos des technologies maîtrisées
create table if not exists public.technology_logos (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  image_url text,
  display_order integer not null default 0,
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.technology_logos enable row level security;
grant usage on schema public to anon, authenticated;
grant select on public.technology_logos to anon;
grant select, insert, update, delete on public.technology_logos to authenticated;

drop policy if exists "Public read published technology logos" on public.technology_logos;
create policy "Public read published technology logos" on public.technology_logos
for select to anon, authenticated using (is_published = true or (select private.is_admin()));
drop policy if exists "Admin insert technology logos" on public.technology_logos;
create policy "Admin insert technology logos" on public.technology_logos
for insert to authenticated with check ((select private.is_admin()));
drop policy if exists "Admin update technology logos" on public.technology_logos;
create policy "Admin update technology logos" on public.technology_logos
for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
drop policy if exists "Admin delete technology logos" on public.technology_logos;
create policy "Admin delete technology logos" on public.technology_logos
for delete to authenticated using ((select private.is_admin()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('technology-logos', 'technology-logos', true, 2097152, array['image/png','image/jpeg','image/webp','image/svg+xml'])
on conflict (id) do update set public = true, file_size_limit = 2097152, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public read technology logos" on storage.objects;
create policy "Public read technology logos" on storage.objects
for select to public using (bucket_id = 'technology-logos');
drop policy if exists "Admin upload technology logos" on storage.objects;
create policy "Admin upload technology logos" on storage.objects
for insert to authenticated with check (bucket_id = 'technology-logos' and (select private.is_admin()));
drop policy if exists "Admin update technology logos" on storage.objects;
create policy "Admin update technology logos" on storage.objects
for update to authenticated using (bucket_id = 'technology-logos' and (select private.is_admin()))
with check (bucket_id = 'technology-logos' and (select private.is_admin()));
drop policy if exists "Admin delete technology logos" on storage.objects;
create policy "Admin delete technology logos" on storage.objects
for delete to authenticated using (bucket_id = 'technology-logos' and (select private.is_admin()));

insert into public.technology_logos (name,image_url,display_order,is_published)
select v.name, v.image_url, v.display_order, true
from (values
('Cisco','https://www.google.com/s2/favicons?domain=cisco.com&sz=128',1),
('Fortinet','https://www.google.com/s2/favicons?domain=fortinet.com&sz=128',2),
('MikroTik','https://www.google.com/s2/favicons?domain=mikrotik.com&sz=128',3),
('VMware','https://www.google.com/s2/favicons?domain=vmware.com&sz=128',4),
('Proxmox','https://www.google.com/s2/favicons?domain=proxmox.com&sz=128',5),
('Grandstream','https://www.google.com/s2/favicons?domain=grandstream.com&sz=128',6),
('Ubiquiti','https://www.google.com/s2/favicons?domain=ui.com&sz=128',7),
('3CX','https://www.google.com/s2/favicons?domain=3cx.com&sz=128',8),
('Elastix','https://www.google.com/s2/favicons?domain=elastix.org&sz=128',9),
('TP-Link','https://www.google.com/s2/favicons?domain=tp-link.com&sz=128',10),
('Hikvision','https://www.google.com/s2/favicons?domain=hikvision.com&sz=128',11),
('Dahua','https://www.google.com/s2/favicons?domain=dahuasecurity.com&sz=128',12),
('Fanvil','https://www.google.com/s2/favicons?domain=fanvil.com&sz=128',13)
) as v(name,image_url,display_order)
where not exists (select 1 from public.technology_logos t where lower(t.name)=lower(v.name));
