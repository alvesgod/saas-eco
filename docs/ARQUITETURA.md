# Arquitetura do LojaFácil

## 1. Visão geral

```
                 ┌──────────────── Cloudflare (CDN + hospedagem do app) ────────────────┐
 Compradora ───► │  {loja}.lojafacil.com.br  → vitrine pública (React)                   │
 Lojista    ───► │  lojafacil.com.br/painel  → painel da lojista                          │
 Você       ───► │  lojafacil.com.br/admin   → painel da plataforma                       │
                 └───────────────┬───────────────────────────────────────────────────────┘
                                 │ chave pública (anon) + login (JWT)
                 ┌───────────────▼──────────────── Supabase ─────────────────────────────┐
                 │ Postgres + RLS (isolamento por loja) │ Auth │ Storage (imagens)        │
                 │ Edge Functions (servidor): checkout, webhooks, frete, e-mails         │
                 └───────┬──────────────────────┬─────────────────────┬──────────────────┘
                         │                      │                     │
              Provedor de pagamento     Melhor Envio / frete      Resend (e-mail)
              (conta DA LOJISTA)         (conta DA LOJISTA)
```

**Um único sistema, um único banco.** Cada loja é um "inquilino" (tenant) identificado por `store_id`.
A OLLI é uma loja como qualquer outra — nenhum código exclusivo.

## 2. Stack

| Camada | Escolha | Por quê |
|---|---|---|
| App | React + TypeScript + Vite + Tailwind + shadcn/ui | Você já conhece; rápido; barato de hospedar (arquivos estáticos) |
| Banco | Supabase Postgres | RLS nativo = isolamento garantido no banco, não só na tela |
| Login | Supabase Auth | E-mail/senha + link mágico; sem custo extra |
| Arquivos | Supabase Storage (bucket `store-assets`) | Pasta por loja, regra de acesso no banco |
| Servidor | Supabase Edge Functions | Checkout, webhooks e credenciais nunca rodam no navegador |
| Hospedagem | Netlify (projeto `lojafacil-saas`) | Já usado por você; plano grátis, SSL automático. Config em `netlify.toml` |
| E-mail | Resend | Plano gratuito cobre a validação |
| Código | GitHub + CI (GitHub Actions) | Todo push roda testes de tipos, unidade e segurança do banco |

## 3. Multi-tenant e segurança (regras que valem para todo o código)

1. **Toda tabela de loja tem `store_id` + RLS ativo.** Quem não é membro da loja não lê nem grava.
2. **Negar por padrão.** A migração revoga todos os acessos e concede só o necessário, por tabela e por coluna.
   Ex.: a lojista edita nome/cores da loja, mas **não** consegue mudar `status` ou `plano` (só o admin, via função).
3. **Relações amarradas à loja.** Chaves estrangeiras compostas `(store_id, id)`: é impossível um produto apontar
   para a categoria, variação ou pedido de outra loja — o banco recusa.
4. **`store_id` imutável.** Nada é "movido" entre lojas.
5. **Pedidos só pelo servidor.** O navegador nunca cria pedido nem define preço: a Edge Function recalcula
   preço, cupom, frete e estoque a partir do banco.
6. **Vitrine pública lê apenas:** lojas `active`, produtos `active`, variações ativas, páginas publicadas.
   Cupons, clientes, pedidos e assinaturas nunca são públicos.
7. **Admin da plataforma** é uma tabela (`platform_admins`), não uma flag editável pelo usuário.
8. **Auditoria append-only** (`audit_log`): mudanças em lojas, membros, planos, produtos, estoque, cupons e pedidos,
   com autor e o que mudou. Dados de clientes ficam fora da auditoria (minimização LGPD).
9. **Funções internas no schema `private`** (não exposto pela API).
10. **Segredos:** só a chave pública vai para o navegador. Service role e credenciais de pagamento ficam nos
    segredos das Edge Functions; tokens das lojistas são guardados criptografados (fase 10).
11. **Webhooks:** validação de assinatura do provedor + consulta de confirmação na API do provedor +
    idempotência (índice único em `payment_provider, payment_external_id`).
12. **Arquivos:** caminho obrigatório `{store_id}/...`, só imagens, máx. 5 MB.

Tudo isso está **testado automaticamente**: `supabase/tests/10_rls.test.sql` (60 verificações — ex.: "Bia não vê
pedidos da Ana", "lojista não muda o próprio plano", "loja suspensa some da vitrine").

## 4. Modelo de dados (fundação já criada)

| Grupo | Tabelas |
|---|---|
| Plataforma | `profiles`, `platform_admins`, `plans`, `templates`, `subscriptions`, `implementation_requests`, `audit_log` |
| Loja | `stores` (todas as colunas são públicas quando ativa), `store_members` (dona/equipe) |
| Catálogo | `categories`, `products`, `product_variants` (cor, tamanho, estoque), `product_images`, `banners`, `store_pages` (políticas) |
| Vendas | `customers`, `orders` (número sequencial por loja, total validado), `order_items` (cópia do nome/preço no momento da compra), `coupons` |

Valores em **centavos (inteiros)**. Próximas fases adicionam: `store_payment_accounts`, `shipping_rules`,
`order_events`, reserva/baixa de estoque atômica.

## 5. Templates

Template = **layout** (componentes React por modelo: elegance, minimal, boutique, active) + **tema padrão**
(cores, fontes, raio). A lojista personaliza cores/logo; os valores viram variáveis CSS. Novo modelo = nova
pasta de componentes + 1 linha na tabela `templates`. Nada é reconstruído.

## 6. Pagamentos (decisão: dinheiro da venda vai direto para a lojista)

O LojaFácil **não recebe nem repassa** dinheiro das vendas — isso evita riscos regulatórios (atuar como
intermediador de pagamentos) e de responsabilidade. Cada lojista conecta a própria conta.

| Provedor | Como a lojista conecta | Pix / cartão 12x | Situação |
|---|---|---|---|
| Mercado Pago | OAuth ("Conectar com Mercado Pago"), sem copiar chaves | Sim | **Recomendado para o MVP** — modelo de marketplace documentado |
| Asaas | Chave de API da conta dela (ou subconta) | Sim | Boa 2ª opção; também serve para cobrar **suas** assinaturas |
| Pagar.me | Recebedores/split | Sim | Alternativa |
| InfinitePay | **A verificar** se existe API pública para integração por terceiros | — | Não prometer até confirmar |

Assinatura do LojaFácil: cobrança recorrente na **sua** conta (sugestão: Asaas — Pix/boleto/cartão recorrente).
Nenhuma integração será marcada como pronta sem teste real em ambiente sandbox do provedor.

## 7. Entregas

1. **Regras próprias da lojista** (fase 11, sem custo): frete fixo, por região, retirada, grátis acima de X
   (OLLI: R$ 399).
2. **Melhor Envio** (cotação Correios + transportadoras, conta da lojista via OAuth) — recomendado para cálculo
   automático e etiquetas.

## 8. Backups e recuperação

| Risco | Proteção |
|---|---|
| Plano gratuito do Supabase pausa projeto inativo e não oferece backup para download | **Antes de vender de verdade: Supabase Pro** (≈ US$ 25/mês — conferir preço atual) com backup diário |
| Depender só do Supabase | Backup externo diário (`pg_dump` criptografado via GitHub Actions → Cloudflare R2, grátis até 10 GB) |
| Backup que não restaura | Teste de restauração mensal automatizado num banco descartável |
| Erro em atualização | Migrações versionadas no Git, CI obrigatório, ambiente de teste separado, backup antes de cada deploy |
| Trocar de fornecedor | Postgres padrão + migrações SQL puras + app estático = portável para qualquer Postgres/hospedagem |

## 9. LGPD (preparação)

- A lojista é **controladora** dos dados das clientes dela; o LojaFácil é **operador** → Termos de Uso e
  contrato de tratamento de dados precisam dizer isso.
- Coletar o mínimo (CPF só se a etiqueta de frete exigir), anonimizar cliente sob pedido, retenção definida,
  registro de incidentes, política de privacidade da plataforma e modelo de política para cada loja.
- ⚠️ Textos jurídicos finais (Termos, Privacidade, contrato) devem ser revisados por advogado.

## 10. Exceções temporárias em vigor (reverter antes do lançamento)

| Desde | O quê | Por quê | Como reverter |
|---|---|---|---|
| 2026-12-14 | Confirmação de e-mail **desligada** no Supabase Auth (`mailer_autoconfirm = true`) | Sem domínio próprio o Supabase só envia e-mail para membros da conta; o piloto ficaria travado | Ao configurar domínio + Resend: `mailer_autoconfirm = false` (autorizado por Diogo) |

## 11. Riscos que exigem sua decisão (não implementados sem autorização)

- Contratar Supabase Pro e domínio (custos).
- Escolha final do provedor de pagamento e criação de contas de desenvolvedor.
- Qualquer credencial real (sempre via painel de segredos, nunca no chat ou no código).
