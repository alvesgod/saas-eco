-- Testes de isolamento multi-tenant e permissões.
-- Qualquer falha aborta (ON_ERROR_STOP). Cada teste imprime "ok - ...".
\set ON_ERROR_STOP on
\set QUIET on
set client_min_messages = notice;

create schema tests;
grant usage on schema tests to anon, authenticated, service_role;

create function tests.ok(cond boolean, msg text) returns void language plpgsql as $$
begin
  if cond is not true then raise exception 'FALHOU: %', msg; end if;
  raise notice 'ok - %', msg;
end $$;

-- Executa SQL e exige que dê erro
create function tests.throws(sql text, msg text) returns void language plpgsql as $$
begin
  begin execute sql;
  exception when others then raise notice 'ok - % (bloqueado: %)', msg, sqlerrm; return; end;
  raise exception 'FALHOU (deveria ter sido bloqueado): %', msg;
end $$;

-- Executa SQL e retorna linhas afetadas
create function tests.affected(sql text) returns int language plpgsql as $$
declare n int; begin execute sql; get diagnostics n = row_count; return n; end $$;

grant execute on all functions in schema tests to anon, authenticated, service_role;

-- Permissões de execução: anônimo só pode chamar o que é público
select tests.ok(not exists (
  select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname not like '\_shim%'
    and has_function_privilege('anon', p.oid, 'execute')
    and p.proname not in ('is_slug_available', 'place_order', 'get_public_order')), 'anônimo não executa funções restritas (admin, criar loja)');

-- Usuários de teste
insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'ana@teste.dev', '{"full_name":"Ana","terms_version":"2026-12-13"}'),
  ('bbbbbbbb-0000-0000-0000-000000000002', 'bia@teste.dev', '{"full_name":"Bia"}'),
  ('cccccccc-0000-0000-0000-000000000003', 'staff@teste.dev', '{}'),
  ('dddddddd-0000-0000-0000-000000000004', 'admin@teste.dev', '{}');
insert into public.platform_admins values ('dddddddd-0000-0000-0000-000000000004');

select tests.ok((select count(*) = 4 from public.profiles), 'perfil criado automaticamente no cadastro');
select tests.ok((select terms_version = '2026-12-13' and terms_accepted_at is not null from public.profiles
  where id = 'aaaaaaaa-0000-0000-0000-000000000001'), 'aceite dos termos registrado no cadastro com data');

-- ===== Ana cria loja =====
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001"}', false);
select public.create_store('Loja da Ana', 'loja-ana', 'active') as store_a \gset
select tests.ok(:'store_a' is not null, 'lojista cria a própria loja');
select tests.throws($$select public.create_store('Loja X', 'admin', 'minimal')$$, 'slug reservado recusado');
select tests.throws($$select public.create_store('Loja X', 'loja-ana', 'minimal')$$, 'slug duplicado recusado');
select tests.throws($$select public.create_store('Loja X', 'Loja_Invalida', 'minimal')$$, 'slug inválido recusado');

insert into public.categories (store_id, name, slug) values (:'store_a', 'Tops', 'tops') returning id as cat_a \gset
insert into public.products (store_id, category_id, name, slug, price_cents, status, featured)
  values (:'store_a', :'cat_a', 'Top Fitness', 'top-fitness', 12990, 'active', true) returning id as prod_a \gset
insert into public.products (store_id, name, slug, price_cents) values (:'store_a', 'Rascunho', 'rascunho', 100);
insert into public.product_variants (store_id, product_id, color, color_hex, stock)
  values (:'store_a', :'prod_a', 'Marrom', '#5B4636', 10) returning id as var_a \gset
insert into public.coupons (store_id, code, type, value) values (:'store_a', 'BEMVINDA10', 'percent', 10);
select tests.ok(true, 'lojista cadastra categoria, produto, variação e cupom');

select tests.throws(format($$update public.stores set status = 'active' where id = %L$$, :'store_a'),
  'lojista não altera status da loja diretamente');
select tests.throws(format($$update public.stores set plan_id = null where id = %L$$, :'store_a'),
  'lojista não altera o próprio plano');
select tests.throws(format($$select public.admin_set_store_status(%L, 'active')$$, :'store_a'),
  'lojista não usa funções de admin');
select tests.throws(format($$update public.coupons set used_count = 0 where store_id = %L$$, :'store_a'),
  'lojista não altera contador de uso do cupom');
select tests.throws(format($$insert into public.orders (store_id, subtotal_cents, total_cents) values (%L, 1, 1)$$, :'store_a'),
  'lojista não cria pedido direto (só servidor)');
select tests.throws($$insert into public.platform_admins values ('aaaaaaaa-0000-0000-0000-000000000001')$$,
  'lojista não se promove a admin');
select tests.throws($$update public.profiles set terms_accepted_at = '2000-01-01'$$, 'data do aceite não pode ser forjada');
select public.accept_terms('2027-01-01');
select tests.ok((select terms_version = '2027-01-01' from public.profiles where id = auth.uid()), 'lojista aceita nova versão dos termos');
select tests.throws($$select public.accept_terms('qualquer')$$, 'versão de termos inválida recusada');
select tests.throws($$select * from public.admin_list_stores()$$, 'lojista não lista lojas da plataforma');
select tests.throws($$select public.admin_metrics()$$, 'lojista não vê indicadores da plataforma');

-- ===== Bia cria outra loja =====
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-0000-0000-000000000002"}', false);
select public.create_store('Loja da Bia', 'loja-bia', 'elegance') as store_b \gset
insert into public.categories (store_id, name, slug) values (:'store_b', 'Bolsas', 'bolsas') returning id as cat_b \gset

select tests.ok((select count(*) = 0 from public.stores where id = :'store_a'), 'Bia não vê loja rascunho da Ana');
select tests.ok((select count(*) = 0 from public.products where store_id = :'store_a'), 'Bia não vê produtos da Ana');
select tests.ok((select count(*) = 0 from public.coupons where store_id = :'store_a'), 'Bia não vê cupons da Ana');
select tests.ok((select count(*) = 0 from public.subscriptions where store_id = :'store_a'), 'Bia não vê assinatura da Ana');
select tests.ok((select count(*) = 0 from public.audit_log where store_id = :'store_a'), 'Bia não vê auditoria da Ana');
select tests.ok((select count(*) = 0 from public.store_members where store_id = :'store_a'), 'Bia não vê equipe da Ana');
select tests.throws(format($$insert into public.products (store_id, name, slug, price_cents) values (%L, 'Invasor', 'invasor', 1)$$, :'store_a'),
  'Bia não cria produto na loja da Ana');
select tests.ok(tests.affected(format($$update public.products set price_cents = 1 where id = %L$$, :'prod_a')) = 0,
  'Bia não altera produto da Ana');
select tests.ok(tests.affected(format($$delete from public.products where id = %L$$, :'prod_a')) = 0,
  'Bia não apaga produto da Ana');
select tests.ok(tests.affected(format($$update public.stores set name = 'hack' where id = %L$$, :'store_a')) = 0,
  'Bia não renomeia loja da Ana');
select tests.throws(format($$insert into public.products (store_id, category_id, name, slug, price_cents) values (%L, %L, 'P', 'p', 1)$$, :'store_b', :'cat_a'),
  'produto da Bia não pode usar categoria da Ana (FK composta)');
select tests.throws(format($$insert into public.product_variants (store_id, product_id, stock) values (%L, %L, 1)$$, :'store_b', :'prod_a'),
  'variação da Bia não pode apontar para produto da Ana');
select tests.throws(format($$insert into public.product_images (store_id, product_id, path) values (%L, %L, 'x.jpg')$$, :'store_b', :'prod_a'),
  'imagem fora da pasta da loja recusada');

-- Ana não pode mover produto para a loja da Bia
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001"}', false);
select tests.throws(format($$update public.products set store_id = %L where id = %L$$, :'store_b', :'prod_a'),
  'store_id de produto é imutável');

-- ===== Visitante anônimo =====
reset role;
set role anon;
select set_config('request.jwt.claims', '', false);
select tests.ok((select count(*) = 0 from public.stores), 'anônimo não vê lojas em rascunho');

set role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001"}', false);
select public.publish_store(:'store_a');
select tests.ok(true, 'dona publica a própria loja');

set role anon;
select set_config('request.jwt.claims', '', false);
select tests.ok((select count(*) = 1 from public.stores), 'anônimo vê loja ativa');
select tests.ok((select count(*) = 1 from public.products), 'anônimo vê só produto publicado (não rascunho)');
select tests.ok((select count(*) = 1 from public.product_variants), 'anônimo vê variações do produto publicado');
select tests.ok((select count(*) = 5 from public.templates), 'anônimo vê templates');
select tests.throws($$select * from public.coupons$$, 'anônimo não lê cupons');
select tests.throws($$select * from public.orders$$, 'anônimo não lê pedidos');
select tests.throws($$select * from public.customers$$, 'anônimo não lê clientes');
select tests.throws($$select * from public.subscriptions$$, 'anônimo não lê assinaturas');
select tests.throws($$select * from private.store_counters$$, 'anônimo não acessa schema privado');
select tests.throws(format($$insert into public.products (store_id, name, slug, price_cents) values (%L, 'X', 'x', 1)$$, :'store_a'),
  'anônimo não cria produto');
select tests.throws(format($$select public.create_store('Loja X', 'loja-x', 'minimal')$$), 'anônimo não cria loja');
select tests.ok(public.is_slug_available('loja-nova') and not public.is_slug_available('loja-ana'),
  'verificação de disponibilidade de endereço');

-- ===== Equipe (staff) =====
reset role;
insert into public.store_members values (:'store_a', 'cccccccc-0000-0000-0000-000000000003', 'staff');
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"cccccccc-0000-0000-0000-000000000003"}', false);
select tests.ok((select count(*) = 2 from public.products where store_id = :'store_a'), 'funcionária vê produtos da loja');
select tests.ok(tests.affected(format($$update public.stores set name = 'Outro' where id = %L$$, :'store_a')) = 0,
  'funcionária não altera configurações da loja');
select tests.ok((select count(*) = 0 from public.subscriptions), 'funcionária não vê assinatura');

-- ===== Pedidos (como servidor/service_role) =====
reset role;
set role service_role;
insert into public.orders (store_id, subtotal_cents, total_cents) values (:'store_a', 12990, 12990);
insert into public.orders (store_id, subtotal_cents, total_cents) values (:'store_a', 100, 100);
insert into public.orders (store_id, subtotal_cents, total_cents) values (:'store_b', 100, 100);
select tests.ok((select array_agg(number order by number) = '{1,2}' from public.orders where store_id = :'store_a')
  and (select number = 1 from public.orders where store_id = :'store_b'), 'numeração de pedidos independente por loja');
select tests.throws(format($$insert into public.orders (store_id, subtotal_cents, shipping_cents, total_cents) values (%L, 100, 10, 50)$$, :'store_a'),
  'total do pedido precisa fechar com subtotal - desconto + frete');
select tests.throws(format($$update public.product_variants set stock = -1 where id = %L$$, :'var_a'), 'estoque não fica negativo');

set role authenticated;
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-0000-0000-000000000002"}', false);
select tests.ok((select count(*) = 1 from public.orders), 'Bia vê só o próprio pedido');
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001"}', false);
select tests.ok(tests.affected($$update public.orders set status = 'preparing'$$) = 2, 'Ana atualiza só os pedidos dela');
select tests.throws($$update public.orders set total_cents = 1$$, 'lojista não altera valor do pedido');

-- ===== Storage =====
select tests.ok(tests.affected(format($$insert into storage.objects (bucket_id, name) values ('store-assets', %L)$$, :'store_a' || '/logo.png')) = 1,
  'Ana envia arquivo na pasta da própria loja');
select tests.throws(format($$insert into storage.objects (bucket_id, name) values ('store-assets', %L)$$, :'store_b' || '/logo.png'),
  'Ana não envia arquivo na pasta da Bia');
select tests.throws($$insert into storage.objects (bucket_id, name) values ('store-assets', 'solto.png')$$,
  'arquivo fora de pasta de loja recusado');
select tests.throws($$insert into storage.objects (bucket_id, name) values ('store-assets', 'nao-e-uuid/x.png')$$,
  'pasta inválida recusada');
reset role;
insert into storage.objects (bucket_id, name) values ('store-assets', :'store_b' || '/foto-bia.png');
set role authenticated;
select tests.ok((select count(*) = 1 from storage.objects), 'Ana lista só os arquivos da própria loja');
select tests.ok(tests.affected(format($$delete from storage.objects where name = %L$$, :'store_b' || '/foto-bia.png')) = 0,
  'Ana não apaga arquivo da Bia');
select tests.ok(tests.affected(format($$delete from storage.objects where name = %L$$, :'store_a' || '/logo.png')) = 1,
  'Ana apaga arquivo da própria loja');

-- ===== Admin da plataforma =====
select set_config('request.jwt.claims', '{"sub":"dddddddd-0000-0000-0000-000000000004"}', false);
select tests.ok((select count(*) = 2 from public.stores), 'admin vê todas as lojas');
select tests.ok((select count(*) = 3 from public.orders), 'admin vê todos os pedidos');
select tests.ok((select count(*) = 2 from public.admin_list_stores() where owner_email like '%@teste.dev'), 'admin lista lojas com e-mail da dona');
select tests.ok((select (public.admin_metrics() ->> 'stores_total')::int = 2), 'admin vê indicadores');
select public.admin_set_store_status(:'store_a', 'suspended');
select tests.ok(true, 'admin suspende loja');
select tests.ok((select count(*) >= 1 from public.audit_log where entity = 'stores' and data ? 'status'
  and actor_id = 'dddddddd-0000-0000-0000-000000000004'), 'suspensão registrada na auditoria com autor');
select tests.throws($$delete from public.audit_log$$, 'auditoria não pode ser apagada');

set role anon;
select set_config('request.jwt.claims', '', false);
select tests.ok((select count(*) = 0 from public.stores) and (select count(*) = 0 from public.products),
  'loja suspensa some da vitrine');

set role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001"}', false);
select tests.throws(format($$select public.publish_store(%L)$$, :'store_a'), 'lojista não reativa loja suspensa');

reset role;
\echo
\echo 'TODOS OS TESTES DE SEGURANÇA PASSARAM'
