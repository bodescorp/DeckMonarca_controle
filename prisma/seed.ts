import { PrismaClient } from "@prisma/client";
import { collectLegacyCards, loadLegacyDeck, type LegacyCard } from "../lib/load-legacy-deck";
import { syncCards } from "./sync-cards";

const prisma = new PrismaClient();

function requireCardId(card: LegacyCard | undefined, nameById: Map<string, number>): number {
  if (card?.id) return card.id;
  if (card?.name && nameById.has(card.name)) return nameById.get(card.name)!;
  throw new Error(`Carta sem id: ${card?.name ?? "desconhecida"}`);
}

async function main() {
  await syncCards();
  const { refreshBanlist } = await import("../lib/card-cache");
  const bans = await refreshBanlist();
  console.log(`Banlist atualizada: ${bans.updated} cartas`);

  const deck = loadLegacyDeck();
  const cards = await prisma.card.findMany();
  const nameById = new Map(cards.map((card) => [card.name, card.id]));
  const idByName = nameById;
  const legacyCards = collectLegacyCards(deck);
  for (const legacy of legacyCards.values()) {
    if (legacy.id && legacy.name) idByName.set(legacy.name, legacy.id);
  }

  const inventoryCount = await prisma.inventoryItem.count();

  await prisma.$transaction([
    prisma.comboCard.deleteMany(),
    prisma.combo.deleteMany(),
    prisma.shopSubstitute.deleteMany(),
    prisma.shopItem.deleteMany(),
    prisma.deckGuide.deleteMany(),
    prisma.sidePlan.deleteMany(),
    prisma.deckSlot.deleteMany(),
    prisma.deckVersion.deleteMany(),
  ]);

  await prisma.appMeta.upsert({
    where: { id: 1 },
    create: {
      id: 1,
      brand: deck.brand ?? "Monarca 2026",
      inventoryNote: deck.inventoryNote ?? "",
      recommendedVersionId: deck.recommended ?? "ema-domain",
    },
    update: {
      brand: deck.brand ?? "Monarca 2026",
      inventoryNote: deck.inventoryNote ?? "",
      recommendedVersionId: deck.recommended ?? "ema-domain",
    },
  });

  const inventoryByName = new Map<string, number>();
  if (inventoryCount === 0) {
    for (const [name, qty] of Object.entries(deck.owned ?? {})) {
      const cardId = idByName.get(name);
      if (!cardId) {
        console.warn(`Inventário sem carta: ${name}`);
        continue;
      }
      inventoryByName.set(name, qty);
      await prisma.inventoryItem.create({ data: { cardId, qty } });
    }
  } else {
    console.log(`Inventário preservado: ${inventoryCount} nomes`);
  }

  for (const [index, version] of (deck.versions ?? []).entries()) {
    await prisma.deckVersion.create({
      data: {
        id: version.id,
        sort: version.num ?? index + 1,
        title: version.title,
        subtitle: version.subtitle ?? null,
        tag: version.tag ?? null,
        format: version.format ?? null,
        plan: version.plan ?? "",
        notes: version.notes ?? [],
        recommended: version.id === (deck.recommended ?? "ema-domain"),
        extraNote: (version.extra ?? []).length ? null : "Vazio — necessário para Domain.",
      },
    });

    const slots = [
      ...(version.main ?? []).map((card, sort) => ({ card, section: "main", sort })),
      ...(version.side ?? []).map((card, sort) => ({ card, section: "side", sort })),
      ...(version.extra ?? []).map((card, sort) => ({ card, section: "extra", sort })),
    ];

    for (const slot of slots) {
      const cardId = requireCardId(slot.card, idByName);
      await prisma.deckSlot.create({
        data: {
          versionId: version.id,
          section: slot.section,
          qty: Number(slot.card.qty ?? 1),
          cardId,
          namePt: slot.card.namePt ?? slot.card.name,
          role: slot.card.role ?? null,
          sort: slot.sort,
        },
      });
    }

    if (version.sets?.first) {
      await prisma.sidePlan.create({
        data: {
          versionId: version.id,
          kind: "first",
          title: version.sets.first.title ?? "Ir 1º",
          summary: version.sets.first.summary ?? "",
          out: version.sets.first.out ?? [],
          inn: version.sets.first.inn ?? [],
        },
      });
    }
    if (version.sets?.second) {
      await prisma.sidePlan.create({
        data: {
          versionId: version.id,
          kind: "second",
          title: version.sets.second.title ?? "Ir 2º",
          summary: version.sets.second.summary ?? "",
          out: version.sets.second.out ?? [],
          inn: version.sets.second.inn ?? [],
        },
      });
    }

    for (const [sort, guide] of (version.mainGuide ?? []).entries()) {
      await prisma.deckGuide.create({
        data: {
          versionId: version.id,
          namePt: guide.namePt,
          text: guide.text,
          sort,
        },
      });
    }
  }

  for (const [sort, combo] of (deck.combos ?? []).entries()) {
    await prisma.combo.create({
      data: {
        id: combo.id,
        title: combo.title ?? combo.id,
        summary: combo.summary ?? "",
        scenario: combo.scenario ?? null,
        scenarios: combo.scenarios ?? undefined,
        steps: combo.steps ?? [],
        notes: combo.notes ?? null,
        sort,
      },
    });
    for (const [cardSort, card] of (combo.cards ?? []).entries()) {
      await prisma.comboCard.create({
        data: {
          comboId: combo.id,
          cardId: requireCardId(card, idByName),
          qty: card.qty ?? null,
          roleInCombo: card.roleInCombo ?? null,
          namePt: card.namePt ?? card.name,
          sort: cardSort,
        },
      });
    }
  }

  for (const [sort, item] of (deck.shop ?? []).entries()) {
    const created = await prisma.shopItem.create({
      data: {
        cardId: requireCardId(item, idByName),
        want: Number(item.want ?? item.qty ?? 0),
        have: Number(item.have ?? 0),
        need: Number(item.need ?? item.qty ?? 0),
        qty: Number(item.qty ?? item.need ?? 0),
        priority: Number(item.priority ?? 3),
        groupName: item.group ?? null,
        why: item.why ?? "",
        noGoodSub: Boolean(item.noGoodSub),
        banned: Boolean(item.banned),
        sort,
      },
    });
    for (const [subSort, sub] of (item.substitutes ?? []).entries()) {
      await prisma.shopSubstitute.create({
        data: {
          shopId: created.id,
          cardId: requireCardId(sub, idByName),
          have: Number(sub.have ?? 0),
          owned: Boolean(sub.owned),
          note: sub.note ?? null,
          sort: subSort,
        },
      });
    }
  }

  for (const archived of deck.archivedPersonal ?? []) {
    const slots = [
      ...(archived.main ?? []).map((card, sort) => ({ card, section: "main", sort })),
      ...(archived.side ?? []).map((card, sort) => ({ card, section: "side", sort })),
    ];
    await prisma.customSlot.deleteMany({ where: { listId: archived.id } });
    await prisma.customList.upsert({
      where: { id: archived.id },
      create: {
        id: archived.id,
        title: archived.title,
        plan: archived.plan ?? "Arquivo pessoal.",
        baseId: archived.baseId ?? null,
        slots: {
          create: slots.map((slot) => ({
            section: slot.section,
            qty: Number(slot.card.qty ?? 1),
            cardId: requireCardId(slot.card, idByName),
            sort: slot.sort,
          })),
        },
      },
      update: {
        title: archived.title,
        plan: archived.plan ?? "Arquivo pessoal.",
        baseId: archived.baseId ?? null,
        slots: {
          create: slots.map((slot) => ({
            section: slot.section,
            qty: Number(slot.card.qty ?? 1),
            cardId: requireCardId(slot.card, idByName),
            sort: slot.sort,
          })),
        },
      },
    });
  }
  if ((deck.archivedPersonal ?? []).length) {
    console.log(`Arquivo pessoal: ${(deck.archivedPersonal ?? []).length} lista(s) na Personalizada`);
  }

  try {
    const { syncMetaDecks } = await import("../lib/meta");
    const meta = await syncMetaDecks();
    console.log(`Meta ok: ${meta.decks} listas públicas`);
  } catch (error) {
    console.warn("Meta não sincronizou agora:", error);
  }

  try {
    const { writeDocs } = await import("../lib/docs");
    await writeDocs();
    console.log("Docs ok: docs/contexto-deck.md e prompts");
  } catch (error) {
    console.warn("Docs não gerados agora:", error);
  }

  console.log(
    `Seed ok: ${cards.length} cartas, ${(deck.versions ?? []).length} listas, inventário ${inventoryCount || inventoryByName.size}`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
