export function foldText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function cardSearchScore(query: string, names: Array<string | null | undefined>): number {
  const foldedQuery = foldText(query);
  if (!foldedQuery) return 1;

  const queryTokens = foldedQuery.split(" ").filter(Boolean);
  let best = 0;

  for (const name of names) {
    if (!name) continue;
    const folded = foldText(name);
    if (!folded) continue;
    if (folded === foldedQuery) {
      best = Math.max(best, 100);
      continue;
    }
    if (folded.startsWith(foldedQuery)) {
      best = Math.max(best, 85);
    }
    const nameTokens = folded.split(" ").filter(Boolean);
    const tokenHit = queryTokens.every((token) =>
      nameTokens.some((part) => part === token || part.startsWith(token)),
    );
    if (tokenHit) {
      best = Math.max(best, 70);
    } else if (foldedQuery.length >= 4 && folded.includes(foldedQuery)) {
      best = Math.max(best, 40);
    }
  }

  return best;
}

export function cardKind(type?: string | null): "monster" | "spell" | "trap" | "other" {
  const value = (type || "").toLowerCase();
  if (value.includes("monster")) return "monster";
  if (value.includes("spell")) return "spell";
  if (value.includes("trap")) return "trap";
  return "other";
}
