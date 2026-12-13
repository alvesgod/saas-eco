# Guia de formalização do LojaFácil

> Orientação prática para organizar o negócio. **Não substitui contador nem advogado**: regras fiscais mudam e
> dependem do seu caso. Confirme cada passo com um profissional antes de agir.

## Fase atual: informal (pessoa física)

O que já está pronto no sistema:
- Termos de Uso e Política de Privacidade publicados (`/termos` e `/privacidade`), identificando você como pessoa física.
- Registro de **qual versão dos termos cada lojista aceitou e quando** (prova do aceite).
- Dinheiro das vendas vai direto para a conta de cada lojista — você **não intermedeia pagamentos**, o que reduz muito o risco.

O que fazer enquanto informal:
1. **Registrar toda receita e despesa** em `docs/financeiro-modelo.csv` (ou planilha equivalente) desde o primeiro real.
2. **Declarar a renda.** Mesmo informal, o que você recebe das assinaturas é renda tributável. Em geral, renda de
   pessoa física recebida de outras pessoas físicas é recolhida mensalmente pelo **carnê-leão** e entra na declaração
   anual do Imposto de Renda — **confirmar com contador**.
3. Guardar comprovantes (Pix, faturas do Supabase/domínio/Cloudflare etc.).
4. Usar uma conta separada (pode ser conta digital PF) só para o LojaFácil — facilita a contabilidade depois.

## Quando formalizar (sinais)

Formalize quando acontecer **qualquer um**:
- receita recorrente consistente por 2–3 meses seguidos;
- as lojistas começarem a pedir **nota fiscal** da assinatura;
- você quiser contratar alguém, ou o volume de lojas sair do piloto (mais de 10–20 lojas pagantes);
- o provedor de cobrança exigir conta PJ para o seu volume.

Formalizar também **separa seu patrimônio pessoal** dos riscos do negócio (em alguns tipos societários).

## MEI ou CNPJ? (atenção)

- **Não presuma MEI.** O MEI só aceita atividades de uma lista fechada, e atividades de desenvolvimento e
  licenciamento de software (venda de assinatura de sistema) **em geral não constam** nela. Peça ao contador para
  confirmar o CNAE correto.
- Caminho comum para SaaS pequeno: **ME** (por exemplo, sociedade limitada unipessoal — SLU) no **Simples Nacional**.
  O anexo e a alíquota dependem do CNAE e da folha de pagamento — decisão do contador.

## Passo a passo ao formalizar

| # | Ação | Quem |
|---|---|---|
| 1 | Reunião com contador: CNAE, natureza jurídica, regime tributário, emissão de NFS-e | Você + contador |
| 2 | Abrir o CNPJ | Contador |
| 3 | Abrir conta PJ e migrar a cobrança das assinaturas para ela | Você |
| 4 | Editar **um arquivo**: `src/config/empresa.ts` → `tipo: 'pessoa_juridica'`, `razaoSocial`, `cnpj`, `cidadeUf`, `foro` | Claude |
| 5 | Subir `TERMOS_VERSAO` para a data nova → o sistema pede novo aceite às lojistas | Claude |
| 6 | Revisão dos Termos/Privacidade por advogado (recomendado nesse momento) | Você + advogado |
| 7 | Avisar as lojistas por e-mail com antecedência (Termos preveem aviso de 30 dias para mudanças relevantes) | Claude prepara, você envia |
| 8 | Configurar emissão de nota fiscal da assinatura (integração com o provedor de cobrança) | Claude |

## Pendências jurídicas antes de cobrar as primeiras clientes

- [ ] Preencher em `src/config/empresa.ts`: nome do responsável, cidade/UF, e-mail de contato e foro.
- [ ] Decidir as condições do piloto (quanto tempo grátis/desconto) e colocar por escrito na oferta.
- [ ] (Recomendado quando houver receita) revisão dos Termos e da Privacidade por advogado.
