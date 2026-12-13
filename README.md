# LojaFácil

Plataforma SaaS para mulheres empreendedoras criarem a própria loja virtual — sem programador.
Uma única plataforma, muitas lojas independentes e isoladas entre si.

- **Arquitetura e segurança:** [docs/ARQUITETURA.md](docs/ARQUITETURA.md)
- **Fases e andamento:** [docs/ROADMAP.md](docs/ROADMAP.md)
- **Negócio, concorrentes e cenários:** [docs/NEGOCIO.md](docs/NEGOCIO.md)
- **Formalização (informal → CNPJ):** [docs/FORMALIZACAO.md](docs/FORMALIZACAO.md)

## Comandos

```bash
npm install          # dependências
npm run dev          # app local (precisa de .env.local, ver .env.example)
npm run check        # tipos + testes + build
npm run test:db      # migrações + testes de isolamento entre lojas (precisa de Docker)
```

Regra: nada entra em produção sem `npm run check` e `npm run test:db` verdes e backup validado.
