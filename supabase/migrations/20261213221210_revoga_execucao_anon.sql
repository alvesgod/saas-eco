-- =====================================================================
-- LojaFácil — Migração 0003: funções públicas só para quem precisa
-- No Supabase real, funções em public recebem EXECUTE para anon por padrão.
-- As funções já validavam o usuário por dentro; aqui fechamos também a porta.
-- =====================================================================
revoke execute on function public.create_store(text, text, text),
  public.publish_store(uuid),
  public.admin_set_store_status(uuid, public.store_status),
  public.admin_set_store_plan(uuid, text),
  public.is_slug_available(text)
  from public, anon, authenticated;

grant execute on function public.is_slug_available(text) to anon, authenticated;
grant execute on function public.create_store(text, text, text), public.publish_store(uuid),
  public.admin_set_store_status(uuid, public.store_status), public.admin_set_store_plan(uuid, text)
  to authenticated;

-- Funções internas: nunca executáveis por PUBLIC além das liberadas na 0001/0002
revoke execute on all functions in schema private from public, anon;
grant execute on function private.is_platform_admin(), private.is_store_member(uuid),
  private.is_store_owner(uuid), private.store_is_public(uuid), private.can_manage(uuid),
  private.try_uuid(text) to anon, authenticated, service_role;
