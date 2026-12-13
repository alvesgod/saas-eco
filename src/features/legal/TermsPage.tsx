import { Link } from 'react-router-dom'
import { EMPRESA, identificacaoEmpresa } from '@/config/empresa'
import { LegalLayout, Sec } from './LegalLayout'

export function TermsPage() {
  const E = EMPRESA
  return (
    <LegalLayout title="Termos de Uso">
      <p>Estes Termos regulam o uso da plataforma {E.marca}, oferecida por {identificacaoEmpresa()} ("{E.marca}", "nós"),
        por quem cria uma loja virtual na plataforma ("Lojista", "você"). Ao criar sua conta, você declara que leu e concorda com estes Termos
        e com a <Link to="/privacidade" className="underline">Política de Privacidade</Link>.</p>

      <Sec n={1} title="O que é o serviço">
        <p>O {E.marca} é uma ferramenta para criar e administrar uma loja virtual: vitrine de produtos, carrinho, pedidos, estoque,
          cupons e configurações. Nós fornecemos a tecnologia. <strong>A loja, os produtos e as vendas são da Lojista.</strong></p>
      </Sec>

      <Sec n={2} title="Conta">
        <ul>
          <li>Você precisa ter 18 anos ou mais e informar dados verdadeiros.</li>
          <li>Você é responsável por manter sua senha em segredo e por tudo o que for feito na sua conta.</li>
          <li>Avise-nos imediatamente em caso de uso indevido da sua conta.</li>
        </ul>
      </Sec>

      <Sec n={3} title="Responsabilidades da Lojista">
        <p>Como vendedora, você é a única responsável perante suas clientes e as autoridades por:</p>
        <ul>
          <li>produtos anunciados, descrições, fotos, preços, estoque, entrega, trocas e devoluções;</li>
          <li>cumprir o Código de Defesa do Consumidor (incluindo o direito de arrependimento em compras on-line), a legislação fiscal (emissão de nota quando exigida) e demais leis aplicáveis;</li>
          <li>ter direito de uso sobre marcas, imagens e textos que publicar;</li>
          <li>publicar as políticas da sua loja (troca, entrega e privacidade). Oferecemos modelos, que você deve revisar.</li>
        </ul>
        <p>É proibido usar a plataforma para vender produtos ilegais, falsificados, roubados, armas, drogas, conteúdo adulto
          ou qualquer item cuja venda seja proibida por lei, bem como para fraudes, spam ou para enganar consumidores.</p>
      </Sec>

      <Sec n={4} title="Pagamentos das suas vendas">
        <p>Os pagamentos das suas clientes (Pix, cartão etc.) são processados <strong>diretamente na sua conta</strong> junto ao provedor
          de pagamento que você conectar. O {E.marca} <strong>não recebe, não guarda e não repassa</strong> o dinheiro das suas vendas.
          Taxas, prazos de recebimento, parcelamento, estornos e contestações (chargebacks) seguem o contrato entre você e o provedor.</p>
      </Sec>

      <Sec n={5} title="Assinatura">
        <ul>
          <li>O uso da plataforma é pago por assinatura mensal, conforme o plano escolhido e os valores informados no momento da contratação.</li>
          <li>Condições especiais (como período de teste ou desconto para lojas piloto) valem pelo prazo informado na oferta.</li>
          <li>Você pode cancelar a qualquer momento, sem multa. O acesso segue até o fim do período já pago.</li>
          <li>Em caso de falta de pagamento, avisaremos antes; se não for regularizado, a loja poderá ser suspensa (sai do ar, mas os dados são mantidos conforme o item 9).</li>
          <li>Mudanças de preço serão avisadas com pelo menos {E.diasAvisoPrevio} dias de antecedência.</li>
        </ul>
      </Sec>

      <Sec n={6} title="Implantação assistida">
        <p>Se você contratar nossa ajuda para montar a loja, o escopo, o prazo e o valor serão combinados por escrito antes do início do trabalho.
          O conteúdo fornecido por você (fotos, textos, preços) continua sendo de sua responsabilidade.</p>
      </Sec>

      <Sec n={7} title="Disponibilidade e segurança">
        <p>Trabalhamos para manter a plataforma no ar e protegida, com cópias de segurança e controle de acesso, mas nenhum serviço
          on-line é imune a falhas. Poderão ocorrer interrupções para manutenção ou por problemas de fornecedores. Faremos o possível para avisar com antecedência.</p>
      </Sec>

      <Sec n={8} title="Dados pessoais (LGPD)">
        <p>Em relação aos dados das <strong>suas clientes</strong> (nome, contato, endereço, pedidos), você é a <strong>controladora</strong> e
          o {E.marca} atua como <strong>operador</strong>, tratando esses dados apenas para prestar o serviço, conforme suas instruções e a Lei 13.709/2018.
          Não vendemos nem usamos os dados das suas clientes para outros fins. Detalhes na Política de Privacidade.</p>
      </Sec>

      <Sec n={9} title="Seus dados e cancelamento">
        <ul>
          <li>O conteúdo da sua loja é seu. Você pode solicitar a exportação dos seus produtos, clientes e pedidos.</li>
          <li>Após o cancelamento, os dados ficam guardados por {E.diasRetencaoAposCancelamento} dias (para você poder voltar ou exportar) e depois são excluídos, exceto o que a lei nos obrigar a manter.</li>
        </ul>
      </Sec>

      <Sec n={10} title="Propriedade intelectual">
        <p>A plataforma, seu código, modelos de loja e marca {E.marca} são nossos. O conteúdo que você publica é seu; você nos autoriza a
          armazená-lo e exibi-lo apenas para fazer sua loja funcionar.</p>
      </Sec>

      <Sec n={11} title="Suspensão">
        <p>Podemos suspender ou encerrar contas que violem estes Termos ou a lei, ou que coloquem em risco a segurança de outras pessoas,
          avisando a Lojista sempre que possível.</p>
      </Sec>

      <Sec n={12} title="Limites de responsabilidade">
        <p>O {E.marca} não é parte das vendas feitas pelas Lojistas e não responde por produtos, entregas, pagamentos ou pelo relacionamento
          entre Lojista e suas clientes. Não respondemos por perdas causadas por fornecedores externos (provedores de pagamento, transportadoras,
          serviços de e-mail) fora do nosso controle, nem por lucros cessantes, salvo nos casos em que a lei não permita essa limitação.</p>
      </Sec>

      <Sec n={13} title="Mudanças nestes Termos">
        <p>Podemos atualizar estes Termos. Mudanças importantes serão avisadas com {E.diasAvisoPrevio} dias de antecedência e pediremos seu novo aceite.</p>
      </Sec>

      <Sec n={14} title="Lei e foro">
        <p>Aplicam-se as leis do Brasil. Fica eleito o foro da comarca de {E.foro}, salvo regra legal em sentido diferente.</p>
      </Sec>

      <p>Dúvidas: {E.emailContato}</p>
    </LegalLayout>
  )
}
