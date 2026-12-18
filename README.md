# Monarca 2026 — gestão de deck

Sistema para montar Monarca competitivo com as cartas que você tem: coleção, variações locais, compras, listas de campeonato e contexto para IA.

Linha ativa: Ema Handtrap (Síntese). Em Listas: Síntese, Gemini, Zaborg HT, Lock, Break. Meta Local e demais arquivos na Personalizada.

## O que o app faz

- Listas: ranking vs meta Advanced (Extra + interação). Cinco papéis owned: Síntese, Gemini, Zaborg HT, Lock, Break.
- Cartas principais: pool físico (case) para montar qualquer lista meta owned — união do máximo main+side.
- Futuro: cinco papéis depois do pacote de 8 (Fuwalos, Nibiru, Sphere, Confronto Justo). Ghost Ogre×2 é compra opcional depois. Faltar carta não muda a nota.
- Personalizada: suas listas e arquivos (Duel Evolution, Motor, Claude, ChatGPT, Domain, Hate Extra). Crie a partir de uma lista pronta, edite main e side.
- Cada lista mantém os planos de side Ir 1º / Ir 2º.
- Coleção editável
- Compras: pacote Advanced global (Fuwalos → Nibiru → Sphere → Evenly), depois opcionais (Ghost Ogre, Solemn, LS…). Sem faixa Mobius/Kuraz nem tech só de store.
- Meta: listas públicas TCG da YGOPRODeck, com overlap contra a coleção e checagem da F/L TCG atual. Só recomenda carta legal; Forbidden não aparece como falta.
- Estudo: combos, guia e Markdown de contexto
- Assistente: pronto para Groq ou OpenRouter; sem chave, só o contexto

Cartas e imagens vêm da [YGOPRODeck API v7](https://ygoprodeck.com/api-guide/) e ficam no Postgres. Listas de campeonato vêm da busca pública de decks e também ficam no banco. A legalidade TCG usa a Forbidden & Limited List vigente (hoje 19/10/2026): Limited conta main+side+extra juntos.

O HTML antigo ficou em [`legacy/`](legacy/).

## Contexto para IA

Gerado em:

- [`docs/contexto-deck.md`](docs/contexto-deck.md)
- [`docs/prompts/estrategia.md`](docs/prompts/estrategia.md)
- [`docs/prompts/combos.md`](docs/prompts/combos.md)
- [`docs/prompts/compras.md`](docs/prompts/compras.md)
- [`docs/prompts/sistema.md`](docs/prompts/sistema.md)

```bash
npm run docs:gerar
```

## Banco

Usa o Postgres compartilhado em `/home/garcon/infra/postgres`.

```bash
/home/garcon/infra/postgres/scripts/criar-servico.sh deck_monarca
cp .env.example .env
npx prisma migrate deploy
npm run db:seed
```

O seed não apaga a coleção depois da primeira carga.

## Desenvolvimento

```bash
npm install
npx prisma generate
npm run dev
```

App em http://localhost:3002

```bash
npm run cards:sync
npm run meta:sync
npm run docs:gerar
```

IA, quando for ligar:

```bash
# no .env
GROQ_API_KEY=...
# ou
OPENROUTER_API_KEY=...
```

## PWA

O app pode ser instalado na tela inicial. Depois da primeira visita online, a última mesa, listas, coleção e imagens de carta ficam disponíveis sem rede. Alterar inventário, atualizar Meta e consultar IA continuam exigindo conexão.

```bash
npm run pwa:icones
```

No celular: abrir http://localhost:3002 no Chrome/Safari e usar Instalar / Adicionar à Tela de Início.

## Docker

```bash
docker compose up -d --build
```

App em http://localhost:3002
