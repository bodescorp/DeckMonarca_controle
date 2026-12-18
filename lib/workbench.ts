import { prisma } from "./db";
import { loadCustomLists } from "./custom-lists";
import { getAiStatus } from "./ai";
import { loadGuide, type GuideCard, type GuidePayload } from "./guide";
import { countIds, overlapAgainstInventory } from "./meta";
import { loadLegacyDeck } from "./load-legacy-deck";
import {
  BANLIST_EFFECTIVE,
  BANLIST_SOURCE,
  isTcgFormat,
  copiesToAcquire,
  legalityIssues,
  type LegalityIssue,
} from "./banlist";
import { buildCarryPool, type CarryPool } from "./carry-pool";

export type PlayableVersion = GuidePayload["versions"][number] & {
  playable: boolean;
  legal: boolean;
  missingCopies: number;
  missing: Array<{ id: number; namePt: string; need: number; have: number }>;
  issues: LegalityIssue[];
};

export type MetaView = {
  id: string;
  name: string;
  format: string;
  tournamentName: string | null;
  placement: string | null;
  playerName: string | null;
  submitDate: string | null;
  sourceUrl: string;
  extraCount: number;
  overlapPct: number;
  missingCopies: number;
  legalMissingCopies: number;
  domainLine: boolean;
  tcgBanlist: boolean;
  legal: boolean;
  issues: LegalityIssue[];
  missing: Array<GuideCard & { need: number; have: number }>;
  sideKnown: boolean;
};

export type BuyLane = "alvo" | "orfas" | "opcional" | "sair";

export type BuyRow = {
  id: number;
  name: string;
  namePt: string;
  image: string;
  desc: string;
  type: string;
  banTcg: string | null;
  haveLive: number;
  needLive: number;
  why: string;
  sources: string[];
  substitutes: GuidePayload["shop"][number]["substitutes"];
};

export type BuyPlan = {
  alvo: BuyRow[];
  orfas: BuyRow[];
  opcional: BuyRow[];
  sair: BuyRow[];
  alvoCopies: number;
  sideUnknown: string[];
};

export type WorkbenchPayload = Omit<GuidePayload, "versions" | "shop"> & {
  versions: PlayableVersion[];
  customLists: PlayableVersion[];
  shop: Array<GuidePayload["shop"][number] & { haveLive: number; needLive: number }>;
  buyPlan: BuyPlan;
  carryPool: CarryPool;
  meta: MetaView[];
  ai: ReturnType<typeof getAiStatus>;
  banlist: {
    effective: string;
    source: string;
    format: string;
  };
  summary: {
    ownedCopies: number;
    ownedNames: number;
    playableLists: number;
    p1Missing: number;
    alvoMissing: number;
    metaLists: number;
    illegalMeta: number;
  };
};

function ownedMap(inventory: GuidePayload["inventory"]) {
  const map: Record<number, number> = {};
  for (const card of inventory) map[card.id] = card.have;
  return map;
}

function versionNeed(version: GuidePayload["versions"][number]) {
  const need: Record<number, number> = {};
  for (const card of [...version.main, ...version.side, ...version.extra]) {
    need[card.id] = (need[card.id] || 0) + card.qty;
  }
  return need;
}

export async function loadWorkbench(): Promise<WorkbenchPayload> {
  const [guide, metaRows, cards, customSource] = await Promise.all([
    loadGuide(),
    prisma.metaDeck.findMany({ orderBy: { fetchedAt: "desc" } }),
    prisma.card.findMany(),
    loadCustomLists(),
  ]);

  const owned = ownedMap(guide.inventory);
  const cardById = new Map(cards.map((card) => [card.id, card]));
  const legacySort = new Map(
    (loadLegacyDeck().shop ?? []).map((item) => [item.id, item.sort ?? item.priority * 10]),
  );

  const enrich = (version: GuidePayload["versions"][number]): PlayableVersion => {
    const overlap = overlapAgainstInventory(versionNeed(version), owned);
    const issues = legalityIssues([...version.main, ...version.side, ...version.extra]);
    const legal = issues.length === 0;
    return {
      ...version,
      legal,
      issues,
      playable: overlap.missingCopies === 0 && legal,
      missingCopies: overlap.missingCopies,
      missing: overlap.missing.map((item) => ({
        id: item.id,
        namePt: cardById.get(item.id)?.namePt || String(item.id),
        need: item.need,
        have: item.have,
      })),
    };
  };

  const versions: PlayableVersion[] = guide.versions.map(enrich);
  const customLists: PlayableVersion[] = customSource.map(enrich);

  const shop = guide.shop.map((item) => {
    const haveLive = owned[item.id] || 0;
    const banned = item.banned || item.banTcg === "Forbidden";
    const cap = item.banTcg === "Limited" ? 1 : item.banTcg === "Semi-Limited" ? 2 : item.qty || item.need;
    const want = banned ? 0 : Math.min(item.qty || item.need, cap);
    return {
      ...item,
      sort: legacySort.get(item.id),
      banned,
      have: haveLive,
      haveLive,
      needLive: Math.max(0, want - haveLive),
      substitutes: item.substitutes.map((sub) => {
        const have = owned[sub.id] || 0;
        return { ...sub, have, owned: have > 0 };
      }),
    };
  });

  const tcgRows = metaRows.filter((deck) =>
    isTcgFormat(deck.format, deck.name, deck.tournamentName, deck.id),
  );

  const metaRowsView: Array<MetaView & { listNeed: Record<number, number> }> = tcgRows.map((deck) => {
    const main = countIds(deck.mainIds);
    const extra = countIds(deck.extraIds);
    const need = { ...main };
    const overlap = overlapAgainstInventory(need, owned);
    const extraCount = Object.values(extra).reduce((total, qty) => total + qty, 0);
    const domainLine = Boolean(main[84171830]) && extraCount === 0;
    const tcgBanlist = true;
    const side = countIds(deck.sideIds);
    const sideKnown = Object.keys(side).length > 0;
    const listNeed = { ...main };
    for (const [rawId, qty] of Object.entries(side)) listNeed[Number(rawId)] = (listNeed[Number(rawId)] || 0) + qty;
    const allNeed = { ...listNeed };
    for (const [rawId, qty] of Object.entries(extra)) allNeed[Number(rawId)] = (allNeed[Number(rawId)] || 0) + qty;
    const issues = legalityIssues(
      Object.entries(allNeed).map(([rawId, qty]) => {
        const id = Number(rawId);
        const card = cardById.get(id);
        return {
          id,
          qty,
          name: card?.name,
          namePt: card?.namePt,
          banTcg: card?.banTcg,
        };
      }),
    );
    const legal = issues.length === 0;
    const buyable = legal
      ? Object.entries(listNeed)
          .map(([rawId, qty]) => {
            const id = Number(rawId);
            const have = owned[id] || 0;
            const card = cardById.get(id);
            const acquire = copiesToAcquire(qty, have, card?.banTcg);
            return { id, have, acquire, card };
          })
          .filter((item) => item.acquire > 0)
          .sort((a, b) => b.acquire - a.acquire || a.id - b.id)
      : [];
    return {
      id: deck.id,
      name: deck.name,
      format: deck.format,
      tournamentName: deck.tournamentName,
      placement: deck.placement,
      playerName: deck.playerName,
      submitDate: deck.submitDate,
      sourceUrl: deck.sourceUrl,
      extraCount,
      overlapPct: overlap.overlapPct,
      missingCopies: overlap.missingCopies,
      legalMissingCopies: buyable.reduce((total, item) => total + item.acquire, 0),
      domainLine,
      tcgBanlist,
      legal,
      issues,
      missing: buyable.slice(0, 12).map((item) => ({
        id: item.id,
        qty: item.acquire,
        need: item.acquire,
        have: item.have,
        name: item.card?.name || String(item.id),
        namePt: item.card?.namePt || String(item.id),
        image: item.card?.imagePath || `/cards/${item.id}.jpg`,
        desc: item.card?.descPt || item.card?.desc || "",
        type: item.card?.type || "",
        banTcg: item.card?.banTcg,
      })),
      sideKnown,
      listNeed,
    };
  });

  const formatRank = (format: string) => (format === "Tournament Meta Decks" ? 0 : 1);

  const buyPlan = buildBuyPlan({
    versions,
    shop,
    meta: metaRowsView,
    owned,
    cardById,
  });

  const meta: MetaView[] = metaRowsView.map((deck) => {
    const view = { ...deck };
    delete (view as { listNeed?: Record<number, number> }).listNeed;
    return view;
  });

  meta.sort(
    (a, b) =>
      Number(b.legal) - Number(a.legal) ||
      b.overlapPct - a.overlapPct ||
      Number(b.domainLine) - Number(a.domainLine) ||
      formatRank(a.format) - formatRank(b.format) ||
      a.missingCopies - b.missingCopies,
  );

  const carryPool = buildCarryPool(versions, owned);

  return {
    ...guide,
    versions,
    customLists,
    shop,
    buyPlan,
    carryPool,
    meta,
    ai: getAiStatus(),
    banlist: {
      effective: BANLIST_EFFECTIVE,
      source: BANLIST_SOURCE,
      format: "TCG Advanced",
    },
    summary: {
      ownedCopies: guide.inventory.reduce((total, card) => total + card.have, 0),
      ownedNames: guide.inventory.length,
      playableLists: versions.filter((version) => version.playable).length,
      p1Missing: shop
        .filter((item) => item.priority === 1 && !item.banned)
        .reduce((total, item) => total + item.needLive, 0),
      alvoMissing: buyPlan.alvoCopies,
      metaLists: meta.length,
      illegalMeta: meta.filter((deck) => !deck.legal).length,
    },
  };
}

function buildBuyPlan({
  versions,
  shop,
  meta,
  owned,
  cardById,
}: {
  versions: PlayableVersion[];
  shop: Array<GuidePayload["shop"][number] & { haveLive: number; needLive: number }>;
  meta: Array<MetaView & { listNeed: Record<number, number> }>;
  owned: Record<number, number>;
  cardById: Map<number, { name: string; namePt: string; imagePath: string; desc: string; descPt: string; type: string; banTcg: string | null }>;
}): BuyPlan {
  const shopById = new Map(shop.map((item) => [item.id, item]));
  const alvoNeed = new Map<number, { needLive: number; sources: Set<string> }>();

  for (const version of versions) {
    if (!version.legal || version.playable) continue;
    // Offmeta / Extra não entram no Pacote Swiss (faixas Órfãs e Sem Domain).
    if ((version.extra?.length ?? 0) > 0) continue;
    const laneHint = `${version.tag || ""} ${version.title} ${version.subtitle || ""}`;
    if (/offmeta|órfã|orfã|orfas/i.test(laneHint)) continue;
    for (const item of version.missing) {
      const card = cardById.get(item.id);
      const acquire = copiesToAcquire(item.have + item.need, item.have, card?.banTcg);
      if (!acquire) continue;
      const prev = alvoNeed.get(item.id);
      const sources = prev?.sources ?? new Set<string>();
      sources.add(version.title);
      alvoNeed.set(item.id, { needLive: Math.max(prev?.needLive || 0, acquire), sources });
    }
  }

  // Meta/campeonato não gera compra automática (ruído Mobius×3 etc.). Referência só na aba Meta.
  void meta;
  const sideUnknown: string[] = [];
  const shopGroup = new Map(
    (loadLegacyDeck().shop ?? []).map((item) => [item.id, item.group ?? ""]),
  );

  const row = (id: number, needLive: number, sources: Iterable<string>, why: string): BuyRow => {
    const card = cardById.get(id);
    const shopItem = shopById.get(id);
    return {
      id,
      name: card?.name || shopItem?.name || String(id),
      namePt: card?.namePt || shopItem?.namePt || String(id),
      image: card?.imagePath || shopItem?.image || `/cards/${id}.jpg`,
      desc: card?.descPt || card?.desc || shopItem?.desc || "",
      type: card?.type || shopItem?.type || "",
      banTcg: card?.banTcg ?? shopItem?.banTcg ?? null,
      haveLive: owned[id] || 0,
      needLive,
      why,
      sources: [...sources],
      substitutes: shopItem?.substitutes || [],
    };
  };

  const byNeed = (a: BuyRow, b: BuyRow) => b.needLive - a.needLive || a.namePt.localeCompare(b.namePt, "pt-BR");
  const shopSort = (id: number) => {
    const item = shopById.get(id) as { sort?: number; priority?: number } | undefined;
    return item?.sort ?? (item?.priority === 1 ? 50 : 99);
  };

  const alvo = [...alvoNeed.entries()]
    .map(([id, item]) => {
      const shopItem = shopById.get(id);
      const why = shopItem?.why
        ? `${shopItem.why} Falta para ${[...item.sources].join(", ")}.`
        : `Falta para ${[...item.sources].join(", ")}. Sem essas cópias a lista não fica completa.`;
      return row(id, item.needLive, item.sources, why);
    })
    .sort((a, b) => shopSort(a.id) - shopSort(b.id) || byNeed(a, b));

  const claimed = new Set(alvoNeed.keys());
  const fromShop = (item: (typeof shop)[number], source: string): BuyRow =>
    row(item.id, item.needLive, [source], item.why);

  const orfas = shop
    .filter(
      (item) =>
        !item.banned &&
        item.needLive > 0 &&
        shopGroup.get(item.id) === "orfas" &&
        !claimed.has(item.id),
    )
    .map((item) => fromShop(item, "Órfãs / offmeta"))
    .sort((a, b) => shopSort(a.id) - shopSort(b.id) || byNeed(a, b));

  const opcional = shop
    .filter(
      (item) =>
        !item.banned &&
        item.needLive > 0 &&
        item.priority <= 2 &&
        shopGroup.get(item.id) !== "orfas" &&
        !claimed.has(item.id),
    )
    .map((item) => fromShop(item, "Catálogo"))
    .sort((a, b) => shopSort(a.id) - shopSort(b.id) || byNeed(a, b));

  const sair = shop
    .filter((item) => !item.banned && item.needLive > 0 && item.priority === 3)
    .map((item) => fromShop(item, "Sem Domain / Extra"))
    .sort((a, b) => shopSort(a.id) - shopSort(b.id) || byNeed(a, b));

  return {
    alvo,
    orfas,
    opcional,
    sair,
    alvoCopies: alvo.reduce((total, item) => total + item.needLive, 0),
    sideUnknown,
  };
}
