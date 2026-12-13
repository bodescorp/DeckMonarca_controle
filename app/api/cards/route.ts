import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { ensureCards } from "@/lib/card-cache";
import { cardSearchScore, foldText } from "@/lib/card-search";
import { fetchCardByName, fetchCardsByFuzzy } from "@/lib/ygoprodeck";

type SearchCard = {
  id: number;
  name: string;
  namePt: string;
  imagePath: string;
  type: string;
  banTcg: string | null;
};

function rankCards(query: string, cards: SearchCard[], owned: Record<number, number>) {
  const ranked = cards
    .map((card) => ({
      card,
      score: cardSearchScore(query, [card.name, card.namePt]),
    }))
    .filter((item) => item.score > 0)
    .sort(
      (a, b) =>
        b.score - a.score ||
        Number(Boolean(owned[b.card.id])) - Number(Boolean(owned[a.card.id])) ||
        a.card.namePt.localeCompare(b.card.namePt, "pt-BR"),
    );

  const unique = new Map<string, SearchCard>();
  for (const item of ranked) {
    const key = foldText(item.card.name);
    const previous = unique.get(key);
    if (!previous) {
      unique.set(key, item.card);
      continue;
    }
    const previousOwned = Boolean(owned[previous.id]);
    const currentOwned = Boolean(owned[item.card.id]);
    if (currentOwned && !previousOwned) unique.set(key, item.card);
    else if (currentOwned === previousOwned && item.card.id < previous.id) unique.set(key, item.card);
  }

  return [...unique.values()].slice(0, 16).map((card) => ({
    ...card,
    have: owned[card.id] || 0,
  }));
}

async function ownedMap() {
  const rows = await prisma.inventoryItem.findMany({ select: { cardId: true, qty: true } });
  const owned: Record<number, number> = {};
  for (const row of rows) owned[row.cardId] = row.qty;
  return owned;
}

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.get("q")?.trim();
  const id = request.nextUrl.searchParams.get("id");

  if (id) {
    const cardId = Number(id);
    const cached = await prisma.card.findUnique({ where: { id: cardId } });
    if (cached) {
      return NextResponse.json(cached);
    }
    const [saved] = await ensureCards([cardId]);
    if (!saved) {
      return NextResponse.json({ error: "Carta não encontrada" }, { status: 404 });
    }
    return NextResponse.json(saved);
  }

  if (!query) {
    return NextResponse.json({ error: "Informe q ou id" }, { status: 400 });
  }

  const owned = await ownedMap();
  const local = await prisma.card.findMany({
    select: { id: true, name: true, namePt: true, imagePath: true, type: true, banTcg: true },
  });
  const localHits = rankCards(query, local, owned);
  if (localHits.length) {
    return NextResponse.json({ data: localHits, source: "cache" });
  }

  const exact = await fetchCardByName(query);
  const fuzzy = exact ? [exact] : await fetchCardsByFuzzy(query);
  const remote = fuzzy.length ? fuzzy : await fetchCardsByFuzzy(query, "pt");
  if (!remote.length) return NextResponse.json({ data: [], source: "api" });

  const saved = await ensureCards(remote.map((card) => card.id));
  const remoteCards = saved.map((card) => ({
    id: card.id,
    name: card.name,
    namePt: card.namePt,
    imagePath: card.imagePath,
    type: card.type,
    banTcg: card.banTcg,
  }));
  const ranked = rankCards(query, remoteCards, owned);
  return NextResponse.json({
    data: ranked.length ? ranked : rankCards("", remoteCards, owned),
    source: "api",
  });
}
