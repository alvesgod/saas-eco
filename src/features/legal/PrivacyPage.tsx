import { EMPRESA, identificacaoEmpresa } from '@/config/empresa'
import { LegalLayout, Sec } from './LegalLayout'

export function PrivacyPage() {
  const E = EMPRESA
  return (
    <LegalLayout title="Política de Privacidade">
      <p>Esta Política explica como o {E.marca}, oferecido por {identificacaoEmpresa()}, trata dados pessoais, conforme a
        Lei Geral de Proteção de Dados (Lei 13.709/2018 — LGPD).</p>

      <Sec n={1} title="Dois papéis diferentes">
        <ul>
          <li><strong>Dados das Lojistas</strong> (quem cria loja): somos <strong>controladores</strong>.</li>
          <li><strong>Dados das compradoras</strong> de cada loja: a Lojista é a controladora e nós somos <strong>operadores</strong>,
            tratando esses dados somente para a loja funcionar. Pedidos sobre esses dados devem ser feitos à própria loja; ajudamos a Lojista a atendê-los.</li>
        </ul>
      </Sec>

      <Sec n={2} title="Quais dados tratamos">
        <ul>
          <li>Lojistas: nome, e-mail, telefone, dados da loja, registro de aceite dos termos, registros de acesso e de alterações (segurança).</li>
          <li>Compradoras (em nome da Lojista): nome, e-mail, telefone, endereço de entrega, itens comprados e, quando a entrega exigir, CPF.</li>
          <li><strong>Não</strong> armazenamos números de cartão: o pagamento é feito diretamente no provedor de pagamento.</li>
        </ul>
      </Sec>

      <Sec n={3} title="Para que usamos e com qual base legal">
        <ul>
          <li>Prestar o serviço e cumprir o contrato com a Lojista (execução de contrato).</li>
          <li>Segurança, prevenção de fraude e registros de acesso (legítimo interesse e obrigação legal — Marco Civil da Internet).</li>
          <li>Cumprir obrigações legais, fiscais e responder a autoridades (obrigação legal).</li>
          <li>Enviar comunicações sobre a conta e o serviço. Mensagens de marketing só com seu consentimento, que pode ser retirado a qualquer momento.</li>
        </ul>
      </Sec>

      <Sec n={4} title="Com quem compartilhamos">
        <p>Somente com fornecedores necessários para o serviço funcionar, que tratam os dados conforme nossas instruções:</p>
        <ul>
          <li>Supabase — banco de dados, login e arquivos (servidores em São Paulo, Brasil);</li>
          <li>Netlify — hospedagem e entrega do site (empresa dos EUA; não guarda o banco de dados);</li>
          <li>ViaCEP — consulta de CEP para preencher o endereço na finalização do pedido (recebe apenas o CEP digitado);</li>
          <li>serviço de e-mail transacional (ex.: Resend) — confirmações e avisos;</li>
          <li>provedores de pagamento e de frete escolhidos pela Lojista.</li>
        </ul>
        <p>Alguns desses fornecedores são empresas estrangeiras, o que pode envolver transferência internacional de dados, feita com as salvaguardas
          previstas na LGPD. Não vendemos dados pessoais.</p>
      </Sec>

      <Sec n={5} title="Cookies e armazenamento no navegador">
        <p>Usamos apenas o armazenamento necessário para manter você conectada e guardar o carrinho. Não usamos cookies de publicidade
          da plataforma. Se uma Lojista instalar ferramentas próprias de marketing na loja dela, ela é responsável por informar suas clientes.</p>
      </Sec>

      <Sec n={6} title="Por quanto tempo guardamos">
        <ul>
          <li>Enquanto a conta estiver ativa.</li>
          <li>Após cancelamento: {E.diasRetencaoAposCancelamento} dias, depois exclusão, salvo dados que a lei obrigue a manter (ex.: registros de acesso por 6 meses e documentos fiscais pelo prazo legal).</li>
        </ul>
      </Sec>

      <Sec n={7} title="Seus direitos">
        <p>Você pode pedir: confirmação e acesso aos seus dados, correção, anonimização ou exclusão, portabilidade, informação sobre
          compartilhamentos e revogação de consentimento. Envie seu pedido para <strong>{E.emailPrivacidade}</strong>. Responderemos em até 15 dias.</p>
      </Sec>

      <Sec n={8} title="Segurança">
        <p>Isolamento entre lojas no banco de dados, acesso restrito por permissões, conexões criptografadas, registro de alterações importantes
          e cópias de segurança. Em caso de incidente de segurança que possa causar risco ou dano relevante, avisaremos as pessoas afetadas
          e a Autoridade Nacional de Proteção de Dados (ANPD), conforme a lei.</p>
      </Sec>

      <Sec n={9} title="Menores de idade">
        <p>A criação de lojas é permitida apenas para maiores de 18 anos.</p>
      </Sec>

      <Sec n={10} title="Contato e encarregado de dados">
        <p>Responsável pelo tratamento de dados (encarregado): {E.tipo === 'pessoa_juridica' ? E.razaoSocial : E.responsavel} —{' '}
          {E.emailPrivacidade}. Mudanças nesta Política serão publicadas aqui, com a data da nova versão.</p>
      </Sec>
    </LegalLayout>
  )
}
