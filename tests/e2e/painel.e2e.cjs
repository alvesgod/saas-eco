const { chromium, devices } = require('playwright');
// Teste de ponta a ponta do painel (celular). Uso:
//   E2E_EMAIL=... E2E_PASSWORD=... E2E_URL=http://localhost:5173 node tests/e2e/painel.e2e.cjs
// A usuária precisa existir, com e-mail confirmado e SEM loja. Rode só em projeto de teste.
const BASE = process.env.E2E_URL || 'http://localhost:5173';
const OUT = process.env.E2E_OUT || require('os').tmpdir();
(async () => {
  const pw = process.env.E2E_PASSWORD;
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ ...devices['iPhone 13'] })).newPage();
  const errors = []; page.on('console', m => m.type() === 'error' && errors.push(m.text()));
  const step = (s) => console.log('ok -', s);
  await page.goto(BASE + '/painel');
  await page.waitForURL(/\/entrar\?voltar=/); step('painel sem login manda para Entrar');
  await page.getByLabel('E-mail').fill(process.env.E2E_EMAIL);
  await page.getByLabel('Senha').fill('senha-errada');
  await page.getByRole('button', { name: 'Entrar' }).click();
  await page.getByText('E-mail ou senha incorretos.').waitFor(); step('senha errada mostra mensagem amigável');
  await page.getByLabel('Senha').fill(pw);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await page.getByText('Como sua loja se chama?').waitFor(); step('login abre o assistente de nova loja');
  await page.getByLabel('Nome da loja').fill('Loja Teste E2E');
  await page.getByText('Endereço disponível ✓').waitFor(); step('endereço gerado e verificado: loja-teste-e2e');
  await page.screenshot({ path: OUT + '/1-nome.png' });
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('radio', { name: /Active/ }).click();
  await page.screenshot({ path: OUT + '/2-modelo.png' });
  await page.getByRole('button', { name: 'Criar minha loja' }).click();
  await page.getByText('Rascunho — só você vê').waitFor(); step('loja criada como rascunho');
  await page.getByRole('button', { name: 'Colocar loja no ar' }).click();
  await page.getByText('No ar').waitFor(); step('loja publicada');
  await page.screenshot({ path: OUT + '/3-painel.png' });
  await page.getByRole('button', { name: 'Sair' }).click();
  await page.getByRole('heading', { name: 'Entrar' }).waitFor({ timeout: 10000 });
  await page.goto(BASE + '/painel');
  await page.getByRole('heading', { name: 'Entrar' }).waitFor({ timeout: 10000 }); step('sair encerra a sessão');
  console.log(errors.length ? 'ERROS NO CONSOLE: ' + errors.join(' | ') : 'sem erros no console');
  await browser.close();
})().catch(e => { console.error('FALHOU:', e.message); process.exit(1); });
