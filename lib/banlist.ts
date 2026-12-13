export const BANLIST_EFFECTIVE = "2026-10-19";
export const BANLIST_SOURCE = "https://www.yugioh-card.com/en/limited/list_2026-10-19/";

export type BanStatus = "Forbidden" | "Limited" | "Semi-Limited";

export type LegalityIssue = {
  id: number;
  name: string;
  namePt: string;
  qty: number;
  max: number;
  banTcg: string | null;
  reason: string;
};

export function maxCopies(banTcg?: string | null): number {
  if (banTcg === "Forbidden") return 0;
  if (banTcg === "Limited") return 1;
  if (banTcg === "Semi-Limited") return 2;
  return 3;
}

export function copiesToAcquire(need: number, have: number, banTcg?: string | null): number {
  const cap = maxCopies(banTcg);
  if (cap <= 0) return 0;
  return Math.max(0, Math.min(Number(need) || 0, cap) - (Number(have) || 0));
}

export function banLabel(banTcg?: string | null): string | null {
  if (banTcg === "Forbidden") return "Banida";
  if (banTcg === "Limited") return "Limitada · 1";
  if (banTcg === "Semi-Limited") return "Semi-limitada · 2";
  return null;
}

export function isTcgFormat(...parts: Array<string | null | undefined>): boolean {
  const hay = parts.filter(Boolean).join(" ").toLowerCase();
  return !hay.includes("genesys");
}

export function isTcgBanlistFormat(format?: string | null): boolean {
  return isTcgFormat(format);
}

export function combinedCounts(
  cards: Array<{ id: number; qty: number }>,
): Record<number, number> {
  const need: Record<number, number> = {};
  for (const card of cards) {
    need[card.id] = (need[card.id] || 0) + Number(card.qty || 0);
  }
  return need;
}

export function legalityIssues(
  cards: Array<{ id: number; qty: number; name?: string; namePt?: string; banTcg?: string | null }>,
): LegalityIssue[] {
  const byId = new Map<number, { name: string; namePt: string; banTcg: string | null }>();
  for (const card of cards) {
    byId.set(card.id, {
      name: card.name || String(card.id),
      namePt: card.namePt || card.name || String(card.id),
      banTcg: card.banTcg ?? null,
    });
  }

  const issues: LegalityIssue[] = [];
  for (const [rawId, qty] of Object.entries(combinedCounts(cards))) {
    const id = Number(rawId);
    const meta = byId.get(id);
    const banTcg = meta?.banTcg ?? null;
    const max = maxCopies(banTcg);
    if (qty <= max) continue;
    const namePt = meta?.namePt || String(id);
    const reason =
      banTcg === "Forbidden"
        ? `${namePt} está Forbidden: 0 cópias no main+side+extra.`
        : banTcg === "Limited"
          ? `${namePt} está Limited: no máximo 1 no main+side+extra (lista usa ${qty}).`
          : banTcg === "Semi-Limited"
            ? `${namePt} está Semi-Limited: no máximo 2 no main+side+extra (lista usa ${qty}).`
            : `${namePt}: no máximo 3 cópias (lista usa ${qty}).`;
    issues.push({
      id,
      name: meta?.name || String(id),
      namePt,
      qty,
      max,
      banTcg,
      reason,
    });
  }
  return issues;
}

export function isLegal(
  cards: Array<{ id: number; qty: number; name?: string; namePt?: string; banTcg?: string | null }>,
): boolean {
  return legalityIssues(cards).length === 0;
}
