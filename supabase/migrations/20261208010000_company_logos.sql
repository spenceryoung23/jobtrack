-- Company logos: public bucket (logos aren't secret), one folder per company, owners manage their own.
alter table public.companies add column if not exists logo_path text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('logos', 'logos', true, 2097152, array['image/png','image/jpeg','image/webp'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy "owners upload logos" on storage.objects for insert to authenticated
  with check (bucket_id = 'logos' and (storage.foldername(name))[1] = (select private.my_company())::text
         and (select private.is_owner(private.my_company())));
create policy "owners replace logos" on storage.objects for update to authenticated
  using (bucket_id = 'logos' and (storage.foldername(name))[1] = (select private.my_company())::text
         and (select private.is_owner(private.my_company())))
  with check (bucket_id = 'logos' and (storage.foldername(name))[1] = (select private.my_company())::text
         and (select private.is_owner(private.my_company())));
create policy "owners delete logos" on storage.objects for delete to authenticated
  using (bucket_id = 'logos' and (storage.foldername(name))[1] = (select private.my_company())::text
         and (select private.is_owner(private.my_company())));
-- Owners can list their own folder (needed to clean up old logos); anyone can view via the public URL.
create policy "owners list logos" on storage.objects for select to authenticated
  using (bucket_id = 'logos' and (storage.foldername(name))[1] = (select private.my_company())::text);
