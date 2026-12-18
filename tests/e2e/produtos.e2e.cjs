const { chromium, devices } = require('playwright');
// Teste ponta a ponta: configurações, cadastro de produto com fotos/cores, vitrine e exclusão.
// Requer usuária de teste confirmada SEM loja e as imagens de exemplo (E2E_IMG1, E2E_IMG2).
// E2E_EMAIL=... E2E_PASSWORD=... E2E_URL=http://localhost:5173 node tests/e2e/produtos.e2e.cjs  (somente em projeto de teste)
const B = process.env.E2E_URL || 'http://localhost:5173';
let P;
(async () => { const b = await chromium.launch(); const ctx = await b.newContext({ ...devices['iPhone 13'] }); const p = await ctx.newPage(); P = p;
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept()); const ok = s => console.log('ok -', s);
  await p.goto(B + '/entrar'); await p.getByLabel('E-mail').fill(process.env.E2E_EMAIL); await p.getByLabel('Senha').fill(process.env.E2E_PASSWORD);
  await p.getByRole('button', { name: 'Entrar' }).click();
  await p.getByLabel('Nome da loja').fill('Loja Produtos E2E'); await p.getByText('Endereço disponível ✓').waitFor();
  await p.getByRole('button', { name: 'Continuar' }).click(); await p.getByRole('button', { name: 'Criar minha loja' }).click();
  await p.getByRole('button', { name: 'Colocar loja no ar' }).click(); await p.getByText('No ar', { exact: true }).waitFor(); ok('loja criada e publicada');
  await p.getByRole('link', { name: 'Configurações' }).click();
  await p.getByLabel('WhatsApp da loja').fill('(62) 99999-8888'); await p.getByLabel('Frete grátis acima de (R$)').fill('399,00');
  await p.getByRole('button', { name: 'Salvar configurações' }).click(); await p.getByText('Configurações salvas.').waitFor(); ok('WhatsApp e frete grátis salvos');
  await p.getByRole('link', { name: 'Produtos' }).click(); await p.getByRole('link', { name: 'Novo produto' }).click();
  await p.locator('input[type=file]').setInputFiles([process.env.E2E_IMG1, process.env.E2E_IMG2]);
  await p.getByLabel('Nome do produto').fill('Legging Teste'); await p.getByLabel('Preço (R$)').fill('149,90'); await p.getByLabel('Preço “de” (opcional)').fill('179,90');
  await p.getByLabel('Ou crie uma nova categoria').fill('Leggings');
  await p.getByLabel('Nome da cor 1').fill('Marrom'); await p.getByLabel('Estoque 1').fill('5');
  await p.getByRole('button', { name: 'Adicionar outra cor ou tamanho' }).click();
  await p.getByLabel('Nome da cor 2').fill('Preto'); await p.getByLabel('Estoque 2').fill('0');
  await p.getByLabel('Destaque na página inicial').check();
  await p.screenshot({ path: require('os').tmpdir() + '/form.png', fullPage: true });
  await p.getByRole('button', { name: 'Salvar produto' }).click();
  await p.getByText('Legging Teste ★').waitFor({ timeout: 20000 }); ok('produto salvo com 2 fotos e 2 cores');
  await p.getByText('5 em estoque').waitFor(); ok('estoque total exibido na lista');
  await p.getByText('Legging Teste ★').click(); await p.getByLabel('Preço (R$)').waitFor();
  if (await p.getByLabel('Preço (R$)').inputValue() !== '149,90') throw new Error('preço não carregou na edição'); ok('edição carrega os dados');
  // Vitrine como visitante
  const v = await (await b.newContext({ ...devices['iPhone 13'] })).newPage(); v.on('pageerror', e => errs.push(e.message));
  await v.goto(B + '/loja/loja-produtos-e2e'); await v.getByText('FRETE GRÁTIS ACIMA DE').waitFor(); ok('vitrine mostra faixa de frete grátis');
  await v.getByText('Destaques').waitFor(); await v.getByRole('tab', { name: 'Leggings' }).waitFor(); ok('vitrine mostra destaques e categoria');
  await v.screenshot({ path: require('os').tmpdir() + '/vitrine.png' });
  await v.getByRole('link', { name: /Legging Teste/ }).first().click();
  await v.getByRole('heading', { name: 'Legging Teste' }).waitFor();
  const href = await v.getByRole('link', { name: /Fale com a loja no WhatsApp/ }).getAttribute('href');
  if (!href.startsWith('https://wa.me/5562999998888?text=')) throw new Error('link whatsapp errado: ' + href); ok('link de dúvidas no WhatsApp da loja');
  await v.getByRole('radio', { name: /Preto \(esgotado\)/ }).click(); await v.getByText('Esgotado nesta opção').waitFor(); ok('cor sem estoque aparece como esgotada');
  // compra: sacola -> finalizar -> pedido
  await v.getByRole('radio', { name: /Marrom/ }).click(); await v.getByRole('button', { name: 'Adicionar à sacola' }).click();
  await v.getByRole('link', { name: 'Ver sacola (1)' }).click(); await v.getByText('Subtotal').waitFor(); ok('produto vai para a sacola');
  await v.getByRole('button', { name: /Aumentar/ }).click(); await v.getByText('R$ 299,80').waitFor(); ok('quantidade ajusta o subtotal');
  await v.getByRole('link', { name: 'Finalizar pedido' }).click();
  await v.getByLabel('Nome').fill('Maria Teste'); await v.getByLabel('WhatsApp com DDD').fill('(61) 98888-7777');
  await v.getByLabel('CEP').fill('73800-000'); await v.getByLabel('Rua').fill('Rua das Flores'); await v.getByLabel('Número').fill('100');
  await v.getByLabel('Cidade').fill('Formosa'); await v.getByLabel('UF').fill('GO');
  await v.getByRole('button', { name: 'Enviar pedido' }).click(); await v.getByRole('heading', { name: 'Pedido recebido!' }).waitFor({ timeout: 20000 });
  const wa2 = await v.getByRole('link', { name: 'Enviar pedido pelo WhatsApp' }).getAttribute('href');
  if (!wa2.includes('5562999998888') || !decodeURIComponent(wa2).includes('#1')) throw new Error('whatsapp do pedido errado: ' + wa2);
  ok('pedido #1 criado e mensagem pronta para o WhatsApp da loja');
  await v.screenshot({ path: require('os').tmpdir() + '/pedido.png', fullPage: true });
  // painel: pedido aparece e confirmação baixa estoque
  await p.getByRole('link', { name: 'Pedidos' }).click(); await p.getByText('#1 · Maria Teste').click();
  await p.getByRole('button', { name: 'Confirmar pagamento' }).click(); await p.getByText('Pagamento confirmado').waitFor(); ok('lojista confirma o pedido no painel');
  await p.getByRole('link', { name: 'Produtos' }).click(); await p.getByText('3 em estoque').waitFor(); ok('confirmar pedido baixou o estoque (5 → 3)');
  await p.getByText('Legging Teste ★').click(); await p.getByLabel('Preço (R$)').waitFor();
  await v.screenshot({ path: require('os').tmpdir() + '/produto.png' });
  const r = await v.goto(B + '/loja/nao-existe-xyz'); await v.getByText('Loja não encontrada').waitFor(); ok('loja inexistente mostra aviso');
  // banners: cadastrar, ver na vitrine, link para a categoria, excluir
  await p.getByRole('link', { name: 'Banners' }).click(); await p.getByRole('button', { name: 'Novo banner' }).click();
  await p.locator('input[type=file]').setInputFiles(process.env.E2E_IMG1);
  await p.getByLabel('Título (opcional)').fill('Coleção E2E'); await p.getByLabel('Ao tocar no banner, abrir').selectOption('cat');
  await p.getByLabel('Categoria').selectOption('leggings'); await p.getByLabel('Texto do botão (opcional)').fill('Ver leggings');
  await p.getByRole('button', { name: 'Salvar banner' }).click(); await p.getByText('Visível na loja').waitFor({ timeout: 20000 }); ok('banner salvo');
  await v.goto(B + '/loja/loja-produtos-e2e'); await v.getByRole('heading', { name: 'Coleção E2E' }).click();
  await v.waitForURL(/\?c=leggings/); await v.locator('#produtos h2', { hasText: 'Leggings' }).waitFor(); ok('banner na vitrine leva à categoria');
  await p.getByRole('button', { name: 'Excluir' }).click(); await p.getByText('Visível na loja').waitFor({ state: 'detached' }); ok('banner excluído');
  await p.getByRole('link', { name: 'Produtos' }).click(); await p.getByText('Legging Teste ★').click(); await p.getByLabel('Preço (R$)').waitFor();
  // excluir produto
  await p.getByRole('button', { name: 'Excluir' }).click(); await p.getByText('0 produto(s)').waitFor(); ok('excluir produto (e fotos)');
  console.log(errs.length ? 'ERROS: ' + errs.join(' | ') : 'sem erros de página'); await b.close();
})().catch(async e => { console.error('FALHOU:', e.message.split('\n').slice(0,3).join(' / ')); if (P) { console.log('URL', P.url()); await P.screenshot({ path: require('os').tmpdir() + '/fail.png', fullPage: true }); } process.exit(1); });
