import { readFileSync } from "node:fs";
import path from "node:path";

export type LegacyCard = {
  qty?: number;
  name: string;
  namePt?: string;
  id?: number;
  type?: string;
  frameType?: string;
  desc?: string;
  role?: string;
  image?: string;
  have?: number;
  owned?: boolean;
  note?: string;
  roleInCombo?: string;
};

export type LegacyShopItem = {
  name: string;
  namePt?: string;
  id: number;
  type?: string;
  want?: number;
  have?: number;
  need?: number;
  qty?: number;
  priority: number;
  sort?: number;
  group?: string;
  why?: string;
  substitutes?: LegacyCard[];
  noGoodSub?: boolean;
  banned?: boolean;
};

export type LegacyVersion = {
  id: string;
  num?: number;
  title: string;
  subtitle?: string;
  tag?: string;
  format?: string;
  plan?: string;
  notes?: string[];
  main?: LegacyCard[];
  side?: LegacyCard[];
  extra?: LegacyCard[];
  sets?: {
    first?: {
      title?: string;
      summary?: string;
      out?: Array<{ name: string; qty: number }>;
      inn?: Array<{ name: string; qty: number }>;
    };
    second?: {
      title?: string;
      summary?: string;
      out?: Array<{ name: string; qty: number }>;
      inn?: Array<{ name: string; qty: number }>;
    };
  } | null;
  mainGuide?: Array<{ namePt: string; text: string }>;
};

export type LegacyArchivedPersonal = {
  id: string;
  title: string;
  plan?: string;
  baseId?: string;
  main?: LegacyCard[];
  side?: LegacyCard[];
};

export type LegacyDeck = {
  brand?: string;
  inventoryNote?: string;
  recommended?: string;
  shop?: LegacyShopItem[];
  versions?: LegacyVersion[];
  archivedPersonal?: LegacyArchivedPersonal[];
  combos?: Array<{
    id: string;
    title?: string;
    scenario?: string;
    scenarios?: string[];
    summary?: string;
    steps?: string[];
    cards?: LegacyCard[];
    notes?: string;
  }>;
  owned?: Record<string, number>;
  inventoryCatalog?: LegacyCard[];
};

export function loadLegacyDeck(): LegacyDeck {
  const filePath = path.join(process.cwd(), "legacy", "deck-data.js");
  const raw = readFileSync(filePath, "utf8");
  const json = raw.replace(/^[\s\S]*?window\.MONARCA_DECK\s*=\s*/, "").replace(/;\s*$/, "");
  return JSON.parse(json) as LegacyDeck;
}

export function collectLegacyCards(deck: LegacyDeck): Map<number, LegacyCard> {
  const map = new Map<number, LegacyCard>();
  const put = (card?: LegacyCard) => {
    if (!card?.id) return;
    const current = map.get(card.id);
    map.set(card.id, { ...current, ...card });
  };

  for (const card of deck.inventoryCatalog ?? []) put(card);
  for (const version of deck.versions ?? []) {
    for (const card of [...(version.main ?? []), ...(version.side ?? []), ...(version.extra ?? [])]) {
      put(card);
    }
  }
  for (const archived of deck.archivedPersonal ?? []) {
    for (const card of [...(archived.main ?? []), ...(archived.side ?? [])]) {
      put(card);
    }
  }
  for (const combo of deck.combos ?? []) {
    for (const card of combo.cards ?? []) put(card);
  }
  for (const item of deck.shop ?? []) {
    put(item);
    for (const sub of item.substitutes ?? []) put(sub);
  }
  return map;
}
