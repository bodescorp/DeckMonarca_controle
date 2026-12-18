type RankCard = { name: string; qty: number };

export type RankedList = {
  id: string;
  rank: number;
  score: number;
  motorScore: number;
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

/**
 * Score vs TCG Advanced atual (F/L 19/10/2026): campo dominado por Extra
 * (Angelechy, Elfnote/Ars Magna, Toon). Domain corta Extra; handtrap e
 * quebra de board decidem o Swiss. Não usa overlap de listas Monarca.
 */
function metaScore(main: RankCard[]) {
  const lock =
    Math.min(3, qty(main, "Domain of the True Monarchs")) * 5 +
    qty(main, "Majesty's Fiend") * 4 +
    Math.min(2, qty(main, "Vanity's Fiend")) * 4 +
    qty(main, "The Monarchs Erupt") * 3 +
    Math.min(2, qty(main, "Escalation of the Monarchs")) * 3 +
    qty(main, "March of the Monarchs");

  const interact =
    Math.min(3, qty(main, "Ash Blossom & Joyous Spring")) * 5 +
    Math.min(1, qty(main, "Droll & Lock Bird")) * 5 +
    Math.min(3, qty(main, "Infinite Impermanence")) * 4 +
    Math.min(3, qty(main, "Effect Veiler")) * 3;

  const breakers =
    Math.min(3, qty(main, 'Spell Card "Soul Exchange"')) * 3 +
    Math.min(3, qty(main, "The Monarchs Stormforth")) * 2 +
    Math.min(2, qty(main, "Forbidden Droplet")) * 3 +
    qty(main, "Dark Ruler No More") * 3 +
    Math.min(3, qty(main, "Evenly Matched")) * 5 +
    Math.min(3, qty(main, "The Winged Dragon of Ra - Sphere Mode")) * 5 +
    Math.min(3, qty(main, "Mulcharmy Fuwalos")) * 5 +
    Math.min(3, qty(main, "Nibiru, the Primal Being")) * 5 +
    Math.min(2, qty(main, "Cosmic Cyclone")) * 2 +
    Math.min(2, qty(main, "Mystical Space Typhoon"));

  const extraHate = Math.min(2, qty(main, "Zaborg the Mega Monarch")) * 2;

  const engine = Math.min(
    12,
    Math.min(3, qty(main, "Demiurge Ema")) * 2 +
      Math.min(3, qty(main, "Tessera the Primal Squire")) +
      Math.min(3, qty(main, "Pantheism of the Monarchs")) +
      Math.min(3, qty(main, "Tenacity of the Monarchs")),
  );

  return {
    score: lock + interact + breakers + extraHate + engine,
    lock,
    interact,
    breakers,
    extraHate,
  };
}

function whyMeta(parts: ReturnType<typeof metaScore>, motor: ReturnType<typeof engineScore>) {
  const bits: string[] = [];
  if (parts.interact >= 20) bits.push("handtraps para o Swiss contra Extra");
  else if (parts.interact >= 10) bits.push("interação parcial no Game 1");
  else bits.push("pouca interação no Game 1");
  if (parts.lock >= 24) bits.push("fecho Domain forte");
  else if (parts.lock >= 16) bits.push("Domain no main");
  if (parts.breakers >= 20) bits.push("quebra de board para Ir 2º");
  else if (parts.breakers >= 10) bits.push("alguma pressão Ir 2º");
  if (parts.extraHate >= 4) bits.push("Zaborg contra Extra no campo");
  if (motor.score >= 85 && parts.interact < 10) bits.push("motor alto, fraco no meta atual");
  return bits.join(". ") + ".";
}

export function rankLists(
  versions: Array<{ id: string; title: string; legal: boolean; main: RankCard[] }>,
): RankedList[] {
  return versions
    .map((version) => {
      const motor = engineScore(version.main);
      const meta = metaScore(version.main);
      return {
        id: version.id,
        title: version.title,
        legal: version.legal,
        score: version.legal ? meta.score : -1,
        motorScore: version.legal ? motor.score : -1,
        why: version.legal ? whyMeta(meta, motor) : "Lista ilegal na banlist atual.",
      };
    })
    .sort((a, b) => b.score - a.score || b.motorScore - a.motorScore || a.title.localeCompare(b.title, "pt-BR"))
    .map((item, index) => ({
      id: item.id,
      rank: index + 1,
      score: item.score,
      motorScore: item.motorScore,
      why: item.why,
    }));
}

export function bestPlayableId(
  versions: Array<{ id: string; playable: boolean }>,
  ranked: RankedList[],
) {
  return ranked.find((item) => versions.find((version) => version.id === item.id)?.playable)?.id || ranked[0]?.id || "";
}
