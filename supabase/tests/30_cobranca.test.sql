-- Testes: plano Fundadora e cobrança manual (só admin da plataforma)
\set ON_ERROR_STOP on
\set QUIET on
set client_min_messages = notice;

insert into auth.users (id, email, raw_user_meta_data) values
  ('99999999-0000-0000-0000-000000000009', 'fer@teste.dev', '{}');

set role authenticated;
select set_config('request.jwt.claims', '{"sub":"99999999-0000-0000-0000-000000000009"}', false);
select public.create_store('Loja da Fer', 'loja-fer', 'brilho') as sf \gset

select tests.throws(format($$select public.admin_register_payment(%L)$$, :'sf'), 'lojista não registra pagamento da própria mensalidade');
select tests.throws(format($$select public.admin_set_subscription(%L, 'active')$$, :'sf'), 'lojista não muda status da assinatura');
select tests.throws(format($$select public.admin_set_store_plan(%L, 'fundadora')$$, :'sf'), 'lojista não troca o próprio plano');
select tests.throws($$select * from public.admin_list_stores()$$, 'lojista não lista lojas');
select tests.throws(format($$update public.subscriptions set status = 'active' where store_id = %L$$, :'sf'), 'lojista não altera assinatura direto');

-- Admin da plataforma (criado no teste 10)
select set_config('request.jwt.claims', '{"sub":"dddddddd-0000-0000-0000-000000000004"}', false);
select public.admin_set_store_plan(:'sf', 'fundadora');
select tests.ok((select p.code from public.stores s join public.plans p on p.id = s.plan_id where s.id = :'sf') = 'fundadora', 'admin coloca loja no plano Fundadora');
select public.admin_set_subscription(:'sf', 'trialing', (current_date + 30));
select tests.ok((select trial_ends_at::date from public.subscriptions where store_id = :'sf') = current_date + 30, 'admin define 1º mês grátis');
select public.admin_register_payment(:'sf') as due \gset
select tests.ok((select status from public.subscriptions where store_id = :'sf') = 'active', 'pagamento ativa a assinatura');
select tests.ok(:'due'::date = (current_date + 30 + interval '1 month')::date, 'vencimento conta a partir do fim do mês grátis');
select tests.ok((select plan_price_cents from public.admin_list_stores() where id = :'sf') = 7900, 'lista mostra preço Fundadora R$ 79');
select tests.throws(format($$select public.admin_register_payment(%L, 0)$$, :'sf'), 'meses inválidos recusados');

reset role;
\echo
\echo 'TESTES DE COBRANÇA PASSARAM'
