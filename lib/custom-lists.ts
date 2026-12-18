import { prisma } from "./db";
import type { GuideCard } from "./guide";
import { ensureCards } from "./card-cache";
import { maxCopies } from "./banlist";

export type CustomListView = {
  id: string;
  title: string;
  tag: string | null;
  subtitle: string | null;
  plan: string;
  notes: string[];
  extraNote: string | null;
  main: GuideCard[];
  side: GuideCard[];
  extra: GuideCard[];
  sets: {
    first: null;
    second: null;
  };
  mainGuide: Array<{ namePt: string; text: string }>;
};

function toCard(slot: {
  qty: number;
  card: {
    id: number;
    name: string;
    namePt: string;
    imagePath: string;
    desc: string;
    descPt: string;
    type: string;
    banTcg: string | null;
  };
}): GuideCard {
  return {
    id: slot.card.id,
    qty: slot.qty,
    name: slot.card.name,
    namePt: slot.card.namePt,
    image: slot.card.imagePath,
    desc: slot.card.descPt || slot.card.desc,
    type: slot.card.type,
    banTcg: slot.card.banTcg,
  };
}

export async function loadCustomLists(): Promise<CustomListView[]> {
  const lists = await prisma.customList.findMany({
    orderBy: { updatedAt: "desc" },
    include: { slots: { include: { card: true }, orderBy: { sort: "asc" } } },
  });

  return lists.map((list) => ({
    id: list.id,
    title: list.title,
    tag: "Personalizada",
    subtitle: list.baseId ? "Cópia editável" : "Lista própria",
    plan: list.plan,
    notes: [
      list.plan.startsWith("Arquivo")
        ? "Arquivo fora do ranking de Listas. Continua editável; não muda a coleção."
        : "Lista pessoal. Alterar cartas aqui não muda a coleção nem as listas prontas.",
    ],
    extraNote: "Vazio — necessário para Domain.",
    main: list.slots.filter((slot) => slot.section === "main").map(toCard),
    side: list.slots.filter((slot) => slot.section === "side").map(toCard),
    extra: [],
    sets: { first: null, second: null },
    mainGuide: [],
  }));
}

type SlotInput = { id: number; qty: number };

function normalizeSlots(cards: SlotInput[]) {
  const merged = new Map<number, number>();
  for (const card of cards) {
    const id = Number(card.id);
    const qty = Math.max(0, Math.floor(Number(card.qty) || 0));
    if (!id || !qty) continue;
    merged.set(id, (merged.get(id) || 0) + qty);
  }
  return [...merged.entries()].map(([id, qty], sort) => ({ id, qty, sort }));
}

async function assertLegalCopies(main: SlotInput[], side: SlotInput[]) {
  const ids = [...new Set([...main, ...side].map((card) => card.id))];
  await ensureCards(ids);
  const cards = await prisma.card.findMany({ where: { id: { in: ids } } });
  const byId = new Map(cards.map((card) => [card.id, card]));
  const total = new Map<number, number>();
  for (const card of [...main, ...side]) {
    total.set(card.id, (total.get(card.id) || 0) + card.qty);
  }
  for (const [id, qty] of total) {
    const card = byId.get(id);
    if (!card) throw new Error(`Carta ${id} não está no catálogo.`);
    const max = maxCopies(card.banTcg);
    if (qty > max) {
      throw new Error(`${card.namePt} passa do limite da F/L: ${qty} > ${max}.`);
    }
    if (/fusion|synchro|xyz|link/i.test(card.type) || /extra/i.test(card.type)) {
      throw new Error(`${card.namePt} é Extra Deck. Domain exige Extra vazio.`);
    }
  }
}

export async function createCustomList(input: { title?: string; baseId?: string }) {
  const title = (input.title || "").trim() || "Minha lista";
  const baseId = input.baseId?.trim() || "";
  const id = `custom-${Date.now()}`;
  let plan = "Lista pessoal montada por você.";
  const slots: Array<{ section: string; qty: number; cardId: number; sort: number }> = [];

  if (baseId) {
    const base = await prisma.deckVersion.findUnique({
      where: { id: baseId },
      include: { slots: { orderBy: { sort: "asc" } } },
    });
    if (!base) throw new Error("Lista base não encontrada.");
    plan = `Cópia de ${base.title}. Edite main e side. A coleção não muda.`;
    for (const slot of base.slots) {
      if (slot.section !== "main" && slot.section !== "side") continue;
      slots.push({ section: slot.section, qty: slot.qty, cardId: slot.cardId, sort: slot.sort });
    }
  }

  await prisma.customList.create({
    data: {
      id,
      title,
      plan,
      baseId: baseId || null,
      slots: { create: slots },
    },
  });
  return id;
}

export async function saveCustomList(input: {
  id: string;
  title?: string;
  main: SlotInput[];
  side: SlotInput[];
}) {
  const list = await prisma.customList.findUnique({ where: { id: input.id } });
  if (!list) throw new Error("Lista personalizada não encontrada.");
  const main = normalizeSlots(input.main);
  const side = normalizeSlots(input.side);
  await assertLegalCopies(main, side);

  await prisma.$transaction([
    prisma.customSlot.deleteMany({ where: { listId: input.id } }),
    prisma.customList.update({
      where: { id: input.id },
      data: {
        title: (input.title || list.title).trim() || list.title,
        slots: {
          create: [
            ...main.map((card) => ({ section: "main", qty: card.qty, cardId: card.id, sort: card.sort })),
            ...side.map((card) => ({ section: "side", qty: card.qty, cardId: card.id, sort: card.sort })),
          ],
        },
      },
    }),
  ]);
}

export async function deleteCustomList(id: string) {
  await prisma.customList.deleteMany({ where: { id } });
}
