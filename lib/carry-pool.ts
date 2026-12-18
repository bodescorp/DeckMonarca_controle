/** Pool físico para montar qualquer versão meta owned (Listas jogáveis). */

export type CarryVersionInput = {
  id: string;
  title: string;
  playable: boolean;
  legal: boolean;
  main: Array<{ id: number; name: string; namePt: string; qty: number; type?: string; image?: string }>;
  side: Array<{ id: number; name: string; namePt: string; qty: number; type?: string; image?: string }>;
};

export type CarryPoolCard = {
  id: number;
  name: string;
  namePt: string;
  image: string;
  type: string;
  need: number;
  have: number;
  short: number;
  coreQty: number;
  inAll: boolean;
  versions: string[];
};

export type CarryPool = {
  versionCount: number;
  versionTitles: string[];
  copies: number;
  names: number;
  shortCopies: number;
  cards: CarryPoolCard[];
};

function physicalBag(version: CarryVersionInput) {
  const map = new Map<number, { qty: number; name: string; namePt: string; type: string; image: string }>();
  for (const card of [...version.main, ...version.side]) {
    const current = map.get(card.id);
    const qty = Number(card.qty || 0);
    if (!qty) continue;
    if (!current) {
      map.set(card.id, {
        qty,
        name: card.name,
        namePt: card.namePt || card.name,
        type: card.type || "",
        image: card.image || `/cards/${card.id}.jpg`,
      });
    } else {
      current.qty += qty;
    }
  }
  return map;
}

/** União máx. main+side das listas jogáveis — o que levar no case. */
export function buildCarryPool(
  versions: CarryVersionInput[],
  ownedById: Record<number, number>,
): CarryPool {
  const meta = versions.filter((version) => version.playable && version.legal);
  const bags = meta.map((version) => ({ version, bag: physicalBag(version) }));
  const ids = new Set<number>();
  for (const item of bags) for (const id of item.bag.keys()) ids.add(id);

  const cards: CarryPoolCard[] = [...ids].map((id) => {
    let need = 0;
    let coreQty = Number.POSITIVE_INFINITY;
    let name = String(id);
    let namePt = String(id);
    let type = "";
    let image = `/cards/${id}.jpg`;
    const usedBy: string[] = [];

    for (const { version, bag } of bags) {
      const entry = bag.get(id);
      const qty = entry?.qty || 0;
      if (qty > 0) {
        usedBy.push(version.title);
        if (entry) {
          name = entry.name;
          namePt = entry.namePt;
          type = entry.type;
          image = entry.image;
        }
      }
      need = Math.max(need, qty);
      coreQty = Math.min(coreQty, qty);
    }

    if (!Number.isFinite(coreQty)) coreQty = 0;
    const have = ownedById[id] || 0;
    return {
      id,
      name,
      namePt,
      image,
      type,
      need,
      have,
      short: Math.max(0, need - have),
      coreQty,
      inAll: usedBy.length === meta.length && coreQty > 0,
      versions: usedBy,
    };
  });

  cards.sort(
    (a, b) =>
      Number(b.inAll) - Number(a.inAll) ||
      b.need - a.need ||
      a.namePt.localeCompare(b.namePt, "pt-BR"),
  );

  return {
    versionCount: meta.length,
    versionTitles: meta.map((version) => version.title),
    copies: cards.reduce((total, card) => total + card.need, 0),
    names: cards.length,
    shortCopies: cards.reduce((total, card) => total + card.short, 0),
    cards,
  };
}
