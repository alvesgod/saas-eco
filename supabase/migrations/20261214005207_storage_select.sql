-- =====================================================================
-- LojaFácil — Migração 0006: lojista pode listar/remover as próprias fotos
-- O Storage exige permissão de leitura (SELECT) para apagar/substituir arquivos.
-- Visitantes continuam vendo as fotos pela URL pública (bucket público).
-- =====================================================================
create policy store_assets_select on storage.objects for select to authenticated
  using (bucket_id = 'store-assets'
    and private.can_manage(private.try_uuid((storage.foldername(name))[1])));
