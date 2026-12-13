const { chromium } = require('playwright');
// Teste do painel admin. Requer: usuária admin (em platform_admins) e lojista com a loja "Loja Admin Teste".
// E2E_PASSWORD=... E2E_URL=http://localhost:5173 node tests/e2e/admin.e2e.cjs  (somente em projeto de teste)
const B = process.env.E2E_URL || 'http://localhost:5173', pw = process.env.E2E_PASSWORD;
(async () => {
  const b = await chromium.launch(); const errs = [];
  const login = async (email) => { const c = await b.newContext({ viewport: { width: 390, height: 844 } }); const p = await c.newPage();
    p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    await p.goto(B + '/entrar?voltar=/admin'); await p.getByLabel('E-mail').fill(email); await p.getByLabel('Senha').fill(pw);
    await p.getByRole('button', { name: 'Entrar' }).click(); return p; };
  const ok = s => console.log('ok -', s);
  let p = await login('e2e-lojista@lojafacil.invalid');
  await p.getByText('Acesso restrito à administração').waitFor(); ok('lojista é barrada no admin');
  p = await login('e2e-admin@lojafacil.invalid');
  await p.getByText('Receita mensal').waitFor(); ok('admin vê indicadores');
  await p.screenshot({ path: require('os').tmpdir() + '/admin-geral.png' });
  await p.getByRole('link', { name: 'Lojas' }).click();
  await p.getByText('Loja Admin Teste').waitFor(); await p.getByText('e2e-lojista@lojafacil.invalid', { exact: false }).waitFor(); ok('lista mostra loja e e-mail da dona');
  await p.getByRole('button', { name: 'Suspender' }).click(); await p.getByText('"Loja Admin Teste": Suspensa.').waitFor(); ok('suspender loja');
  await p.getByRole('button', { name: 'Reativar' }).click(); await p.getByText('"Loja Admin Teste": No ar.').waitFor(); ok('reativar loja');
  await p.getByLabel('Plano de Loja Admin Teste').selectOption('profissional'); await p.getByText('plano atualizado').waitFor(); ok('mudar plano');
  await p.screenshot({ path: require('os').tmpdir() + '/admin-lojas.png' });
  await p.getByRole('link', { name: 'Implantações' }).click();
  await p.getByRole('button', { name: 'Nova implantação' }).click();
  await p.getByLabel('Nome da cliente').fill('Cliente Teste E2E'); await p.getByLabel('Valor combinado (R$)').fill('350,00');
  await p.getByRole('button', { name: 'Salvar' }).click(); await p.getByText('Cliente Teste E2E').waitFor(); ok('registrar implantação');
  await p.getByLabel('Andamento de Cliente Teste E2E').selectOption('delivered'); await p.getByText('R$ 350,00 entregues').waitFor(); ok('marcar implantação como entregue');
  console.log(errs.length ? 'ERROS: ' + errs.join('|') : 'sem erros de página'); await b.close();
})().catch(e => { console.error('FALHOU:', e.message.split('\n')[0]); process.exit(1); });
