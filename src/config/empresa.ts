// =====================================================================
// DADOS DO NEGÓCIO — único lugar para mudar ao formalizar (MEI/CNPJ).
// Termos de Uso, Política de Privacidade e rodapés leem daqui.
// Ao formalizar: mude `tipo`, preencha razaoSocial/cnpj e suba TERMOS_VERSAO
// (as lojistas aceitam a nova versão no próximo acesso).
// Ver docs/FORMALIZACAO.md.
// =====================================================================

export const EMPRESA = {
  marca: 'LojaFácil',
  /** 'pessoa_fisica' enquanto informal; 'pessoa_juridica' após abrir empresa */
  tipo: 'pessoa_fisica' as 'pessoa_fisica' | 'pessoa_juridica',
  /** Nome do responsável (pessoa física). CPF NUNCA é exibido publicamente. */
  responsavel: '[NOME DO RESPONSÁVEL]',
  razaoSocial: '',
  cnpj: '',
  cidadeUf: '[CIDADE/UF]',
  emailContato: '[E-MAIL DE CONTATO]',
  /** E-mail para pedidos de titulares de dados (LGPD) */
  emailPrivacidade: '[E-MAIL DE CONTATO]',
  /** Comarca para resolver disputas */
  foro: '[CIDADE/UF]',
  /** Dias que os dados da loja ficam guardados após o cancelamento, antes da exclusão */
  diasRetencaoAposCancelamento: 90,
  /** Aviso prévio para mudança de preço ou dos termos */
  diasAvisoPrevio: 30,
}

/** Data da versão vigente dos Termos/Privacidade. Mudou o texto? Mude a data. */
export const TERMOS_VERSAO = '2026-12-13'

export function identificacaoEmpresa(): string {
  return EMPRESA.tipo === 'pessoa_juridica'
    ? `${EMPRESA.razaoSocial}, inscrita no CNPJ ${EMPRESA.cnpj}, com sede em ${EMPRESA.cidadeUf}`
    : `${EMPRESA.responsavel}, pessoa física, residente em ${EMPRESA.cidadeUf}`
}
