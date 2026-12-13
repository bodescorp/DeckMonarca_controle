export type ListLane = "atual" | "variacao" | "futuro" | "referencia" | "ilegal";

export const LIST_LANE_ORDER: ListLane[] = ["atual", "variacao", "futuro", "referencia", "ilegal"];

export const LIST_LANE_LABEL: Record<ListLane, string> = {
  atual: "Jogar agora",
  variacao: "Variações fortes",
  futuro: "Versões futuras",
  referencia: "Referência",
  ilegal: "Ilegais na banlist",
};

export function listLane(
  version: { id: string; legal: boolean; playable: boolean; tag?: string | null },
  recommendedId: string,
): ListLane {
  if (!version.legal) return "ilegal";
  if (!version.playable) return "futuro";
  if (version.id === recommendedId) return "atual";
  if ((version.tag || "").toLowerCase().includes("refer")) return "referencia";
  return "variacao";
}

export const CLOSE_META_OVERLAP = 85;
