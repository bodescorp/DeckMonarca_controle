import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { bestPlayableId, rankLists } from "./list-rank";
import { loadWorkbench } from "./workbench";

const DOCS_DIR = path.join(process.cwd(), "docs");

function listBlock(title: string, cards: Array<{ qty: number; namePt: string; name: string }>) {
  return [`## ${title}`, "", ...cards.map((card) => `- ${card.qty}× ${card.namePt} (${card.name})`), ""].join("\n");
}

export async function buildDocs() {
  const data = await loadWorkbench();
  const ranked = rankLists(data.versions);
  const playable = data.versions.filter((version) => version.playable);
  const recommended =
    playable.find((version) => version.id === data.recommended) ||
    playable.find((version) => version.id === bestPlayableId(data.versions, ranked)) ||
    data.versions[0];
  const topMeta = ranked.find((item) => playable.some((version) => version.id === item.id));

  const contexto = [
    "# Contexto do deck — Monarca 2026",
    "",
    "Use este arquivo como contexto para qualquer modelo de IA.",
    "O jogador quer montar um deck competitivo com as cartas que já tem, comparar variações e decidir compras.",
    "",
    `Linha ativa (Swiss / consenso): ${recommended?.title ?? "Ema Domain"}. Ranking bruto vs meta pode apontar outra lista (#1 atual: ${topMeta ? data.versions.find((v) => v.id === topMeta.id)?.title : "—"}; score ${topMeta?.score ?? "—"}). Extra 0 para Domain of the True Monarchs.`,
    data.inventoryNote,
    "",
    "## Regras do formato desta coleção",
    "",
    "- Formato pretendido: TCG Advanced.",
    `- Banlist TCG Advanced vigente desde ${data.banlist.effective}: ${data.banlist.source}`,
    "- Limited = no máximo 1 cópia no main+side+extra. Semi-Limited = 2. Forbidden = 0.",
    "- Droll & Lock Bird está Limited: 1 cópia no total. Ter 3 na coleção não autoriza jogar 3.",
    "- Chamado da Cova (Called by the Grave) e Designador de Crossout estão Forbidden.",
    "- Domain exige Extra Deck vazio.",
    "- Majesty / Vanity / Erupt travam efeitos de monstro; buscas de Eidos, Ehther e Seleglare precisam acontecer antes do fecho.",
    "- Não recomendar TCBOO nem Summon Limit: estão Forbidden.",
    "- Não sugerir Extra Deck enquanto a linha for Domain Extra 0.",
    "- Formato de referência: só TCG Advanced. Não usar listas Genesys.",
    "- Meta só recomenda carta que a F/L atual permite. Forbidden não entra como falta. Limited no máximo 1.",
    "",
    "## Inventário atual",
    "",
    ...data.inventory.map((card) => `- ${card.have}× ${card.namePt} (${card.name})`),
    "",
    recommended ? listBlock(`Main — ${recommended.title}`, recommended.main) : "",
    recommended ? listBlock(`Side — ${recommended.title}`, recommended.side) : "",
    "## Ranking das estratégias",
    "",
    "Listas owned: Síntese (Swiss), Gemini (Domain×3), Zaborg Handtrap, Lock e Break. Meta Local e clones estão na Personalizada. A nota de motor não decide o #1. Ir 1º e Ir 2º são planos de side, não listas separadas.",
    "",
    ...rankLists(data.versions.filter((version) => version.playable)).map((item) => {
      const version = data.versions.find((entry) => entry.id === item.id);
      return `- #${item.rank} ${version?.title ?? item.id}: meta ${item.score} · motor ${item.motorScore} · coleção completa · ${item.why}`;
    }),
    "",
    "## Cartas principais (levar no case)",
    "",
    `Pool físico para montar qualquer lista meta owned (${data.carryPool.versionCount} versões): ${data.carryPool.copies} cópias / ${data.carryPool.names} nomes. União do máximo main+side de cada versão — não é uma lista registrada de 40/15.`,
    "",
    ...data.carryPool.cards.map((card) => {
      const tag = card.inAll ? "núcleo" : "flex";
      const short = card.short ? ` · falta ${card.short}` : "";
      return `- ${card.need}× ${card.namePt} (${tag}${short}) · ${card.versions.join(", ")}`;
    }),
    "",
    "## Variações futuras",
    "",
    "Futuro: Swiss (Handtrap), pacote no main (Alvo), Ir 2º (Break), Extra/backrow (Hate), Ir 1º (Lock), Ema Extra (sem Domain: Photon/Thrust + mill Zaborg + Links). A nota vs meta já assume a lista montada; faltar cópia só diz que ainda não dá para jogar.",
    "Listas inclui Ema Órfãs (offmeta da coleção). Personalizada guarda listas do jogador e arquivos fora do Swiss (Duel Evolution, Motor, Claude, ChatGPT, Domain, Hate Extra, Meta Local). Editar uma lista pessoal não muda a coleção, o ranking de Listas nem o plano de Compras.",
    "",
    ...rankLists(data.versions.filter((version) => !version.playable)).map((item) => {
      const version = data.versions.find((entry) => entry.id === item.id);
      const ready = version?.legal ? `faltam ${version.missingCopies} cópias` : "ilegal";
      return `- #${item.rank} ${version?.title ?? item.id}: meta ${item.score} · motor ${item.motorScore} · ${ready} · ${item.why}`;
    }),
    "",
    "## Compras",
    "",
    "### Pacote Swiss (ordem global)",
    ...data.buyPlan.alvo.map((item) => `- ${item.needLive}× ${item.namePt}: ${item.why}`),
    "",
    "### Opcional (depois do pacote)",
    ...data.buyPlan.opcional.map((item) => `- ${item.needLive}× ${item.namePt}: ${item.why}`),
    "",
    "### Órfãs / offmeta (não é Swiss)",
    ...data.buyPlan.orfas.map((item) => `- ${item.needLive}× ${item.namePt}: ${item.why}`),
    "",
    "### Sem Domain / Extra",
    ...data.buyPlan.sair.map((item) => `- ${item.needLive}× ${item.namePt}: ${item.why}`),
    data.buyPlan.sideUnknown.length
      ? `Side fora do cache: ${data.buyPlan.sideUnknown.join(", ")}.`
      : "",
    "",
    "## Referências de campeonato",
    "",
    ...data.meta.map(
      (deck) =>
        `- ${deck.tournamentName || deck.name} · ${deck.placement || "sem colocação"} · ${deck.playerName || "jogador n/d"} · overlap ${deck.overlapPct}% · ${
          deck.legal ? "legal na F/L atual" : `ilegal agora: ${deck.issues.map((issue) => issue.namePt).join(", ")}`
        } · ${deck.sourceUrl}`,
    ),
    "",
    "## Combos",
    "",
    ...data.combos.flatMap((combo) => [
      `### ${combo.title}`,
      combo.summary,
      ...combo.steps.map((step, index) => `${index + 1}. ${step}`),
      combo.notes || "",
      "",
    ]),
  ].join("\n");

  const estrategia = [
    "# Prompt — estratégia",
    "",
    "Você é o técnico do deck Monarca Domain Extra 0 deste jogador.",
    "Responda em português do Brasil, direto, sem inventar carta que não esteja no contexto.",
    "",
    "Tarefa:",
    "1. A melhor lista para torneio é o topo do ranking vs meta (nota meta). Domain + handtraps + quebra de board. A nota de motor mede só o combo interno e não decide o #1. Futuro com pontuação alta ainda falta carta até as compras.",
    "2. Separe o plano de Ir 1º e Ir 2º.",
    "3. Aponte 3 erros comuns: Majesty cedo demais, Extra no Domain, side genérico.",
    "4. Se uma lista de campeonato tiver overlap baixo, diga o que ela faz diferente e o que ainda não dá para copiar.",
    "5. Recuse qualquer sugestão que estoure a F/L atual. Droll Limited = 1 no main+side.",
    "",
    "Contexto obrigatório: docs/contexto-deck.md",
    "",
  ].join("\n");

  const combos = [
    "# Prompt — combos",
    "",
    "Explique combos do Monarca Domain usando só cartas do inventário ou da lista ativa.",
    "Para cada combo: peças, ordem, o que o oponente pode interromper, e se Majesty/Vanity invalidam a linha.",
    "Priorize: Ema dump, Reforço, Um por Um, Enterro Tolo, Eidos busca, Ehther rápida, Retorno, Seleglare roubo, Prime + Plano.",
    "",
    "Contexto obrigatório: docs/contexto-deck.md",
    "",
  ].join("\n");

  const compras = [
    "# Prompt — compras",
    "",
    "Monte a lista de compras para este inventário.",
    "Ordene: Pacote Swiss global → Opcional → Órfãs/offmeta → Sem Domain/Extra.",
    "Não peça Extra Deck se a linha continuar Domain Extra 0.",
    "Não peça carta Forbidden. Limited no máximo 1. Chamado da Cova / Crossout Forbidden.",
    "Órfãs (Retorno/Thestalos/Mobius Mega) só se quiser offmeta — não é Swiss.",
    "Sem Domain só se abandonar Extra 0. Ordem: Photon → Thrust → mill Zaborg (Garura/N'tss) → Links → Goddess/Prosperity.",
    "Não sugerir Talent, Albion, Bagooska, Omega (Forbidden).",
    "Para cada carta: quantidade, por que entra, o que ela substitui no inventário, e se dá para esperar.",
    "Se o jogador atualizar o inventário, recalcule o que ainda falta.",
    "",
    "Contexto obrigatório: docs/contexto-deck.md",
    "",
  ].join("\n");

  const sistema = [
    "# Prompt — sistema",
    "",
    "Você ajuda a gerenciar o deck, não a substituir o julgamento do jogador.",
    "Sempre cruze três fontes: inventário, listas locais e listas de campeonato cacheadas.",
    "Nunca trate overlap percentual como verdade absoluta: 80% de um Domain list ≠ 80% de um Branded Dogmatika Monarch.",
    "Se faltar dado de campeonato, diga que o cache está vazio e peça para atualizar a aba Meta.",
    "Não busque imagem por hotlink. Não invente banlist: use a F/L TCG do contexto.",
    "Limited conta main+side+extra juntos. Não recomende 2× Droll nem Chamado da Cova.",
    "",
    "Arquivos:",
    "- docs/contexto-deck.md",
    "- docs/prompts/estrategia.md",
    "- docs/prompts/meta-melhoria.md",
    "- docs/prompts/combos.md",
    "- docs/prompts/compras.md",
    "",
  ].join("\n");

  return { contexto, estrategia, combos, compras, sistema };
}

export async function writeDocs() {
  const docs = await buildDocs();
  await mkdir(path.join(DOCS_DIR, "prompts"), { recursive: true });
  await Promise.all([
    writeFile(path.join(DOCS_DIR, "contexto-deck.md"), docs.contexto, "utf8"),
    writeFile(path.join(DOCS_DIR, "prompts", "estrategia.md"), docs.estrategia, "utf8"),
    writeFile(path.join(DOCS_DIR, "prompts", "combos.md"), docs.combos, "utf8"),
    writeFile(path.join(DOCS_DIR, "prompts", "compras.md"), docs.compras, "utf8"),
    writeFile(path.join(DOCS_DIR, "prompts", "sistema.md"), docs.sistema, "utf8"),
  ]);
  return docs;
}
