import { PrismaClient } from "@prisma/client";
import { collectLegacyCards, loadLegacyDeck } from "../lib/load-legacy-deck";
import {
  ensureCardImage,
  fetchCardsByIds,
  fetchDatabaseVersion,
} from "../lib/ygoprodeck";

const prisma = new PrismaClient();

export async function syncCards(force = false) {
  const deck = loadLegacyDeck();
  const legacyCards = collectLegacyCards(deck);
  const ids = [...legacyCards.keys()];

  const remoteVersion = await fetchDatabaseVersion();
  const state = await prisma.syncState.findUnique({ where: { id: 1 } });
  const cached = await prisma.card.findMany({ select: { id: true } });
  const cachedIds = new Set(cached.map((card) => card.id));
  const missing = ids.filter((id) => !cachedIds.has(id));

  const shouldSync =
    force || missing.length > 0 || !state?.databaseVersion || state.databaseVersion !== remoteVersion;

  if (!shouldSync) {
    return { synced: 0, skipped: true, remoteVersion };
  }

  const [english, portuguese] = await Promise.all([
    fetchCardsByIds(ids),
    fetchCardsByIds(ids, "pt"),
  ]);
  const ptById = new Map(portuguese.map((card) => [card.id, card]));
  const now = new Date();
  let synced = 0;

  for (const card of english) {
    const pt = ptById.get(card.id);
    const legacy = legacyCards.get(card.id);
    const imagePath = await ensureCardImage(card);
    await prisma.card.upsert({
      where: { id: card.id },
      create: {
        id: card.id,
        name: card.name,
        namePt: pt?.name || legacy?.namePt || card.name,
        type: card.type,
        frameType: card.frameType,
        desc: card.desc,
        descPt: pt?.desc || card.desc,
        atk: card.atk ?? null,
        def: card.def ?? null,
        level: card.level ?? null,
        attribute: card.attribute ?? null,
        race: card.race ?? null,
        archetype: card.archetype ?? null,
        banTcg: card.banlist_info?.ban_tcg ?? null,
        ygoprodeckUrl: card.ygoprodeck_url ?? null,
        imagePath,
        pricesJson: card.card_prices?.[0] ?? undefined,
        syncedAt: now,
      },
      update: {
        name: card.name,
        namePt: pt?.name || legacy?.namePt || card.name,
        type: card.type,
        frameType: card.frameType,
        desc: card.desc,
        descPt: pt?.desc || card.desc,
        atk: card.atk ?? null,
        def: card.def ?? null,
        level: card.level ?? null,
        attribute: card.attribute ?? null,
        race: card.race ?? null,
        archetype: card.archetype ?? null,
        banTcg: card.banlist_info?.ban_tcg ?? null,
        ygoprodeckUrl: card.ygoprodeck_url ?? null,
        imagePath,
        pricesJson: card.card_prices?.[0] ?? undefined,
        syncedAt: now,
      },
    });
    synced += 1;
  }

  const missingFromApi = ids.filter((id) => !english.some((card) => card.id === id));
  if (missingFromApi.length) {
    throw new Error(`Cartas ausentes na API: ${missingFromApi.join(", ")}`);
  }

  await prisma.syncState.upsert({
    where: { id: 1 },
    create: {
      id: 1,
      databaseVersion: remoteVersion,
      lastSyncedAt: now,
    },
    update: {
      databaseVersion: remoteVersion,
      lastSyncedAt: now,
    },
  });

  return { synced, skipped: false, remoteVersion };
}

async function main() {
  const result = await syncCards(process.argv.includes("--force"));
  console.log(result);
}

if (process.argv[1]?.includes("sync-cards")) {
  main()
    .catch((error) => {
      console.error(error);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
