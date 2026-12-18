# Roadmap

Legenda: ✅ feito e testado · 🟡 em andamento · ⬜ a fazer

| # | Fase | Status | Critério de pronto |
|---|---|---|---|
| 1 | Arquitetura e estrutura inicial | ✅ | App compila, testes rodam, CI configurado |
| 2 | Banco e segurança multi-tenant | ✅ | Aplicado no Supabase (projeto `lojafacil.saas`, região São Paulo), 61 testes + verificador de segurança do Supabase |
| 3 | Autenticação e cadastro de lojas | 🟡 | Login, cadastro, senha, criar loja, escolher modelo, publicar ✅ (teste ponta a ponta no celular) · Termos/Privacidade + registro de aceite ✅ · falta: e-mails via Resend |
| 4 | Painel administrativo | 🟡 | Indicadores, lojas (busca, suspender/reativar, plano), implantações ✅ (teste ponta a ponta) · falta: criar loja para cliente, gerenciar planos/modelos |
| 5 | Painel da lojista | ✅ | Início, Produtos, Configurações (WhatsApp, Instagram, frete grátis, cores, logo) — teste ponta a ponta |
| 6 | Templates e personalização | 🟡 | Cores e logo ✅ · falta: layouts distintos por modelo, banners |
| 7 | Produtos e estoque | ✅ | Até 10 fotos (reduzidas no celular), capa, cores/tamanhos, estoque, categorias, destaque, preço “de” |
| 8 | Loja pública | 🟡 | Vitrine, banners, categorias, destaques, busca/ordenação, página do produto, cores/esgotado ✅ · falta: prévia do link no WhatsApp, páginas de políticas da loja |
| 9 | Carrinho e pedidos | ✅ | Sacola, finalizar (dados + entrega/retirada), pedido criado no servidor com preço recalculado, link do pedido, envio pelo WhatsApp; painel de pedidos; estoque baixa ao confirmar e volta ao cancelar; limite anti-abuso |
| 10 | Pagamentos | ⬜ | Pix + cartão na conta da lojista, webhook seguro, sandbox testado |
| 11 | Entregas e frete | 🟡 | Frete fixo ou a combinar, retirada, frete grátis acima de X ✅ · falta: cálculo automático (Melhor Envio) |
| 12 | Assinaturas | ⬜ | Cobrança recorrente do LojaFácil, bloqueio por inadimplência |
| 13 | E-mails e notificações | ⬜ | Pedido recebido/pago/enviado (Resend) |
| 14 | Testes de segurança | ⬜ | Revisão completa, backup externo + restauração testada |
| 15 | Piloto: OLLI + 10 lojistas | ⬜ | 10 lojas ativas, feedback coletado |
| 16 | Publicação | 🟡 | No ar em lojafacil-saas.netlify.app (Netlify grátis); lojas em /loja/{endereço} · falta: domínio próprio · Domínio, Supabase Pro, monitoramento, termos revisados |

## Ordem recomendada para chegar rápido na 1ª venda da OLLI
Fases 3 → 5 → 7 → 6 → 8 → 9 → 11 (regras próprias) → 10 → 13. Admin (4) entra em versão mínima junto da 3.
