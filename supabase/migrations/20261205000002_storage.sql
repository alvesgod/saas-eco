-- =====================================================================
-- LojaFácil — Migração 0002: arquivos (logos, banners, fotos)
-- Caminho obrigatório: {store_id}/{arquivo}. Só membros da loja gravam.
-- Leitura pública (são imagens de vitrine). Máx 5 MB, somente imagens.
-- =====================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('store-assets', 'store-assets', true, 5242880,
        array['image/jpeg','image/png','image/webp','image/avif'])
on conflict (id) do nothing;

create function private.try_uuid(p text) returns uuid
language plpgsql immutable set search_path = '' as $$
begin return p::uuid; exception when others then return null; end $$;
grant execute on function private.try_uuid(text) to anon, authenticated, service_role;

create policy store_assets_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'store-assets'
    and private.can_manage(private.try_uuid((storage.foldername(name))[1])));

create policy store_assets_update on storage.objects for update to authenticated
  using (bucket_id = 'store-assets'
    and private.can_manage(private.try_uuid((storage.foldername(name))[1])))
  with check (bucket_id = 'store-assets'
    and private.can_manage(private.try_uuid((storage.foldername(name))[1])));

create policy store_assets_delete on storage.objects for delete to authenticated
  using (bucket_id = 'store-assets'
    and private.can_manage(private.try_uuid((storage.foldername(name))[1])));
