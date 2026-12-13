import { prisma } from "./db";
import {
  ensureCardImage,
  fetchCardsByIds,
  type YgoCard,
} from "./ygoprodeck";

function cardData(english: YgoCard, portuguese: YgoCard | undefined, imagePath: string) {
  return {
    id: english.id,
    name: english.name,
    namePt: portuguese?.name || english.name,
    type: english.type,
    frameType: english.frameType,
    desc: english.desc,
    descPt: portuguese?.desc || english.desc,
    atk: english.atk ?? null,
    def: english.def ?? null,
    level: english.level ?? null,
    attribute: english.attribute ?? null,
    race: english.race ?? null,
    archetype: english.archetype ?? null,
    banTcg: english.banlist_info?.ban_tcg ?? null,
    ygoprodeckUrl: english.ygoprodeck_url ?? null,
    imagePath,
    pricesJson: english.card_prices?.[0] ?? undefined,
    syncedAt: new Date(),
  };
}

export async function ensureCards(ids: number[]) {
  const unique = [...new Set(ids.filter((id) => Number.isFinite(id) && id > 0))];
  if (!unique.length) return [];

  const cached = await prisma.card.findMany({ where: { id: { in: unique } } });
  const have = new Set(cached.map((card) => card.id));
  const missing = unique.filter((id) => !have.has(id));

  for (const card of cached) {
    await ensureCardImage({
      id: card.id,
      name: card.name,
      type: card.type,
      frameType: card.frameType,
      desc: card.desc,
    });
  }

  if (!missing.length) return prisma.card.findMany({ where: { id: { in: unique } } });

  const [english, portuguese] = await Promise.all([
    fetchCardsByIds(missing),
    fetchCardsByIds(missing, "pt"),
  ]);
  const ptById = new Map(portuguese.map((card) => [card.id, card]));

  for (const card of english) {
    const imagePath = await ensureCardImage(card);
    const data = cardData(card, ptById.get(card.id), imagePath);
    await prisma.card.upsert({
      where: { id: card.id },
      create: data,
      update: data,
    });
  }

  return prisma.card.findMany({ where: { id: { in: unique } } });
}

export async function refreshBanlist() {
  const ids = (await prisma.card.findMany({ select: { id: true } })).map((card) => card.id);
  if (!ids.length) return { updated: 0 };
  const english = await fetchCardsByIds(ids);
  let updated = 0;
  for (const card of english) {
    await prisma.card.update({
      where: { id: card.id },
      data: { banTcg: card.banlist_info?.ban_tcg ?? null },
    });
    updated += 1;
  }
  return { updated };
}
