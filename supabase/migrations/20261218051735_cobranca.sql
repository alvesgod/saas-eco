-- Plano Fundadora + cobrança manual das mensalidades (admin)
-- Fundadoras: 1º mês grátis, depois R$ 79/mês garantido; sem taxa de implantação.

insert into public.plans (code, name, price_cents, max_products, position, features)
values ('fundadora', 'Fundadora', 7900, null, 0, '{"custom_domain": false, "founder": true}')
on conflict (code) do nothing;

-- Admin registra um pagamento recebido: assinatura ativa e vencimento avança N meses
create function public.admin_register_payment(p_store_id uuid, p_months int default 1)
returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare v_end timestamptz;
begin
  if not private.is_platform_admin() then raise exception 'sem permissão' using errcode = '42501'; end if;
  if p_months not between 1 and 12 then raise exception 'Informe de 1 a 12 meses.' using errcode = 'P0001'; end if;
  update public.subscriptions
     set status = 'active',
         provider = coalesce(provider, 'manual'),
         current_period_end = greatest(coalesce(current_period_end, trial_ends_at, now()), now())
                              + make_interval(months => p_months)
   where store_id = p_store_id
  returning current_period_end into v_end;
  if v_end is null then raise exception 'Assinatura não encontrada.' using errcode = 'P0001'; end if;
  return v_end;
end $$;

-- Admin define status e/ou data de vencimento (ex.: fundadora com 1º mês grátis)
create function public.admin_set_subscription(p_store_id uuid, p_status public.subscription_status,
                                              p_due date default null)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_platform_admin() then raise exception 'sem permissão' using errcode = '42501'; end if;
  update public.subscriptions
     set status = p_status,
         trial_ends_at = case when p_status = 'trialing' and p_due is not null then p_due::timestamptz else trial_ends_at end,
         current_period_end = case when p_status <> 'trialing' and p_due is not null then p_due::timestamptz else current_period_end end
   where store_id = p_store_id;
  if not found then raise exception 'Assinatura não encontrada.' using errcode = 'P0001'; end if;
end $$;

revoke execute on function public.admin_register_payment(uuid, int),
  public.admin_set_subscription(uuid, public.subscription_status, date) from public, anon, authenticated;
grant execute on function public.admin_register_payment(uuid, int),
  public.admin_set_subscription(uuid, public.subscription_status, date) to authenticated;

-- Lista de lojas para o admin agora traz preço, vencimento e WhatsApp da loja
drop function public.admin_list_stores();
create function public.admin_list_stores()
returns table (
  id uuid, name text, slug text, status public.store_status, created_at timestamptz,
  plan_code text, plan_price_cents int, subscription_status public.subscription_status,
  trial_ends_at timestamptz, current_period_end timestamptz, store_whatsapp text,
  owner_name text, owner_email text, products bigint, orders bigint
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_platform_admin() then raise exception 'sem permissão' using errcode = '42501'; end if;
  return query
  select s.id, s.name, s.slug, s.status, s.created_at,
         p.code, p.price_cents, sub.status, sub.trial_ends_at, sub.current_period_end,
         s.settings->>'whatsapp',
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
revoke execute on function public.admin_list_stores() from public, anon, authenticated;
grant execute on function public.admin_list_stores() to authenticated;
