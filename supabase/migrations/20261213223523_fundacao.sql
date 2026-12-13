-- =====================================================================
-- LojaFácil — Migração 0001: fundação multi-tenant
-- Regras (ver docs/ARQUITETURA.md):
--  * Toda tabela de loja tem store_id e RLS ativo.
--  * Nenhum acesso por padrão: grants explícitos por tabela/coluna.
--  * Relações entre tabelas de loja usam FK composta (store_id, id),
--    impossibilitando ligar dados de lojas diferentes.
--  * Escritas sensíveis (status da loja, plano, pedidos) só via
--    funções SECURITY DEFINER ou service_role (Edge Functions).
-- =====================================================================

create schema if not exists private;
grant usage on schema private to anon, authenticated, service_role;

-- Nada criado daqui em diante fica acessível sem grant explícito
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
alter default privileges in schema private revoke execute on functions from public;

-- ---------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------
create type public.store_status as enum ('draft','active','suspended','cancelled');
create type public.member_role as enum ('owner','staff');
create type public.product_status as enum ('draft','active','archived');
create type public.order_status as enum ('pending_payment','paid','preparing','shipped','delivered','cancelled','refunded');
create type public.payment_status as enum ('pending','authorized','paid','failed','refunded','chargeback');
create type public.subscription_status as enum ('trialing','active','past_due','cancelled');
create type public.coupon_type as enum ('percent','fixed','free_shipping');
create type public.implementation_status as enum ('lead','proposal','in_progress','delivered','cancelled');

-- ---------------------------------------------------------------------
-- Funções utilitárias de trigger
-- ---------------------------------------------------------------------
create function private.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;

create function private.prevent_store_id_change() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.store_id is distinct from old.store_id then
    raise exception 'store_id é imutável' using errcode = '42501';
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------------
-- Plataforma
-- ---------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text check (char_length(full_name) <= 120),
  phone text check (char_length(phone) <= 30),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.platform_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.plans (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[a-z0-9_]{2,40}$'),
  name text not null,
  price_cents integer not null check (price_cents >= 0),
  max_products integer check (max_products > 0),
  features jsonb not null default '{}',
  active boolean not null default true,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.templates (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[a-z0-9_]{2,40}$'),
  name text not null,
  description text,
  preview_path text,
  default_theme jsonb not null default '{}',
  active boolean not null default true,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ATENÇÃO: todas as colunas de stores são PÚBLICAS para lojas ativas.
-- Dados privados da loja devem ir para outra tabela.
create table public.stores (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique
    check (slug ~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$')
    check (slug <> all (array['admin','app','api','www','painel','loja','lojas','mail','email',
      'suporte','ajuda','help','status','blog','static','assets','cdn','login','cadastro',
      'conta','checkout','lojafacil','dev','staging','teste','test'])),
  name text not null check (char_length(name) between 2 and 80),
  status public.store_status not null default 'draft',
  plan_id uuid references public.plans(id),
  template_id uuid references public.templates(id),
  theme jsonb not null default '{}',
  logo_path text,
  settings jsonb not null default '{}',
  contact_email text check (contact_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (logo_path is null or logo_path like id::text || '/%')
);

create table public.store_members (
  store_id uuid not null references public.stores(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.member_role not null default 'staff',
  created_at timestamptz not null default now(),
  primary key (store_id, user_id)
);
create index on public.store_members(user_id);

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null unique references public.stores(id) on delete cascade,
  plan_id uuid not null references public.plans(id),
  status public.subscription_status not null default 'trialing',
  provider text,
  provider_customer_id text,
  provider_subscription_id text,
  trial_ends_at timestamptz,
  current_period_end timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.implementation_requests (
  id uuid primary key default gen_random_uuid(),
  store_id uuid references public.stores(id) on delete set null,
  contact_name text not null,
  contact_phone text,
  contact_email text,
  status public.implementation_status not null default 'lead',
  price_cents integer check (price_cents >= 0),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.audit_log (
  id bigint generated always as identity primary key,
  store_id uuid,
  actor_id uuid,
  action text not null,
  entity text not null,
  entity_id text,
  data jsonb,
  created_at timestamptz not null default now()
);
create index on public.audit_log(store_id, created_at desc);

-- ---------------------------------------------------------------------
-- Funções de autorização (schema private: não exposto pela API)
-- ---------------------------------------------------------------------
create function private.is_platform_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.platform_admins where user_id = auth.uid());
$$;

create function private.is_store_member(p_store_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.store_members
                 where store_id = p_store_id and user_id = auth.uid());
$$;

create function private.is_store_owner(p_store_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.store_members
                 where store_id = p_store_id and user_id = auth.uid() and role = 'owner');
$$;

create function private.store_is_public(p_store_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.stores where id = p_store_id and status = 'active');
$$;

create function private.can_manage(p_store_id uuid) returns boolean
language sql stable set search_path = '' as $$
  select private.is_store_member(p_store_id) or private.is_platform_admin();
$$;

grant execute on function private.is_platform_admin(), private.is_store_member(uuid),
  private.is_store_owner(uuid), private.store_is_public(uuid), private.can_manage(uuid)
  to anon, authenticated, service_role;

-- ---------------------------------------------------------------------
-- Catálogo (por loja)
-- ---------------------------------------------------------------------
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  slug text not null check (slug ~ '^[a-z0-9-]{1,60}$'),
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (store_id, slug),
  unique (store_id, id)
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  category_id uuid,
  name text not null check (char_length(name) between 1 and 120),
  slug text not null check (slug ~ '^[a-z0-9-]{1,120}$'),
  description text check (char_length(description) <= 5000),
  price_cents integer not null check (price_cents >= 0),
  compare_at_price_cents integer check (compare_at_price_cents > price_cents),
  status public.product_status not null default 'draft',
  featured boolean not null default false,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (store_id, slug),
  unique (store_id, id),
  foreign key (store_id, category_id) references public.categories(store_id, id)
    on delete set null (category_id)
);
create index on public.products(store_id, status);

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null,
  product_id uuid not null,
  path text not null check (path like store_id::text || '/%'),
  alt text check (char_length(alt) <= 200),
  position integer not null default 0,
  created_at timestamptz not null default now(),
  foreign key (store_id, product_id) references public.products(store_id, id) on delete cascade
);
create index on public.product_images(product_id);

create table public.product_variants (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null,
  product_id uuid not null,
  color text check (char_length(color) <= 40),
  color_hex text check (color_hex ~ '^#[0-9a-fA-F]{6}$'),
  size text not null default 'Único' check (char_length(size) <= 20),
  sku text check (char_length(sku) <= 60),
  price_cents integer check (price_cents >= 0),
  stock integer not null default 0 check (stock >= 0),
  active boolean not null default true,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (store_id, id),
  unique nulls not distinct (product_id, color, size),
  foreign key (store_id, product_id) references public.products(store_id, id) on delete cascade
);
create index on public.product_variants(product_id);

create table public.banners (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  image_path text not null check (image_path like store_id::text || '/%'),
  title text check (char_length(title) <= 120),
  link_url text check (link_url ~ '^(https://|/)'),
  position integer not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.store_pages (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  kind text not null check (kind in ('privacy','returns','shipping','terms','about','custom')),
  slug text not null check (slug ~ '^[a-z0-9-]{1,60}$'),
  title text not null check (char_length(title) <= 120),
  content text not null default '' check (char_length(content) <= 50000),
  published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (store_id, slug)
);

create table public.coupons (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  code text not null check (code ~ '^[A-Z0-9_-]{3,30}$'),
  type public.coupon_type not null,
  value integer not null default 0 check (value >= 0),
  min_order_cents integer not null default 0 check (min_order_cents >= 0),
  max_uses integer check (max_uses > 0),
  used_count integer not null default 0 check (used_count >= 0),
  starts_at timestamptz,
  ends_at timestamptz,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (store_id, code),
  check (type <> 'percent' or value between 1 and 100),
  check (ends_at is null or starts_at is null or ends_at > starts_at)
);

-- ---------------------------------------------------------------------
-- Clientes e pedidos (por loja)
-- ---------------------------------------------------------------------
create table public.customers (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  name text not null check (char_length(name) <= 120),
  email text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone text check (char_length(phone) <= 30),
  document text check (char_length(document) <= 20),
  accepts_marketing boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (store_id, id)
);
create unique index customers_store_email_uniq on public.customers(store_id, lower(email));

create table private.store_counters (
  store_id uuid primary key references public.stores(id) on delete cascade,
  last_order_number bigint not null default 0
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete restrict,
  number bigint not null,
  customer_id uuid,
  status public.order_status not null default 'pending_payment',
  payment_status public.payment_status not null default 'pending',
  payment_provider text,
  payment_external_id text,
  subtotal_cents integer not null check (subtotal_cents >= 0),
  discount_cents integer not null default 0 check (discount_cents >= 0),
  shipping_cents integer not null default 0 check (shipping_cents >= 0),
  total_cents integer not null check (total_cents >= 0),
  coupon_code text,
  customer_snapshot jsonb not null default '{}',
  shipping_address jsonb,
  shipping_method jsonb,
  tracking_code text check (char_length(tracking_code) <= 60),
  notes text check (char_length(notes) <= 2000),
  public_token uuid not null unique default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (store_id, number),
  unique (store_id, id),
  check (total_cents = subtotal_cents - discount_cents + shipping_cents),
  foreign key (store_id, customer_id) references public.customers(store_id, id)
    on delete set null (customer_id)
);
create index on public.orders(store_id, created_at desc);
create unique index orders_payment_external_uniq on public.orders(payment_provider, payment_external_id)
  where payment_external_id is not null;

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null,
  order_id uuid not null,
  product_id uuid,
  variant_id uuid,
  product_name text not null,
  variant_label text,
  unit_price_cents integer not null check (unit_price_cents >= 0),
  quantity integer not null check (quantity between 1 and 999),
  total_cents integer generated always as (unit_price_cents * quantity) stored,
  foreign key (store_id, order_id) references public.orders(store_id, id) on delete cascade,
  foreign key (store_id, product_id) references public.products(store_id, id) on delete set null (product_id),
  foreign key (store_id, variant_id) references public.product_variants(store_id, id) on delete set null (variant_id)
);
create index on public.order_items(order_id);

-- Número sequencial de pedido por loja (#1, #2, ...)
create function private.assign_order_number() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into private.store_counters as c (store_id, last_order_number)
  values (new.store_id, 1)
  on conflict (store_id) do update set last_order_number = c.last_order_number + 1
  returning c.last_order_number into new.number;
  return new;
end $$;
create trigger orders_number before insert on public.orders
  for each row execute function private.assign_order_number();

-- ---------------------------------------------------------------------
-- Auditoria (append-only)
-- ---------------------------------------------------------------------
create function private.audit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_new jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  v_old jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  v_row jsonb := coalesce(v_new, v_old);
  v_data jsonb;
begin
  if tg_op = 'UPDATE' then
    select jsonb_object_agg(key, value) into v_data
      from jsonb_each(v_new) where v_old -> key is distinct from value and key <> 'updated_at';
    if v_data is null then return new; end if;
  else
    v_data := v_row;
  end if;
  insert into public.audit_log (store_id, actor_id, action, entity, entity_id, data)
  values (
    coalesce((v_row ->> 'store_id')::uuid, case when tg_table_name = 'stores' then (v_row ->> 'id')::uuid end),
    auth.uid(), lower(tg_op), tg_table_name, coalesce(v_row ->> 'id', v_row ->> 'user_id'), v_data);
  return coalesce(new, old);
end $$;

-- ---------------------------------------------------------------------
-- Triggers comuns
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['profiles','plans','templates','stores','subscriptions','implementation_requests',
    'categories','products','product_variants','banners','store_pages','coupons','customers','orders']
  loop
    execute format('create trigger set_updated_at before update on public.%I
      for each row execute function private.set_updated_at()', t);
  end loop;

  foreach t in array array['subscriptions','categories','products','product_images','product_variants',
    'banners','store_pages','coupons','customers','orders','order_items','store_members']
  loop
    execute format('create trigger store_id_immutable before update of store_id on public.%I
      for each row execute function private.prevent_store_id_change()', t);
  end loop;

  -- clientes ficam fora da auditoria (minimização LGPD)
  foreach t in array array['stores','store_members','platform_admins','subscriptions','plans',
    'products','product_variants','coupons','orders']
  loop
    execute format('create trigger audit after insert or update or delete on public.%I
      for each row execute function private.audit()', t);
  end loop;
end $$;

-- Perfil criado automaticamente no cadastro
create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, left(new.raw_user_meta_data ->> 'full_name', 120))
  on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

-- ---------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.platform_admins enable row level security;
alter table public.plans enable row level security;
alter table public.templates enable row level security;
alter table public.stores enable row level security;
alter table public.store_members enable row level security;
alter table public.subscriptions enable row level security;
alter table public.implementation_requests enable row level security;
alter table public.audit_log enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_images enable row level security;
alter table public.product_variants enable row level security;
alter table public.banners enable row level security;
alter table public.store_pages enable row level security;
alter table public.coupons enable row level security;
alter table public.customers enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

-- Perfis
create policy profiles_self on public.profiles for select to authenticated
  using (id = (select auth.uid()) or private.is_platform_admin());
create policy profiles_self_update on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy platform_admins_read on public.platform_admins for select to authenticated
  using (user_id = (select auth.uid()) or private.is_platform_admin());

-- Planos e templates: leitura pública dos ativos; escrita só admin
create policy plans_read on public.plans for select to anon, authenticated
  using (active or private.is_platform_admin());
create policy plans_admin on public.plans for all to authenticated
  using (private.is_platform_admin()) with check (private.is_platform_admin());
create policy templates_read on public.templates for select to anon, authenticated
  using (active or private.is_platform_admin());
create policy templates_admin on public.templates for all to authenticated
  using (private.is_platform_admin()) with check (private.is_platform_admin());

-- Lojas
create policy stores_read on public.stores for select to anon, authenticated
  using (status = 'active' or private.can_manage(id));
create policy stores_owner_update on public.stores for update to authenticated
  using (private.is_store_owner(id) or private.is_platform_admin())
  with check (private.is_store_owner(id) or private.is_platform_admin());

create policy store_members_read on public.store_members for select to authenticated
  using (user_id = (select auth.uid()) or private.is_store_owner(store_id) or private.is_platform_admin());

create policy subscriptions_read on public.subscriptions for select to authenticated
  using (private.is_store_owner(store_id) or private.is_platform_admin());

create policy implementation_admin on public.implementation_requests for all to authenticated
  using (private.is_platform_admin()) with check (private.is_platform_admin());

create policy audit_read on public.audit_log for select to authenticated
  using (private.is_platform_admin() or (store_id is not null and private.is_store_owner(store_id)));

-- Tabelas de loja: membros gerenciam a própria loja
do $$
declare t text;
begin
  foreach t in array array['categories','products','product_images','product_variants','banners',
    'store_pages','coupons','customers','orders','order_items']
  loop
    execute format('create policy %I on public.%I for all to authenticated
      using (private.can_manage(store_id)) with check (private.can_manage(store_id))', t || '_manage', t);
  end loop;
end $$;

-- Vitrine pública (somente lojas ativas e itens publicados)
create policy categories_public on public.categories for select to anon, authenticated
  using (private.store_is_public(store_id));
create policy products_public on public.products for select to anon, authenticated
  using (status = 'active' and private.store_is_public(store_id));
create policy product_images_public on public.product_images for select to anon, authenticated
  using (exists (select 1 from public.products p where p.id = product_id
                 and p.status = 'active' and private.store_is_public(p.store_id)));
create policy product_variants_public on public.product_variants for select to anon, authenticated
  using (active and exists (select 1 from public.products p where p.id = product_id
                 and p.status = 'active' and private.store_is_public(p.store_id)));
create policy banners_public on public.banners for select to anon, authenticated
  using (active and private.store_is_public(store_id));
create policy store_pages_public on public.store_pages for select to anon, authenticated
  using (published and private.store_is_public(store_id));

-- ---------------------------------------------------------------------
-- Grants explícitos (o que cada papel PODE tentar; RLS decide as linhas)
-- ---------------------------------------------------------------------
revoke all on all tables in schema public from anon, authenticated;
revoke all on all tables in schema private from anon, authenticated;
grant all on all tables in schema public to service_role;
grant all on all tables in schema private to service_role;
grant usage on all sequences in schema public to service_role;

grant select on public.plans, public.templates, public.stores, public.categories, public.products,
  public.product_images, public.product_variants, public.banners, public.store_pages to anon, authenticated;

grant select on public.profiles, public.platform_admins, public.store_members, public.subscriptions,
  public.audit_log, public.coupons, public.customers, public.orders, public.order_items,
  public.implementation_requests to authenticated;

grant update (full_name, phone) on public.profiles to authenticated;
-- status e plano da loja NÃO são editáveis pela lojista (somente via RPC)
grant update (name, template_id, theme, logo_path, settings, contact_email) on public.stores to authenticated;
grant insert, update, delete on public.categories, public.products, public.product_images,
  public.product_variants, public.banners, public.store_pages to authenticated;
grant insert, update, delete on public.plans, public.templates, public.implementation_requests to authenticated;
-- pedidos: lojista só altera andamento; criação é feita pelo servidor
grant update (status, tracking_code, notes) on public.orders to authenticated;
grant update (name, phone, accepts_marketing) on public.customers to authenticated;
-- cupom: contador de uso é controlado pelo servidor
grant insert, delete on public.coupons to authenticated;
grant update (code, type, value, min_order_cents, max_uses, starts_at, ends_at, active) on public.coupons to authenticated;

-- ---------------------------------------------------------------------
-- RPCs (API pública controlada)
-- ---------------------------------------------------------------------
create function public.is_slug_available(p_slug text) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_slug ~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$'
     and not exists (select 1 from public.stores where slug = p_slug);
$$;

create function public.create_store(p_name text, p_slug text, p_template_code text default 'minimal')
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_store uuid;
  v_plan uuid;
  v_template uuid;
begin
  if v_uid is null then raise exception 'não autenticado' using errcode = '42501'; end if;
  if (select count(*) from public.store_members where user_id = v_uid and role = 'owner') >= 3 then
    raise exception 'limite de lojas por conta atingido' using errcode = 'P0001';
  end if;
  select id into v_plan from public.plans where code = 'essencial' and active;
  select id into v_template from public.templates where code = p_template_code and active;
  if v_template is null then raise exception 'template inválido' using errcode = 'P0001'; end if;

  insert into public.stores (slug, name, plan_id, template_id, theme)
  select lower(p_slug), p_name, v_plan, v_template, t.default_theme from public.templates t where t.id = v_template
  returning id into v_store;
  insert into public.store_members (store_id, user_id, role) values (v_store, v_uid, 'owner');
  insert into public.subscriptions (store_id, plan_id, status) values (v_store, v_plan, 'trialing');
  return v_store;
end $$;

-- Lojista publica a própria loja (rascunho -> ativa). Loja suspensa não volta sozinha.
create function public.publish_store(p_store_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_store_owner(p_store_id) then raise exception 'sem permissão' using errcode = '42501'; end if;
  update public.stores set status = 'active' where id = p_store_id and status = 'draft';
  if not found then raise exception 'loja não pode ser publicada no estado atual' using errcode = 'P0001'; end if;
end $$;

create function public.admin_set_store_status(p_store_id uuid, p_status public.store_status) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_platform_admin() then raise exception 'sem permissão' using errcode = '42501'; end if;
  update public.stores set status = p_status where id = p_store_id;
end $$;

create function public.admin_set_store_plan(p_store_id uuid, p_plan_code text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_plan uuid;
begin
  if not private.is_platform_admin() then raise exception 'sem permissão' using errcode = '42501'; end if;
  select id into strict v_plan from public.plans where code = p_plan_code;
  update public.stores set plan_id = v_plan where id = p_store_id;
  update public.subscriptions set plan_id = v_plan where store_id = p_store_id;
end $$;

grant execute on function public.is_slug_available(text) to anon, authenticated;
grant execute on function public.create_store(text, text, text), public.publish_store(uuid),
  public.admin_set_store_status(uuid, public.store_status), public.admin_set_store_plan(uuid, text)
  to authenticated;

-- ---------------------------------------------------------------------
-- Dados de referência
-- ---------------------------------------------------------------------
insert into public.plans (code, name, price_cents, max_products, position, features) values
  ('essencial', 'Essencial', 9900, 100, 1, '{"custom_domain": false}'),
  ('profissional', 'Profissional', 14900, null, 2, '{"custom_domain": true}');

insert into public.templates (code, name, description, position, default_theme) values
  ('elegance', 'Elegance', 'Moda feminina, acessórios e lojas sofisticadas', 1,
    '{"primary":"#1F1A17","secondary":"#F5EFE6","accent":"#B08D57","font_heading":"Playfair Display","font_body":"Inter","radius":"0.25rem"}'),
  ('minimal', 'Minimal', 'Visual limpo e moderno', 2,
    '{"primary":"#111111","secondary":"#FFFFFF","accent":"#111111","font_heading":"Inter","font_body":"Inter","radius":"0.5rem"}'),
  ('boutique', 'Boutique', 'Identidade visual mais expressiva', 3,
    '{"primary":"#7A2E4D","secondary":"#FFF5F7","accent":"#E8A0B4","font_heading":"DM Serif Display","font_body":"DM Sans","radius":"1rem"}'),
  ('active', 'Active', 'Moda fitness e esportiva', 4,
    '{"primary":"#5B4636","secondary":"#F7F3EE","accent":"#C8A27A","font_heading":"Montserrat","font_body":"Inter","radius":"0.75rem"}');
