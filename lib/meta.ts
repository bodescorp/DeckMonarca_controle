import { prisma } from "./db";
import { ensureCards, refreshBanlist } from "./card-cache";
import { isTcgFormat } from "./banlist";

const SEARCH = "https://ygoprodeck.com/api/decks/getDecks.php";
const UA = "DeckMonarca/2.0 (local deck manager; cache tournament lists)";

type RemoteDeck = {
  deckNum: number;
  deck_name: string;
  format: string;
  pretty_url: string;
  submit_date?: string;
  tournamentName?: string | null;
  tournamentPlacement?: string | null;
  tournamentPlayerName?: string | null;
  main_deck?: string;
  side_deck?: string;
};

function parseIds(raw: unknown): number[] {
  if (Array.isArray(raw)) return raw.map(Number).filter((id) => id > 0);
  if (typeof raw !== "string" || !raw.trim()) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.map(Number).filter((id) => id > 0) : [];
  } catch {
    return [];
  }
}

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url, {
    headers: { Accept: "application/json", "User-Agent": UA },
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(`YGOPRODeck decks ${response.status}`);
  }
  return (await response.json()) as T;
}

async function fetchDeckList(params: Record<string, string>): Promise<RemoteDeck[]> {
  const url = `${SEARCH}?${new URLSearchParams(params).toString()}`;
  const payload = await getJson<RemoteDeck[] | { error?: string }>(url);
  if (!Array.isArray(payload)) return [];
  return payload;
}

async function fetchExtraIds(prettyUrl: string): Promise<number[]> {
  try {
    const response = await fetch(`https://ygoprodeck.com/deck/${prettyUrl}`, {
      headers: { "User-Agent": UA },
      cache: "no-store",
    });
    if (!response.ok) return [];
    const html = await response.text();
    const match = html.match(/var extradeckjs = '(\[.*?\])';/);
    return match ? parseIds(match[1]) : [];
  } catch {
    return [];
  }
}

function uniqueByUrl(decks: RemoteDeck[]) {
  const map = new Map<string, RemoteDeck>();
  for (const deck of decks) {
    if (deck.pretty_url) map.set(deck.pretty_url, deck);
  }
  return [...map.values()];
}

export async function syncMetaDecks() {
  const queries = await Promise.all([
    fetchDeckList({ name: "Monarch", format: "Tournament Meta Decks" }),
    fetchDeckList({ name: "Monarch", format: "Meta Decks" }),
  ]);

  const decks = uniqueByUrl(queries.flat()).filter((deck) => {
    const hay = `${deck.deck_name} ${deck.pretty_url} ${deck.format} ${deck.tournamentName || ""}`;
    const monarch = hay.toLowerCase().includes("monarch") || hay.toLowerCase().includes("domain");
    return monarch && isTcgFormat(deck.format, deck.deck_name, deck.pretty_url, deck.tournamentName);
  });

  await prisma.metaDeck.deleteMany({
    where: {
      OR: [
        { format: { contains: "Genesys", mode: "insensitive" } },
        { name: { contains: "Genesys", mode: "insensitive" } },
        { tournamentName: { contains: "Genesys", mode: "insensitive" } },
        { id: { contains: "genesys", mode: "insensitive" } },
      ],
    },
  });

  const now = new Date();
  const allIds: number[] = [];

  for (const deck of decks) {
    const extraIds = await fetchExtraIds(deck.pretty_url);
    const mainIds = parseIds(deck.main_deck);
    const sideIds = parseIds(deck.side_deck);
    allIds.push(...mainIds, ...extraIds, ...sideIds);
    await prisma.metaDeck.upsert({
      where: { id: deck.pretty_url },
      create: {
        id: deck.pretty_url,
        deckNum: deck.deckNum,
        name: deck.deck_name,
        format: deck.format,
        tournamentName: deck.tournamentName ?? null,
        placement: deck.tournamentPlacement ?? null,
        playerName: deck.tournamentPlayerName ?? null,
        submitDate: deck.submit_date ?? null,
        sourceUrl: `https://ygoprodeck.com/deck/${deck.pretty_url}`,
        mainIds,
        extraIds,
        sideIds,
        fetchedAt: now,
      },
      update: {
        deckNum: deck.deckNum,
        name: deck.deck_name,
        format: deck.format,
        tournamentName: deck.tournamentName ?? null,
        placement: deck.tournamentPlacement ?? null,
        playerName: deck.tournamentPlayerName ?? null,
        submitDate: deck.submit_date ?? null,
        sourceUrl: `https://ygoprodeck.com/deck/${deck.pretty_url}`,
        mainIds,
        extraIds,
        sideIds,
        fetchedAt: now,
      },
    });
    await new Promise((resolve) => setTimeout(resolve, 180));
  }

  await ensureCards(allIds);
  await refreshBanlist();
  return { decks: decks.length };
}

export type CountMap = Record<number, number>;

export function countIds(ids: unknown): CountMap {
  const map: CountMap = {};
  for (const id of parseIds(ids)) {
    map[id] = (map[id] || 0) + 1;
  }
  return map;
}

export function overlapAgainstInventory(need: CountMap, owned: CountMap) {
  let needed = 0;
  let have = 0;
  const missing: Array<{ id: number; need: number; have: number }> = [];
  for (const [rawId, qty] of Object.entries(need)) {
    const id = Number(rawId);
    needed += qty;
    const ownedQty = owned[id] || 0;
    have += Math.min(qty, ownedQty);
    if (ownedQty < qty) missing.push({ id, need: qty - ownedQty, have: ownedQty });
  }
  return {
    needed,
    have,
    missingCopies: needed - have,
    overlapPct: needed ? Math.round((have / needed) * 100) : 0,
    missing,
  };
}
