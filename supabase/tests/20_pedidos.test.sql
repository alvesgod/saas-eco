-- Testes da fase 9: pedidos criados só pelo servidor, preço recalculado, estoque e isolamento.
\set ON_ERROR_STOP on
\set QUIET on
set client_min_messages = notice;

insert into auth.users (id, email, raw_user_meta_data) values
  ('eeeeeeee-0000-0000-0000-000000000005', 'carla@teste.dev', '{}'),
  ('ffffffff-0000-0000-0000-000000000006', 'duda@teste.dev', '{}');

set role authenticated;
select set_config('request.jwt.claims', '{"sub":"eeeeeeee-0000-0000-0000-000000000005"}', false);
select public.create_store('Loja da Carla', 'loja-carla', 'boutique') as sc \gset
select public.publish_store(:'sc');
update public.stores set settings = '{"free_shipping_threshold_cents": 20000, "shipping": {"pickup_enabled": true, "delivery_fee_cents": 1500}}' where id = :'sc';
insert into public.products (store_id, name, slug, price_cents, status) values (:'sc', 'Bolsa', 'bolsa', 10000, 'active') returning id as pc \gset
insert into public.product_variants (store_id, product_id, color, stock) values (:'sc', :'pc', 'Preta', 2) returning id as vc \gset
insert into public.products (store_id, name, slug, price_cents, status) values (:'sc', 'Rascunho', 'rascunho', 500, 'draft') returning id as pd \gset
insert into public.product_variants (store_id, product_id, stock) values (:'sc', :'pd', 5) returning id as vd \gset

select set_config('request.jwt.claims', '{"sub":"ffffffff-0000-0000-0000-000000000006"}', false);
select public.create_store('Loja da Duda', 'loja-duda', 'minimal') as sd \gset
select public.publish_store(:'sd');
insert into public.products (store_id, name, slug, price_cents, status) values (:'sd', 'Óculos', 'oculos', 9900, 'active') returning id as pdd \gset
insert into public.product_variants (store_id, product_id, stock) values (:'sd', :'pdd', 3) returning id as vdd \gset

-- ===== Visitante =====
set role anon;
select set_config('request.jwt.claims', '', false);
\set cli '{"name":"Maria","phone":"(62) 99999-1111"}'
\set addr '{"method":"delivery","address":{"cep":"73800-000","street":"Rua A","number":"10","city":"Formosa","uf":"go"}}'

select public.place_order('loja-carla', format('[{"variant_id":"%s","quantity":1,"price_cents":1}]', :'vc')::jsonb, :'cli', :'addr') as o1 \gset
select tests.ok((:'o1'::jsonb ->> 'total_cents')::int = 11500, 'pedido criado com preço do banco + frete (preço enviado pelo navegador é ignorado)');
select tests.ok((:'o1'::jsonb ->> 'number')::int = 1, 'pedido recebe número sequencial da loja');
select public.place_order('loja-carla', format('[{"variant_id":"%s","quantity":2}]', :'vc')::jsonb, :'cli', '{"method":"pickup"}') as o2 \gset
select tests.ok((:'o2'::jsonb ->> 'total_cents')::int = 20000, 'retirada na loja sem frete');
select tests.ok((select (public.get_public_order((:'o2'::jsonb ->> 'token')::uuid) ->> 'number')::int = 2), 'cliente vê o pedido pelo link secreto');
select tests.ok(public.get_public_order(gen_random_uuid()) is null, 'link inventado não mostra pedido');
select tests.ok((select stock from public.product_variants where id = :'vc') = 2, 'pedido novo não baixa estoque (contra pedidos falsos)');

select tests.throws(format($$select public.place_order('loja-carla', '[{"variant_id":"%s","quantity":3}]', '{"name":"Maria","phone":"62999991111"}', '{"method":"pickup"}')$$, :'vc'), 'quantidade acima do estoque recusada');
select tests.throws(format($$select public.place_order('loja-carla', '[{"variant_id":"%s","quantity":1}]', '{"name":"Maria","phone":"62999991111"}', '{"method":"pickup"}')$$, :'vdd'), 'produto de outra loja recusado');
select tests.throws(format($$select public.place_order('loja-carla', '[{"variant_id":"%s","quantity":1}]', '{"name":"Maria","phone":"62999991111"}', '{"method":"pickup"}')$$, :'vd'), 'produto em rascunho recusado');
select tests.throws(format($$select public.place_order('loja-carla', '[{"variant_id":"%s","quantity":1}]', '{"name":"M","phone":"123"}', '{"method":"pickup"}')$$, :'vc'), 'dados da cliente validados');
select tests.throws(format($$select public.place_order('loja-carla', '[{"variant_id":"%s","quantity":1}]', '{"name":"Maria","phone":"62999991111"}', '{"method":"delivery","address":{"cep":"1"}}')$$, :'vc'), 'endereço incompleto recusado');
select tests.throws(format($$select public.place_order('loja-duda', '[{"variant_id":"%s","quantity":1}]', '{"name":"Maria","phone":"62999991111"}', '{"method":"pickup"}')$$, :'vdd'), 'retirada recusada quando a loja não oferece');
select tests.throws($$insert into public.orders (store_id, number, subtotal_cents, total_cents) values (gen_random_uuid(), 1, 0, 0)$$, 'visitante não insere pedido direto');
select tests.throws($$select count(*) from public.orders$$, 'visitante não lê pedidos');

-- frete grátis acima do valor
select public.place_order('loja-carla', format('[{"variant_id":"%s","quantity":2}]', :'vc')::jsonb, '{"name":"Rita","phone":"62988887777"}', :'addr') as o3 \gset
select tests.ok((:'o3'::jsonb ->> 'total_cents')::int = 20000, 'frete grátis acima do valor configurado');

-- anti-abuso: Maria já fez 2 pedidos nesta hora; pode mais 3, o 6º é bloqueado
select public.place_order('loja-carla', format('[{"variant_id":"%s","quantity":1}]', :'vc')::jsonb, :'cli', '{"method":"pickup"}') from generate_series(1,3);
select tests.throws(format($$select public.place_order('loja-carla', '[{"variant_id":"%s","quantity":1}]', '{"name":"Maria","phone":"62999991111"}', '{"method":"pickup"}')$$, :'vc'),
  'excesso de pedidos do mesmo telefone bloqueado');

-- ===== Lojista =====
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"ffffffff-0000-0000-0000-000000000006"}', false);
select tests.ok((select count(*) = 0 from public.orders), 'Duda não vê pedidos da Carla');
select tests.ok(tests.affected(format($$update public.orders set status = 'cancelled' where store_id = %L$$, :'sc')) = 0, 'Duda não altera pedidos da Carla');

select set_config('request.jwt.claims', '{"sub":"eeeeeeee-0000-0000-0000-000000000005"}', false);
select tests.ok((select count(*) >= 3 from public.orders where store_id = :'sc'), 'Carla vê os próprios pedidos');
select tests.throws(format($$update public.orders set total_cents = 1, subtotal_cents = 1 where store_id = %L$$, :'sc'), 'lojista não altera valores do pedido');
update public.orders set status = 'paid' where store_id = :'sc' and number = 2;
select tests.ok((select stock from public.product_variants where id = :'vc') = 0, 'confirmar pedido baixa o estoque');
select tests.throws(format($$update public.orders set status = 'paid' where store_id = %L and number = 1$$, :'sc'), 'confirmar sem estoque é recusado');
update public.orders set status = 'cancelled' where store_id = :'sc' and number = 2;
select tests.ok((select stock from public.product_variants where id = :'vc') = 2, 'cancelar pedido devolve o estoque');
update public.orders set status = 'preparing' where store_id = :'sc' and number = 1;
update public.orders set status = 'shipped' where store_id = :'sc' and number = 1;
select tests.ok((select stock from public.product_variants where id = :'vc') = 1, 'avançar o pedido não baixa estoque duas vezes');

reset role;
\echo
\echo 'TESTES DE PEDIDOS PASSARAM'
