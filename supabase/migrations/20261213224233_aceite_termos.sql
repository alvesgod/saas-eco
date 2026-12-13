-- =====================================================================
-- LojaFácil — Migração 0004: registro do aceite dos Termos de Uso
-- Guarda qual versão cada usuária aceitou e quando (prova do aceite).
-- Ao mudar os termos (ex.: formalização), o app pede novo aceite.
-- =====================================================================
alter table public.profiles
  add column terms_version text check (char_length(terms_version) <= 20),
  add column terms_accepted_at timestamptz;

-- Aceite feito no cadastro (enviado junto com os dados da conta)
create or replace function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_terms text := left(new.raw_user_meta_data ->> 'terms_version', 20);
begin
  insert into public.profiles (id, full_name, terms_version, terms_accepted_at)
  values (new.id, left(new.raw_user_meta_data ->> 'full_name', 120),
          v_terms, case when v_terms is not null then now() end)
  on conflict (id) do nothing;
  return new;
end $$;

-- Novo aceite (quando a versão muda). A data é sempre a do servidor.
create function public.accept_terms(p_version text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'não autenticado' using errcode = '42501'; end if;
  if p_version !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'versão inválida' using errcode = 'P0001'; end if;
  update public.profiles set terms_version = p_version, terms_accepted_at = now() where id = auth.uid();
end $$;

revoke execute on function public.accept_terms(text) from public, anon, authenticated;
grant execute on function public.accept_terms(text) to authenticated;

-- Auditoria de aceite (prova com data e autor)
create trigger audit_terms after update of terms_version on public.profiles
  for each row execute function private.audit();
