-- Smart Transaction · bucket privado de imagens de produto
-- Caminho: {organization_id}/{product_id}/{arquivo}.webp

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', false, 5242880, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update
  set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy product_images_select on storage.objects for select to authenticated
  using (bucket_id = 'product-images' and public.is_member(((storage.foldername(name))[1])::uuid));

create policy product_images_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'product-images'
    and public.has_role(((storage.foldername(name))[1])::uuid, array['owner', 'admin']));

create policy product_images_update on storage.objects for update to authenticated
  using (bucket_id = 'product-images'
    and public.has_role(((storage.foldername(name))[1])::uuid, array['owner', 'admin']));

create policy product_images_delete on storage.objects for delete to authenticated
  using (bucket_id = 'product-images'
    and public.has_role(((storage.foldername(name))[1])::uuid, array['owner', 'admin']));
