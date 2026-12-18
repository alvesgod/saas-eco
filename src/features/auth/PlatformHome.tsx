import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { EMPRESA } from '@/config/empresa'
import { useAuth } from './AuthProvider'

// Página inicial = página de vendas. Regra: só prometer o que já funciona;
// o resto aparece marcado como "Em breve". Preços espelham a tabela `plans`.

const DEMO = '/loja/loja-modelo'

function contatoHref(msg: string) {
  return EMPRESA.whatsappContato
    ? `https://wa.me/55${EMPRESA.whatsappContato}?text=${encodeURIComponent(msg)}`
    : `mailto:${EMPRESA.emailContato}?subject=${encodeURIComponent(msg)}`
}

const C = {
  bg: '#FAF6F1', ink: '#2B211B', muted: '#6B5B4E', accent: '#B8734F', soft: '#F1E7DC', line: '#E6D9CB',
}

export function PlatformHome() {
  const { session } = useAuth()
  return (
    <div style={{ background: C.bg, color: C.ink }} className="min-h-dvh">
      <Header logged={!!session} />
      <main>
        <Hero />
        <Trust />
        <Pains />
        <Steps />
        <Features />
        <Templates />
        <Implantacao />
        <Pricing />
        <Faq />
        <FinalCta />
      </main>
      <Footer />
    </div>
  )
}

const serif = { fontFamily: 'ui-serif, "Iowan Old Style", Georgia, "Times New Roman", serif' }

function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2 text-lg font-semibold" aria-label="LojaFácil, início">
      <span className="grid size-8 place-items-center rounded-lg text-white" style={{ background: C.ink }}>L</span>
      <span style={serif}>LojaFácil</span>
    </Link>
  )
}

function Cta({ to, children, variant = 'solid', className = '' }: { to: string; children: ReactNode; variant?: 'solid' | 'outline'; className?: string }) {
  const base = 'inline-flex h-12 items-center justify-center rounded-full px-6 text-[15px] font-medium transition hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2'
  const style = variant === 'solid' ? { background: C.ink, color: '#fff' } : { border: `1px solid ${C.ink}`, color: C.ink }
  const ext = /^(https?:|mailto:)/.test(to)
  return ext
    ? <a href={to} target={to.startsWith('http') ? '_blank' : undefined} rel="noopener noreferrer" className={`${base} ${className}`} style={style}>{children}</a>
    : <Link to={to} className={`${base} ${className}`} style={style}>{children}</Link>
}

function Header({ logged }: { logged: boolean }) {
  return (
    <header className="sticky top-0 z-20 border-b backdrop-blur" style={{ background: 'rgba(250,246,241,.85)', borderColor: C.line }}>
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <Logo />
        <nav className="hidden gap-6 text-sm md:flex" style={{ color: C.muted }}>
          <a href="#como-funciona">Como funciona</a>
          <a href="#recursos">Recursos</a>
          <a href="#precos">Preços</a>
          <a href="#duvidas">Dúvidas</a>
        </nav>
        {logged
          ? <Cta to="/painel" className="h-10 px-4 text-sm">Ir para o painel</Cta>
          : (
            <div className="flex items-center gap-3">
              <Link to="/entrar" className="text-sm font-medium">Entrar</Link>
              <Cta to="/cadastro" className="h-10 px-4 text-sm">Criar loja</Cta>
            </div>
          )}
      </div>
    </header>
  )
}

function Section({ id, children, className = '' }: { id?: string; children: ReactNode; className?: string }) {
  return <section id={id} className={`mx-auto max-w-6xl scroll-mt-20 px-4 py-16 md:py-24 ${className}`}>{children}</section>
}

function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="mb-3 text-xs font-semibold uppercase tracking-[.18em]" style={{ color: C.accent }}>{children}</p>
}

function H2({ children }: { children: ReactNode }) {
  return <h2 className="text-3xl leading-tight md:text-4xl" style={serif}>{children}</h2>
}

function Hero() {
  return (
    <Section className="grid items-center gap-12 pt-10 md:grid-cols-[1.1fr_.9fr] md:pt-16">
      <div>
        <Eyebrow>Para mulheres que empreendem em moda, beleza e acessórios</Eyebrow>
        <h1 className="text-[2.6rem] leading-[1.05] md:text-6xl" style={serif}>
          Sua loja virtual linda, pronta para vender no Instagram e no WhatsApp.
        </h1>
        <p className="mt-6 max-w-xl text-lg" style={{ color: C.muted }}>
          Pare de mandar foto por foto no direct. Monte a loja pelo celular, compartilhe um link só
          e receba os pedidos já escritos no seu WhatsApp. Se preferir, a gente monta com você.
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Cta to="/cadastro">Criar minha loja</Cta>
          <Cta to={DEMO} variant="outline">Ver uma loja de exemplo</Cta>
        </div>
        <p className="mt-4 text-sm" style={{ color: C.muted }}>Sem programador. Sem cartão para começar.</p>
      </div>
      <PhoneMock />
    </Section>
  )
}

function PhoneMock() {
  const items = [
    ['Legging Cintura Alta', 'R$ 149,90', 'linear-gradient(160deg,#5B4636,#8A6B52)'],
    ['Top Nadador', 'R$ 89,90', 'linear-gradient(160deg,#C8A27A,#E7D3BA)'],
    ['Conjunto Seamless', 'R$ 179,90', 'linear-gradient(160deg,#8C9A86,#C9D1C3)'],
    ['Short Biker', 'R$ 99,90', 'linear-gradient(160deg,#2B211B,#5E4C40)'],
  ]
  return (
    <div className="relative mx-auto w-[280px] md:w-[300px]" aria-hidden>
      <div className="absolute -inset-8 -z-0 rounded-[3rem] blur-2xl" style={{ background: C.soft }} />
      <div className="relative rounded-[2.6rem] p-2.5 shadow-2xl" style={{ background: C.ink }}>
        <div className="overflow-hidden rounded-[2.1rem]" style={{ background: '#F7F3EE' }}>
          <div className="py-1.5 text-center text-[10px] text-white" style={{ background: '#5B4636' }}>
            Frete grátis acima de R$ 399
          </div>
          <div className="flex items-center justify-between px-4 py-3">
            <span className="text-sm font-semibold" style={serif}>Sua Marca</span>
            <span className="h-5 w-5 rounded-full border" style={{ borderColor: '#5B4636' }} />
          </div>
          <div className="flex gap-1.5 px-4 pb-3 text-[10px]">
            {['Todos', 'Leggings', 'Tops', 'Conjuntos'].map((c, i) => (
              <span key={c} className="rounded-full px-2.5 py-1" style={i === 0 ? { background: '#5B4636', color: '#fff' } : { background: '#EDE4D9' }}>{c}</span>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2.5 px-4 pb-4">
            {items.map(([n, p, bg]) => (
              <div key={n}>
                <div className="aspect-[3/4] rounded-xl" style={{ background: bg }} />
                <p className="mt-1.5 truncate text-[10px]">{n}</p>
                <p className="text-[11px] font-semibold">{p}</p>
              </div>
            ))}
          </div>
          <div className="mx-4 mb-5 rounded-full py-2.5 text-center text-[11px] font-medium text-white" style={{ background: '#25A244' }}>
            Comprar pelo WhatsApp
          </div>
        </div>
      </div>
    </div>
  )
}

function Trust() {
  const t = ['Funciona no celular', 'Banco de dados no Brasil', 'Cada loja isolada e protegida', 'Sem porcentagem sobre as suas vendas']
  return (
    <div className="border-y" style={{ borderColor: C.line, background: '#fff' }}>
      <ul className="mx-auto grid max-w-6xl grid-cols-2 gap-4 px-4 py-6 text-center text-sm md:grid-cols-4" style={{ color: C.muted }}>
        {t.map((x) => <li key={x}>✓ {x}</li>)}
      </ul>
    </div>
  )
}

function Pains() {
  const p = [
    ['Catálogo espalhado', 'Fotos soltas no direct e nos stories, que somem em 24 horas. A cliente não sabe o que você tem.'],
    ['Responder preço um por um', '"Quanto custa?", "Tem na cor marrom?" A mesma pergunta o dia inteiro, e a venda esfria.'],
    ['Parecer amadora', 'Uma loja com a sua marca, as suas cores e o seu logo passa confiança, e confiança vende.'],
  ]
  return (
    <Section>
      <div className="max-w-2xl">
        <Eyebrow>O problema</Eyebrow>
        <H2>Vender só pelo direct cansa, e faz você perder venda.</H2>
      </div>
      <div className="mt-10 grid gap-4 md:grid-cols-3">
        {p.map(([t, d]) => (
          <div key={t} className="rounded-2xl border bg-white p-6" style={{ borderColor: C.line }}>
            <h3 className="text-lg font-semibold">{t}</h3>
            <p className="mt-2" style={{ color: C.muted }}>{d}</p>
          </div>
        ))}
      </div>
    </Section>
  )
}

function Steps() {
  const s = [
    ['Crie sua conta', 'Nome, e-mail e senha. Leva menos de um minuto.'],
    ['Escolha o visual', 'Escolha um dos 5 modelos e coloque as cores e o logo da sua marca.'],
    ['Cadastre e compartilhe', 'Fotos direto do celular, cores, tamanhos e estoque. Depois é só colocar o link na bio.'],
  ]
  return (
    <div style={{ background: C.ink, color: '#fff' }}>
      <Section id="como-funciona">
        <Eyebrow>Como funciona</Eyebrow>
        <H2>Do zero à loja no ar em 3 passos.</H2>
        <ol className="mt-10 grid gap-6 md:grid-cols-3">
          {s.map(([t, d], i) => (
            <li key={t} className="rounded-2xl p-6" style={{ background: 'rgba(255,255,255,.06)' }}>
              <span className="text-4xl" style={{ ...serif, color: C.accent }}>{i + 1}</span>
              <h3 className="mt-3 text-lg font-semibold">{t}</h3>
              <p className="mt-2 opacity-80">{d}</p>
            </li>
          ))}
        </ol>
      </Section>
    </div>
  )
}

function Features() {
  const now = [
    ['Produtos completos', 'Até 10 fotos por produto, cores, tamanhos, estoque e preço "de/por".'],
    ['Sacola e pedidos', 'A cliente monta a sacola, finaliza e o pedido numerado chega pronto no seu WhatsApp.'],
    ['Painel de pedidos', 'Confirme, marque como enviado e o estoque baixa sozinho.'],
    ['Sua marca', 'Logo, 3 cores e link do Instagram. A loja tem a sua cara.'],
    ['Vitrine que vende', 'Banners, destaques, novidades, categorias, busca e aviso de esgotado.'],
    ['Políticas prontas', 'Trocas, entrega e dados do vendedor já no formato que a lei pede.'],
    ['Frete e retirada', 'Frete fixo ou a combinar, retirada com você e frete grátis acima de um valor.'],
    ['Painel no celular', 'Cadastre produtos e altere preços de onde estiver.'],
  ]
  const soon = ['Pagamento on-line (Pix e cartão)', 'Cálculo automático de frete', 'Cupons de desconto', 'E-mails automáticos de pedido', 'Domínio próprio']
  return (
    <Section id="recursos">
      <div className="max-w-2xl">
        <Eyebrow>Recursos</Eyebrow>
        <H2>Tudo o que você precisa para começar a vender hoje.</H2>
      </div>
      <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {now.map(([t, d]) => (
          <div key={t} className="rounded-2xl border bg-white p-6" style={{ borderColor: C.line }}>
            <span className="inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold" style={{ background: '#E5F3E8', color: '#1E7A37' }}>Disponível</span>
            <h3 className="mt-3 text-lg font-semibold">{t}</h3>
            <p className="mt-1" style={{ color: C.muted }}>{d}</p>
          </div>
        ))}
      </div>
      <div className="mt-8 rounded-2xl border border-dashed p-6" style={{ borderColor: C.line }}>
        <p className="font-semibold">Em breve <span className="font-normal" style={{ color: C.muted }}>(em desenvolvimento, sem prazo prometido)</span></p>
        <ul className="mt-3 flex flex-wrap gap-2">
          {soon.map((x) => <li key={x} className="rounded-full px-3 py-1 text-sm" style={{ background: C.soft }}>{x}</li>)}
        </ul>
      </div>
    </Section>
  )
}

function Templates() {
  const t = [
    ['Elegance', 'Moda feminina e acessórios', ['#1F1A17', '#F5EFE6', '#B08D57']],
    ['Minimal', 'Visual limpo e moderno', ['#111111', '#FFFFFF', '#9CA3AF']],
    ['Boutique', 'Identidade expressiva', ['#7A2E4D', '#FFF5F7', '#E8A0B4']],
    ['Active', 'Moda fitness e esportiva', ['#5B4636', '#F7F3EE', '#C8A27A']],
    ['Brilho', 'Bijuterias e semijoias', ['#1C1917', '#FFFFFF', '#B8945A']],
  ] as const
  return (
    <div style={{ background: '#fff' }}>
      <Section>
        <div className="max-w-2xl">
          <Eyebrow>Modelos</Eyebrow>
          <H2>Comece com um modelo e deixe com a sua cara.</H2>
          <p className="mt-4" style={{ color: C.muted }}>Você pode mudar as cores e o logo quando quiser.</p>
        </div>
        <div className="mt-10 grid grid-cols-2 gap-4 lg:grid-cols-5">
          {t.map(([n, d, cs]) => (
            <div key={n} className="overflow-hidden rounded-2xl border" style={{ borderColor: C.line }}>
              <div className="flex h-32 items-end gap-2 p-4" style={{ background: cs[1] }}>
                <div className="h-16 flex-1 rounded-lg" style={{ background: cs[0] }} />
                <div className="h-10 flex-1 rounded-lg" style={{ background: cs[2] }} />
              </div>
              <div className="p-4">
                <h3 className="font-semibold">{n}</h3>
                <p className="text-sm" style={{ color: C.muted }}>{d}</p>
              </div>
            </div>
          ))}
        </div>
        <div className="mt-8"><Cta to={DEMO} variant="outline">Ver o modelo Active funcionando</Cta></div>
      </Section>
    </div>
  )
}

function Implantacao() {
  return (
    <Section>
      <div className="grid gap-8 rounded-3xl p-8 md:grid-cols-[1.4fr_1fr] md:p-12" style={{ background: C.soft }}>
        <div>
          <Eyebrow>Implantação assistida</Eyebrow>
          <H2>Sem tempo? A gente monta a loja com você.</H2>
          <p className="mt-4 text-lg" style={{ color: C.muted }}>
            Configuramos o visual, cadastramos seus produtos e entregamos a loja pronta para divulgar.
            É o tipo de atendimento de perto que as grandes plataformas não oferecem.
          </p>
        </div>
        <div className="flex flex-col justify-center gap-3">
          <p className="text-sm" style={{ color: C.muted }}>Serviço à parte, com valor combinado conforme a quantidade de produtos. Para as fundadoras, a implantação é grátis.</p>
          <Cta to={contatoHref('Quero a implantação assistida da LojaFácil')}>Quero ajuda para montar</Cta>
        </div>
      </div>
    </Section>
  )
}

function Pricing() {
  const base = ['Todos os modelos', 'Sacola e pedidos pelo WhatsApp', 'Logo e cores da marca', 'Painel no celular', 'Atualizações incluídas']
  const plans = [
    { n: 'Essencial', p: '99', d: 'Para quem está começando', f: ['Até 100 produtos', ...base], hl: false },
    { n: 'Profissional', p: '149', d: 'Para quem quer crescer', f: ['Produtos ilimitados', ...base, 'Domínio próprio (em breve)'], hl: true },
  ]
  return (
    <div style={{ background: '#fff' }}>
      <Section id="precos">
        <div className="mx-auto max-w-2xl text-center">
          <Eyebrow>Preços</Eyebrow>
          <H2>Mensalidade fixa. As suas vendas são suas.</H2>
          <p className="mt-4" style={{ color: C.muted }}>A LojaFácil não fica com porcentagem das suas vendas. Sem fidelidade: cancele quando quiser.</p>
        </div>
        <div className="mx-auto mt-10 grid max-w-3xl gap-6 md:grid-cols-2">
          {plans.map((pl) => (
            <div key={pl.n} className="relative rounded-3xl border p-8" style={pl.hl ? { borderColor: C.ink, borderWidth: 2 } : { borderColor: C.line }}>
              {pl.hl && <span className="absolute -top-3 left-8 rounded-full px-3 py-1 text-xs font-semibold text-white" style={{ background: C.accent }}>Mais completo</span>}
              <h3 className="text-xl font-semibold">{pl.n}</h3>
              <p className="text-sm" style={{ color: C.muted }}>{pl.d}</p>
              <p className="mt-6"><span className="text-sm">R$ </span><span className="text-5xl" style={serif}>{pl.p}</span><span style={{ color: C.muted }}>/mês</span></p>
              <ul className="mt-6 space-y-2 text-[15px]">
                {pl.f.map((x) => <li key={x}>✓ {x}</li>)}
              </ul>
              <Cta to="/cadastro" variant={pl.hl ? 'solid' : 'outline'} className="mt-8 w-full">Começar agora</Cta>
            </div>
          ))}
        </div>
        <p className="mx-auto mt-8 max-w-2xl rounded-2xl p-4 text-center text-sm" style={{ background: C.soft, color: C.muted }}>
          <strong style={{ color: C.ink }}>Fase de lançamento:</strong> estamos abrindo vagas limitadas para as primeiras lojistas,
          com acompanhamento de perto. Nenhuma cobrança é feita sem que você contrate um plano.
        </p>
      </Section>
    </div>
  )
}

function Faq() {
  const q = [
    ['Preciso saber mexer com tecnologia?', 'Não. Se você sabe postar no Instagram, sabe usar a LojaFácil. E, se travar, pode contratar a implantação assistida.'],
    ['Funciona no celular?', 'Sim. A loja e o painel foram feitos primeiro para o celular.'],
    ['Como eu recebo o dinheiro das vendas?', 'Hoje a cliente finaliza o pedido na loja, ele chega no seu WhatsApp e você combina o pagamento (Pix ou cartão) direto com ela. O pagamento on-line está em desenvolvimento: você vai conectar a sua própria conta do Mercado Pago com um clique, e o dinheiro cai direto nela, sem passar pela LojaFácil.'],
    ['A LojaFácil cobra porcentagem das vendas?', 'Não. Você paga só a mensalidade do plano. Quando o pagamento on-line chegar, o meio de pagamento escolhido cobra as taxas dele.'],
    ['Posso cancelar quando quiser?', 'Sim, sem multa. O acesso continua até o fim do período já pago.'],
    ['Meus dados e os das minhas clientes ficam seguros?', 'Os dados ficam em servidores no Brasil, e cada loja é isolada das outras. Nenhuma lojista vê os dados de outra. Seguimos a LGPD; veja a Política de Privacidade.'],
    ['Posso usar o meu próprio domínio (www.minhaloja.com.br)?', 'Está previsto para o plano Profissional e ainda está em desenvolvimento. Hoje a loja funciona em um link da LojaFácil.'],
  ]
  const [open, setOpen] = useState<number | null>(0)
  return (
    <Section id="duvidas" className="max-w-3xl">
      <div className="text-center">
        <Eyebrow>Dúvidas</Eyebrow>
        <H2>Perguntas frequentes</H2>
      </div>
      <div className="mt-10 divide-y rounded-2xl border bg-white" style={{ borderColor: C.line }}>
        {q.map(([t, a], i) => (
          <div key={t} style={{ borderColor: C.line }}>
            <button type="button" onClick={() => setOpen(open === i ? null : i)} aria-expanded={open === i}
              className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left font-medium">
              {t}<span aria-hidden className="text-xl" style={{ color: C.accent }}>{open === i ? '−' : '+'}</span>
            </button>
            {open === i && <p className="px-6 pb-5" style={{ color: C.muted }}>{a}</p>}
          </div>
        ))}
      </div>
    </Section>
  )
}

function FinalCta() {
  return (
    <div style={{ background: C.ink, color: '#fff' }}>
      <Section className="text-center">
        <h2 className="mx-auto max-w-2xl text-3xl leading-tight md:text-5xl" style={serif}>Sua marca merece uma loja à altura.</h2>
        <p className="mx-auto mt-4 max-w-xl opacity-80">Crie a sua agora e coloque o link na bio ainda hoje.</p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Link to="/cadastro" className="inline-flex h-12 items-center justify-center rounded-full bg-white px-6 font-medium" style={{ color: C.ink }}>Criar minha loja</Link>
          <a href={contatoHref('Tenho uma dúvida sobre a LojaFácil')} className="inline-flex h-12 items-center justify-center rounded-full border border-white/40 px-6 font-medium">Falar com a gente</a>
        </div>
      </Section>
    </div>
  )
}

function Footer() {
  return (
    <footer className="border-t" style={{ borderColor: C.line }}>
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 text-sm md:flex-row md:items-center md:justify-between" style={{ color: C.muted }}>
        <Logo />
        <nav className="flex flex-wrap gap-4">
          <Link to="/termos">Termos de Uso</Link>
          <Link to="/privacidade">Privacidade</Link>
          <a href={`mailto:${EMPRESA.emailContato}`}>Contato</a>
        </nav>
        <p>© {new Date().getFullYear()} {EMPRESA.marca} · {EMPRESA.cidadeUf}</p>
      </div>
    </footer>
  )
}
