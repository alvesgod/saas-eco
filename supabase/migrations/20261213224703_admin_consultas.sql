-- =====================================================================
-- LojaFácil — Migração 0005: consultas do painel administrativo
-- Somente admin da plataforma. Reúnem dados de várias tabelas (inclusive
-- e-mail da dona, que fica em auth.users) sem expor nada a lojistas.
-- =====================================================================
create function public.admin_list_stores()
returns table (
  id uuid, name text, slug text, status public.store_status, created_at timestamptz,
  plan_code text, subscription_status public.subscription_status, trial_ends_at timestamptz,
  owner_name text, owner_email text, products bigint, orders bigint
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_platform_admin() then raise exception 'sem permissão' using errcode = '42501'; end if;
  return query
  select s.id, s.name, s.slug, s.status, s.created_at,
         p.code, sub.status, sub.trial_ends_at,
         pr.full_name, u.email::text,
         (select count(*) from public.products x where x.store_id = s.id),
         (select count(*) from public.orders o where o.store_id = s.id)
  from public.stores s
  left join public.plans p on p.id = s.plan_id
  left join public.subscriptions sub on sub.store_id = s.id
  left join lateral (select m.user_id from public.store_members m
                     where m.store_id = s.id and m.role = 'owner' order by m.created_at limit 1) o on true
  left join public.profiles pr on pr.id = o.user_id
  left join auth.users u on u.id = o.user_id
  order by s.created_at desc;
end $$;

create function public.admin_metrics() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_platform_admin() then raise exception 'sem permissão' using errcode = '42501'; end if;
  return jsonb_build_object(
    'users', (select count(*) from auth.users),
    'stores_total', (select count(*) from public.stores),
    'stores_by_status', (select coalesce(jsonb_object_agg(status, n), '{}') from
                          (select status, count(*) n from public.stores group by status) t),
    'subs_by_status', (select coalesce(jsonb_object_agg(status, n), '{}') from
                          (select status, count(*) n from public.subscriptions group by status) t),
    'mrr_cents', (select coalesce(sum(p.price_cents), 0) from public.subscriptions s
                  join public.plans p on p.id = s.plan_id where s.status = 'active'),
    'orders_total', (select count(*) from public.orders),
    'orders_paid_cents', (select coalesce(sum(total_cents), 0) from public.orders
                          where payment_status = 'paid'),
    'implementations_open', (select count(*) from public.implementation_requests
                             where status in ('lead','proposal','in_progress'))
  );
end $$;

revoke execute on function public.admin_list_stores(), public.admin_metrics() from public, anon, authenticated;
grant execute on function public.admin_list_stores(), public.admin_metrics() to authenticated;
