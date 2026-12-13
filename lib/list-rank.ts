type RankCard = { name: string; qty: number };

export type RankedList = {
  id: string;
  rank: number;
  score: number;
  why: string;
};

const OPPONENT_CARDS = new Set([
  "Ash Blossom & Joyous Spring",
  "Droll & Lock Bird",
  "Effect Veiler",
  "Infinite Impermanence",
  "Forbidden Droplet",
  "Dark Ruler No More",
  "Cosmic Cyclone",
  'Spell Card "Soul Exchange"',
  "The Monarchs Stormforth",
  "Mulcharmy Fuwalos",
  "The Winged Dragon of Ra - Sphere Mode",
  "Evenly Matched",
  "Nibiru, the Primal Being",
  "Zaborg the Mega Monarch",
  "Caius the Shadow Monarch",
  "Kuraz the Light Monarch",
]);

function qty(cards: RankCard[], name: string) {
  return cards.reduce((total, card) => total + (card.name === name ? Number(card.qty || 0) : 0), 0);
}

function engineScore(main: RankCard[]) {
  const starters =
    Math.min(3, qty(main, "Demiurge Ema")) * 4 +
    Math.min(3, qty(main, "Tessera the Primal Squire")) * 3 +
    Math.min(3, qty(main, "Edea the Heavenly Squire")) * 3 +
    Math.min(2, qty(main, "Eidos the Underworld Squire")) * 2;
  const search =
    (Math.min(3, qty(main, "Pantheism of the Monarchs")) +
      Math.min(3, qty(main, "Tenacity of the Monarchs")) +
      Math.min(3, qty(main, "The Monarchs Revolt"))) *
    2;
  const extra =
    (qty(main, "Reinforcement of the Army") +
      qty(main, "One for One") +
      qty(main, "Foolish Burial") +
      Math.min(2, qty(main, "Return of the Monarchs"))) *
    3;
  const plan = Math.min(2, qty(main, "The Monarchs Masterplan")) * 2;
  const tribute =
    Math.min(2, qty(main, "Erebus the Underworld Monarch")) * 2 +
    Math.min(3, qty(main, "Ehther the Heavenly Monarch")) * 2 +
    Math.min(3, qty(main, "Eidos the Underworld Monarch")) * 2;
  const lock =
    Math.min(3, qty(main, "Domain of the True Monarchs")) * 3 +
    qty(main, "Majesty's Fiend") * 3 +
    Math.min(2, qty(main, "Vanity's Fiend")) * 2 +
    qty(main, "The Monarchs Erupt") * 2 +
    Math.min(2, qty(main, "Escalation of the Monarchs")) * 2 +
    qty(main, "March of the Monarchs");
  const follow =
    qty(main, "The Prime Monarch") +
    qty(main, "Seleglare the Luminous Lunar Dragon") * 2 +
    qty(main, "Monarchic Perfection");
  const opponentSlots = main.reduce(
    (total, card) => total + (OPPONENT_CARDS.has(card.name) ? Number(card.qty || 0) : 0),
    0,
  );
  return {
    score: starters + search + extra + plan + tribute + lock + follow - opponentSlots,
    extra,
    lock,
    starters,
    opponentSlots,
  };
}

function whyOf(parts: ReturnType<typeof engineScore>) {
  const bits: string[] = [];
  if (parts.extra >= 9) bits.push("motor com Reforço, Um por Um, Enterro ou Retorno");
  if (parts.lock >= 20) bits.push("fecho de Domain e tributo no turno seguinte");
  if (parts.starters >= 30) bits.push("mais peças para começar o tributo");
  if (parts.opponentSlots <= 2) bits.push("main quase só com o próprio combo");
  else bits.push(`${parts.opponentSlots} cartas do main dependem do oponente`);
  return bits.join(". ") + ".";
}

export function rankLists(
  versions: Array<{ id: string; title: string; legal: boolean; main: RankCard[] }>,
): RankedList[] {
  return versions
    .map((version) => {
      const parts = engineScore(version.main);
      return {
        id: version.id,
        title: version.title,
        legal: version.legal,
        score: version.legal ? parts.score : -1,
        why: version.legal ? whyOf(parts) : "Lista ilegal na banlist atual.",
      };
    })
    .sort((a, b) => b.score - a.score || a.title.localeCompare(b.title, "pt-BR"))
    .map((item, index) => ({
      id: item.id,
      rank: index + 1,
      score: item.score,
      why: item.why,
    }));
}

export function bestPlayableId(
  versions: Array<{ id: string; playable: boolean }>,
  ranked: RankedList[],
) {
  return ranked.find((item) => versions.find((version) => version.id === item.id)?.playable)?.id || ranked[0]?.id || "";
}
