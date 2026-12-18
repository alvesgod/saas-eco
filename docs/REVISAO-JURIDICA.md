# Revisão jurídica — checklist (18/12/2026)

> Feita pelo Claude com base no texto das leis. **Não substitui advogado/contador**: levar este arquivo à consulta.

## Já atendido no sistema
| Exigência | Base legal | Onde |
|---|---|---|
| Direito de arrependimento de 7 dias, informado com destaque e meio fácil (mesmo canal) | CDC art. 49; Decreto 7.962/2013 art. 5º | Página "Trocas e devoluções" padrão em toda loja, faixa "Compra segura", aviso no checkout e na página do produto |
| Prazo para reclamar de defeito (90 dias, bens duráveis) | CDC art. 26 | Mesma página |
| Resumo do pedido antes de concluir (itens, frete, total, pagamento) | Decreto 7.962 art. 4º, I | Tela "Finalizar pedido" |
| Confirmação imediata do pedido | Decreto 7.962 art. 4º, III | Tela "Pedido recebido" + link do pedido |
| Dados do vendedor (nome, CPF/CNPJ, endereço, e-mail) | Decreto 7.962 art. 2º | Campos em Configurações → aparecem no rodapé da loja (**a lojista precisa preencher**) |
| Aviso de uso dos dados da compradora | LGPD art. 9º | Texto no checkout + Política de Privacidade (lojista = controladora; LojaFácil = operadora) |
| Lista de fornecedores que tratam dados | LGPD art. 9º, V | Política de Privacidade (corrigido: Netlify no lugar de Cloudflare; ViaCEP incluído) |
| Proibição de produtos falsificados/ilegais | Lei 9.279/96 arts. 189-190 | Termos de Uso, item 3 |
| Publicidade só com o que existe ("em breve" sem prazo) | CDC arts. 30, 31 e 37 | Página de vendas e flyer |

## Pendências que dependem de decisão/profissional
1. **Identificação da própria LojaFácil** (Decreto 7.962 art. 2º): o site mostra nome e cidade, mas a lei pede **CPF ou CNPJ e endereço físico**. Opções: publicar CPF + endereço, ou formalizar (CNPJ). Decidir com contador. **Não presumir MEI** (desenvolvimento/licenciamento de software em geral não está na lista do MEI).
2. **Oferta "fundadoras" (R$ 79 garantido)**: se divulgada, vira obrigação (CDC art. 30). Registrar por escrito quem entrou e manter o preço.
3. **Termos e Privacidade**: revisão por advogado antes da 1ª cobrança.
4. **Notas fiscais**: cada lojista emite as dela; a LojaFácil emite pelas mensalidades conforme o regime definido com contador.
5. **Registros de acesso (Marco Civil art. 15)**: aplicável a provedor de aplicação constituído como pessoa jurídica; Supabase guarda logs — confirmar retenção de 6 meses ao formalizar.
