import { prisma } from "@/lib/db";

export type GuideCard = {
  id: number;
  qty: number;
  name: string;
  namePt: string;
  image: string;
  desc: string;
  type: string;
  have?: number;
  banTcg?: string | null;
};

export type GuidePayload = {
  brand: string;
  inventoryNote: string;
  recommended: string;
  versions: Array<{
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
      first: SidePlanView | null;
      second: SidePlanView | null;
    };
    mainGuide: Array<{ namePt: string; text: string }>;
  }>;
  combos: Array<{
    id: string;
    title: string;
    summary: string;
    steps: string[];
    notes: string | null;
    cards: Array<GuideCard & { roleInCombo: string | null; qty: number }>;
  }>;
  shop: Array<{
    id: number;
    name: string;
    namePt: string;
    image: string;
    desc: string;
    type: string;
    need: number;
    have: number;
    qty: number;
    priority: number;
    why: string;
    banned: boolean;
    banTcg: string | null;
    substitutes: Array<{
      id: number;
      name: string;
      namePt: string;
      image: string;
      desc: string;
      type: string;
      banTcg?: string | null;
      have: number;
      owned: boolean;
      note: string | null;
    }>;
  }>;
  inventory: Array<GuideCard & { have: number }>;
  owned: Record<string, number>;
};

type SidePlanView = {
  title: string;
  summary: string;
  out: Array<{ name: string; qty: number }>;
  inn: Array<{ name: string; qty: number }>;
};

function asNotes(value: unknown): string[] {
  return Array.isArray(value) ? value.map(String) : [];
}

function asQtyList(value: unknown): Array<{ name: string; qty: number }> {
  if (!Array.isArray(value)) return [];
  return value.map((item) => ({
    name: String((item as { name?: string }).name ?? ""),
    qty: Number((item as { qty?: number }).qty ?? 0),
  }));
}

function asSteps(value: unknown): string[] {
  return Array.isArray(value) ? value.map(String) : [];
}

export async function loadGuide(): Promise<GuidePayload> {
  const [meta, versions, combos, shop, inventory] = await Promise.all([
    prisma.appMeta.findUnique({ where: { id: 1 } }),
    prisma.deckVersion.findMany({
      orderBy: { sort: "asc" },
      include: {
        slots: { include: { card: true }, orderBy: { sort: "asc" } },
        sidePlans: true,
        guides: { orderBy: { sort: "asc" } },
      },
    }),
    prisma.combo.findMany({
      orderBy: { sort: "asc" },
      include: { cards: { include: { card: true }, orderBy: { sort: "asc" } } },
    }),
    prisma.shopItem.findMany({
      orderBy: { sort: "asc" },
      include: {
        card: true,
        substitutes: { include: { card: true }, orderBy: { sort: "asc" } },
      },
    }),
    prisma.inventoryItem.findMany({ include: { card: true } }),
  ]);

  const owned: Record<string, number> = {};
  for (const item of inventory) {
    owned[item.card.name] = item.qty;
  }

  return {
    brand: meta?.brand ?? "Monarca 2026",
    inventoryNote: meta?.inventoryNote ?? "",
    recommended: meta?.recommendedVersionId ?? versions[0]?.id ?? "",
    versions: versions.map((version) => {
      const first = version.sidePlans.find((plan) => plan.kind === "first");
      const second = version.sidePlans.find((plan) => plan.kind === "second");
      const toCards = (section: string): GuideCard[] =>
        version.slots
          .filter((slot) => slot.section === section)
          .map((slot) => ({
            id: slot.card.id,
            qty: slot.qty,
            name: slot.card.name,
            namePt: slot.namePt || slot.card.namePt,
            image: slot.card.imagePath,
            desc: slot.card.descPt || slot.card.desc,
            type: slot.card.type,
            banTcg: slot.card.banTcg,
          }));

      return {
        id: version.id,
        title: version.title,
        tag: version.tag,
        subtitle: version.subtitle,
        plan: version.plan,
        notes: asNotes(version.notes),
        extraNote: version.extraNote,
        main: toCards("main"),
        side: toCards("side"),
        extra: toCards("extra"),
        sets: {
          first: first
            ? {
                title: first.title,
                summary: first.summary,
                out: asQtyList(first.out),
                inn: asQtyList(first.inn),
              }
            : null,
          second: second
            ? {
                title: second.title,
                summary: second.summary,
                out: asQtyList(second.out),
                inn: asQtyList(second.inn),
              }
            : null,
        },
        mainGuide: version.guides.map((guide) => ({ namePt: guide.namePt, text: guide.text })),
      };
    }),
    combos: combos.map((combo) => ({
      id: combo.id,
      title: combo.title,
      summary: combo.summary,
      steps: asSteps(combo.steps),
      notes: combo.notes,
      cards: combo.cards.map((card) => ({
        id: card.card.id,
        qty: card.qty ?? 0,
        name: card.card.name,
        namePt: card.namePt || card.card.namePt,
        image: card.card.imagePath,
        desc: card.card.descPt || card.card.desc,
        type: card.card.type,
        banTcg: card.card.banTcg,
        roleInCombo: card.roleInCombo,
      })),
    })),
    shop: shop.map((item) => ({
      id: item.card.id,
      name: item.card.name,
      namePt: item.card.namePt,
      image: item.card.imagePath,
      desc: item.card.descPt || item.card.desc,
      type: item.card.type,
      need: item.need,
      have: item.have,
      qty: item.qty,
      priority: item.priority,
      why: item.why,
      banned: item.banned || item.card.banTcg === "Forbidden",
      banTcg: item.card.banTcg,
      substitutes: item.substitutes.map((sub) => ({
        id: sub.card.id,
        name: sub.card.name,
      namePt: sub.card.namePt,
      image: sub.card.imagePath,
      desc: sub.card.descPt || sub.card.desc,
      type: sub.card.type,
      banTcg: sub.card.banTcg,
      have: sub.have,
        owned: sub.owned,
        note: sub.note,
      })),
    })),
    inventory: inventory
      .map((item) => ({
        id: item.card.id,
        qty: item.qty,
        have: item.qty,
        name: item.card.name,
        namePt: item.card.namePt,
        image: item.card.imagePath,
        desc: item.card.descPt || item.card.desc,
        type: item.card.type,
        banTcg: item.card.banTcg,
      }))
      .sort((a, b) => a.namePt.localeCompare(b.namePt, "pt-BR")),
    owned,
  };
}
