"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { banLabel, legalityIssues, maxCopies } from "@/lib/banlist";
import { cardKind, cardSearchScore } from "@/lib/card-search";
import type { GuideCard } from "@/lib/guide";
import { bestPlayableId, rankLists, type RankedList } from "@/lib/list-rank";
import type { CarryPool, CarryPoolCard } from "@/lib/carry-pool";
import type { BuyPlan, BuyRow, MetaView, PlayableVersion, WorkbenchPayload } from "@/lib/workbench";

type Panel =
  | "listas"
  | "principais"
  | "futuro"
  | "personalizada"
  | "colecao"
  | "compras"
  | "meta"
  | "estudo"
  | "assistente";
type PlanId = "g1" | "first" | "second";
type CarryFilter = "all" | "core" | "flex" | "short";

const PANELS: Array<{ id: Panel; label: string }> = [
  { id: "listas", label: "Listas" },
  { id: "principais", label: "Cartas principais" },
  { id: "futuro", label: "Futuro" },
  { id: "personalizada", label: "Personalizada" },
  { id: "colecao", label: "Coleção" },
  { id: "compras", label: "Compras" },
  { id: "meta", label: "Campeonato" },
  { id: "estudo", label: "Estudo" },
  { id: "assistente", label: "Assistente" },
];

function isListPanel(panel: Panel) {
  return panel === "listas" || panel === "futuro" || panel === "personalizada";
}

function isExtraCard(type?: string) {
  return /fusion|synchro|xyz|link|extra/i.test(type || "");
}

const BUY_LANES: Array<{ id: keyof Pick<BuyPlan, "alvo" | "orfas" | "opcional" | "sair">; title: string; hint: string }> = [
  {
    id: "alvo",
    title: "Pacote Swiss",
    hint: "Ordem global: Fuwalos → Nibiru → Sphere → Evenly. Destrava as listas de Futuro.",
  },
  {
    id: "opcional",
    title: "Opcional",
    hint: "Depois do pacote: Ghost Ogre, Solemn, Lightning Storm, Purulia, Terraforming, Golpe, Astrazma.",
  },
  {
    id: "orfas",
    title: "Órfãs / offmeta",
    hint: "Só para Ema Órfãs / motor clássico: Retorno×1, Thestalos×1, Mobius Mega×1. Não é Swiss.",
  },
  {
    id: "sair",
    title: "Sem Domain",
    hint: "Ordem: Photon → Thrust → mill Zaborg (Garura/N'tss/…) → Links → Goddess/Prosperity. Só se abandonar Domain Extra 0.",
  },
];

function panelFromUrl(): Panel {
  const raw = new URL(window.location.href).searchParams.get("aba");
  if (raw === "mesa") return "listas";
  return PANELS.some((item) => item.id === raw) ? (raw as Panel) : "listas";
}

function listFromUrl(ids: string[]) {
  const raw = new URL(window.location.href).searchParams.get("lista");
  return raw && ids.includes(raw) ? raw : "";
}

type ModalCard = GuideCard & { have?: number; used?: number };

function sumQty(cards: Array<{ qty?: number }>) {
  return cards.reduce((total, card) => total + Number(card.qty || 0), 0);
}

function listStatus(version: PlayableVersion, ranked?: RankedList) {
  const place = ranked ? `#${ranked.rank} · meta ${ranked.score} · motor ${ranked.motorScore}` : "";
  if (!version.legal) return place ? `${place} · ilegal` : "ilegal na banlist";
  if (!version.playable) return place ? `${place} · faltam ${version.missingCopies}` : `faltam ${version.missingCopies}`;
  return place ? `${place} · completa` : "completa";
}

function rankLine(version: PlayableVersion, ranked: RankedList) {
  const scores = `meta ${ranked.score} · motor ${ranked.motorScore}`;
  if (!version.legal) return `${scores} · ilegal`;
  if (!version.playable) return `${scores} · faltam ${version.missingCopies}`;
  return `${scores} · completa`;
}

function planMap(list?: Array<{ name: string; qty: number }>) {
  const map: Record<string, number> = {};
  for (const item of list || []) map[item.name] = Number(item.qty);
  return map;
}

export function MonarcaApp({
  data,
  initialAba,
  initialLista = "",
}: {
  data: WorkbenchPayload;
  initialAba: Panel;
  initialLista?: string;
}) {
  const [workbench, setWorkbench] = useState<WorkbenchPayload>(data);
  const initialRank = rankLists(workbench.versions);
  const recommendedPlayable = workbench.versions.find(
    (version) => version.id === workbench.recommended && version.playable,
  );
  const initialId =
    recommendedPlayable?.id ||
    bestPlayableId(workbench.versions, initialRank) ||
    workbench.versions[0]?.id;
  const customSource = workbench.customLists || [];
  const openedVersion =
    workbench.versions.find((version) => version.id === initialLista) ||
    customSource.find((version) => version.id === initialLista);
  const openedId = openedVersion?.id || "";
  const openedCustom = customSource.some((version) => version.id === openedId);
  const startPanel = openedCustom
    ? "personalizada"
    : openedId && isListPanel(initialAba) && !openedVersion?.playable
      ? "futuro"
      : initialAba;
  const initial =
    [...workbench.versions, ...customSource].find((version) => version.id === (openedId || initialId)) ||
    workbench.versions[0];
  const [panel, setPanel] = useState<Panel>(startPanel);
  const [desktopNav, setDesktopNav] = useState(true);
  const [mobileNav, setMobileNav] = useState(false);
  const [versionId, setVersionId] = useState(initial.id);
  const [openListId, setOpenListId] = useState(isListPanel(startPanel) ? openedId : "");
  const [activePlan, setActivePlan] = useState<PlanId>("g1");
  const [modal, setModal] = useState<{ card: ModalCard; extra: string } | null>(null);
  const [inventory, setInventory] = useState(workbench.inventory);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [searchDone, setSearchDone] = useState(false);
  const [hits, setHits] = useState<
    Array<{
      id: number;
      name: string;
      namePt: string;
      imagePath?: string;
      image?: string;
      banTcg?: string | null;
      have?: number;
    }>
  >([]);
  const [meta, setMeta] = useState(workbench.meta);
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiKind, setAiKind] = useState("estrategia");
  const [aiAnswer, setAiAnswer] = useState("");
  const [docSlug, setDocSlug] = useState("contexto");
  const [docText, setDocText] = useState("");
  const headerRef = useRef<HTMLElement>(null);

  const current =
    [...workbench.versions, ...(workbench.customLists || [])].find((version) => version.id === versionId) || initial;
  const currentSet = activePlan === "first" ? current.sets.first : activePlan === "second" ? current.sets.second : null;
  const ownedById = useMemo(() => {
    const map: Record<number, number> = {};
    for (const card of inventory) map[card.id] = card.have;
    return map;
  }, [inventory]);

  useEffect(() => {
    document.body.dataset.panel = openListId ? "deck" : panel;
  }, [panel, openListId]);

  useEffect(() => {
    if (startPanel === initialAba) return;
    const url = new URL(window.location.href);
    url.searchParams.set("aba", startPanel);
    if (openedId) url.searchParams.set("lista", openedId);
    window.history.replaceState({ aba: startPanel, lista: openedId }, "", url);
  }, [initialAba, openedId, startPanel]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setModal(null);
        setMobileNav(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 900px)");
    const sync = () => setNarrow(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    document.body.classList.toggle("nav-lock", mobileNav);
    return () => document.body.classList.remove("nav-lock");
  }, [mobileNav]);

  useEffect(() => {
    if (panel !== "estudo" || docText) return;
    void loadDoc("contexto");
  }, [panel, docText]);

  useEffect(() => {
    const onPop = () => {
      const nextPanel = panelFromUrl();
      setPanel(nextPanel);
      const customIds = (workbench.customLists || []).map((version) => version.id);
      const ids = [...workbench.versions.map((version) => version.id), ...customIds];
      const lista = isListPanel(nextPanel) ? listFromUrl(ids) : "";
      const opened = workbench.versions.find((version) => version.id === lista);
      const custom = customIds.includes(lista);
      setPanel(custom ? "personalizada" : opened && !opened.playable ? "futuro" : nextPanel);
      setOpenListId(lista);
      if (lista) {
        setVersionId(lista);
        setActivePlan("g1");
      }
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [workbench.versions, workbench.customLists]);

  const needByName = useMemo(() => {
    const need: Record<string, number> = {};
    for (const card of [...current.main, ...current.side]) {
      need[card.name] = (need[card.name] || 0) + Number(card.qty);
    }
    return need;
  }, [current]);

  function writeUrl(next: Panel, lista = "") {
    const url = new URL(window.location.href);
    url.searchParams.set("aba", next);
    if (lista) url.searchParams.set("lista", lista);
    else url.searchParams.delete("lista");
    window.history.pushState({ aba: next, lista }, "", url);
  }

  function go(next: Panel) {
    setMobileNav(false);
    if (isListPanel(next)) {
      if (panel === next && !openListId) return;
      setPanel(next);
      setOpenListId("");
      writeUrl(next);
      return;
    }
    if (next === panel) return;
    setPanel(next);
    setOpenListId("");
    writeUrl(next);
  }

  function openDeck(id: string, customLists = workbench.customLists) {
    const custom = (customLists || []).some((item) => item.id === id);
    const version = liveVersions.find((item) => item.id === id);
    const nextPanel: Panel = custom ? "personalizada" : version && !version.playable ? "futuro" : "listas";
    setPanel(nextPanel);
    setVersionId(id);
    setActivePlan("g1");
    setOpenListId(id);
    writeUrl(nextPanel, id);
  }

  function backToLists() {
    const indexPanel: Panel = panel === "futuro" || panel === "personalizada" ? panel : "listas";
    if (window.history.state?.lista) {
      window.history.back();
      return;
    }
    setOpenListId("");
    setPanel(indexPanel);
    const url = new URL(window.location.href);
    url.searchParams.set("aba", indexPanel);
    url.searchParams.delete("lista");
    window.history.replaceState({ aba: indexPanel, lista: "" }, "", url);
  }

  function toggleNav() {
    if (window.matchMedia("(max-width: 900px)").matches) setMobileNav((open) => !open);
    else setDesktopNav((open) => !open);
  }

  function openCard(card: ModalCard, extra = "") {
    setModal({ card, extra });
  }

  function openDeckCard(card: GuideCard, section: "main" | "side") {
    const have = ownedById[card.id] || 0;
    const outQty = currentSet && planMap(currentSet.out)[card.name];
    const inQty = currentSet && planMap(currentSet.inn)[card.name];
    let extra = `\n\nNa coleção: ${have}×.`;
    if (have < card.qty) extra += ` Faltam ${card.qty - have}× para esta lista.`;
    if (section === "main" && outQty) extra += `\nNeste plano: sai ${outQty}×.`;
    if (section === "side" && inQty) extra += `\nNeste plano: entra ${inQty}×.`;
    openCard(card, extra);
  }

  async function refreshWorkbench() {
    const response = await fetch("/api/workbench", { cache: "no-store" });
    if (!response.ok) {
      setNotice("Coleção salva, mas a tela não atualizou. Recarregue.");
      return;
    }
    const next = (await response.json()) as WorkbenchPayload;
    setWorkbench(next);
    setInventory(next.inventory);
    setMeta(next.meta);
  }

  function requireOnline(action: string) {
    if (navigator.onLine) return true;
    setNotice(`Sem rede. ${action} só funciona online.`);
    return false;
  }

  async function setQty(cardId: number, qty: number) {
    if (!requireOnline("Alterar a coleção")) return;
    setBusy(`qty-${cardId}`);
    const response = await fetch("/api/inventory", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cardId, qty }),
    });
    if (!response.ok) {
      setBusy(null);
      setNotice("Não consegui atualizar a coleção.");
      return;
    }
    await refreshWorkbench();
    setBusy(null);
    setNotice("Coleção atualizada.");
  }

  async function addCard(cardId: number) {
    if (!requireOnline("Alterar a coleção")) return;
    setBusy(`add-${cardId}`);
    const response = await fetch("/api/inventory", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cardId, qty: 1 }),
    });
    if (!response.ok) {
      setBusy(null);
      setNotice("Não consegui adicionar a carta.");
      return;
    }
    await refreshWorkbench();
    setBusy(null);
    setNotice("Carta adicionada à coleção.");
  }

  async function createCustom(title: string, baseId: string) {
    if (!requireOnline("Criar a lista personalizada")) return;
    setBusy("custom");
    const response = await fetch("/api/custom", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, baseId }),
    });
    const payload = (await response.json()) as { error?: string; id?: string; data?: WorkbenchPayload };
    setBusy(null);
    if (!response.ok || !payload.id || !payload.data) {
      setNotice(payload.error || "Não consegui criar a lista.");
      return;
    }
    setWorkbench(payload.data);
    setInventory(payload.data.inventory);
    setMeta(payload.data.meta);
    openDeck(payload.id, payload.data.customLists);
    setNotice("Lista personalizada criada.");
  }

  async function saveCustom(list: PlayableVersion) {
    if (!requireOnline("Salvar a lista personalizada")) return;
    if (busy === "custom") return;
    setBusy("custom");
    const response = await fetch("/api/custom", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: list.id,
        title: list.title,
        main: list.main.map((card) => ({ id: card.id, qty: card.qty })),
        side: list.side.map((card) => ({ id: card.id, qty: card.qty })),
      }),
    });
    const payload = (await response.json()) as { error?: string; data?: WorkbenchPayload };
    setBusy(null);
    if (!response.ok || !payload.data) {
      setNotice(payload.error || "Não consegui salvar a lista.");
      return;
    }
    setWorkbench(payload.data);
    setInventory(payload.data.inventory);
    setMeta(payload.data.meta);
  }

  async function removeCustom(id: string) {
    if (!requireOnline("Apagar a lista personalizada")) return;
    if (!window.confirm("Apagar esta lista personalizada?")) return;
    setBusy("custom");
    const response = await fetch(`/api/custom?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    const payload = (await response.json()) as { error?: string; data?: WorkbenchPayload };
    setBusy(null);
    if (!response.ok || !payload.data) {
      setNotice(payload.error || "Não consegui apagar a lista.");
      return;
    }
    setWorkbench(payload.data);
    setInventory(payload.data.inventory);
    setMeta(payload.data.meta);
    setOpenListId("");
    setPanel("personalizada");
    const url = new URL(window.location.href);
    url.searchParams.set("aba", "personalizada");
    url.searchParams.delete("lista");
    window.history.replaceState({ aba: "personalizada", lista: "" }, "", url);
    setNotice("Lista personalizada apagada.");
  }

  function copiesIn(list: PlayableVersion, cardId: number) {
    return [...list.main, ...list.side].reduce((total, card) => total + (card.id === cardId ? card.qty : 0), 0);
  }

  async function changeCustomQty(section: "main" | "side", cardId: number, qty: number) {
    const list = liveCustom.find((item) => item.id === currentLive.id);
    if (!list) return;
    const nextQty = Math.max(0, qty);
    const card = list[section].find((item) => item.id === cardId);
    if (!card) return;
    const without = copiesIn(list, cardId) - card.qty;
    if (without + nextQty > maxCopies(card.banTcg)) {
      setNotice(`${card.namePt} passa do limite da F/L.`);
      return;
    }
    const nextSection = list[section]
      .map((item) => (item.id === cardId ? { ...item, qty: nextQty } : item))
      .filter((item) => item.qty > 0);
    await saveCustom({ ...list, [section]: nextSection });
  }

  async function addCustomCard(
    section: "main" | "side",
    card: { id: number; name: string; namePt: string; imagePath?: string; image?: string; banTcg?: string | null; type?: string },
  ) {
    const list = liveCustom.find((item) => item.id === currentLive.id);
    if (!list) return;
    if (isExtraCard(card.type)) {
      setNotice(`${card.namePt} é Extra Deck. Domain exige Extra vazio.`);
      return;
    }
    if (copiesIn(list, card.id) + 1 > maxCopies(card.banTcg)) {
      setNotice(`${card.namePt} passa do limite da F/L.`);
      return;
    }
    const existing = list[section].find((item) => item.id === card.id);
    const nextSection = existing
      ? list[section].map((item) => (item.id === card.id ? { ...item, qty: item.qty + 1 } : item))
      : [
          ...list[section],
          {
            id: card.id,
            qty: 1,
            name: card.name,
            namePt: card.namePt,
            image: card.imagePath || card.image || `/cards/${card.id}.jpg`,
            desc: "",
            type: card.type || "",
            banTcg: card.banTcg ?? null,
          },
        ];
    await saveCustom({ ...list, [section]: nextSection });
  }

  async function searchCards() {
    if (!query.trim()) return;
    setBusy("search");
    try {
      const response = await fetch(`/api/cards?q=${encodeURIComponent(query.trim())}`);
      const payload = (await response.json()) as { data?: typeof hits; error?: string };
      if (!response.ok) {
        setHits([]);
        setSearchDone(true);
        setNotice(payload.error || "Não consegui buscar a carta.");
        return;
      }
      setHits(payload.data || []);
      setSearchDone(true);
    } catch {
      setHits([]);
      setSearchDone(true);
      setNotice("Busca indisponível agora. O filtro da coleção continua funcionando.");
    } finally {
      setBusy(null);
    }
  }

  async function refreshMeta() {
    if (!requireOnline("Atualizar campeonatos")) return;
    setBusy("meta");
    const response = await fetch("/api/meta/sync", { method: "POST" });
    const payload = (await response.json()) as { error?: string; decks?: number };
    setBusy(null);
    if (!response.ok) {
      setNotice(payload.error || "A busca de campeonato falhou.");
      return;
    }
    await refreshWorkbench();
    setNotice(`Meta atualizada: ${payload.decks ?? 0} listas.`);
  }

  async function loadDoc(slug: string) {
    setBusy(`doc-${slug}`);
    try {
      const response = await fetch(`/api/docs/${slug}`, { cache: "no-store" });
      const text = await response.text();
      if (!response.ok) {
        setNotice("Não consegui abrir o documento.");
        return;
      }
      setDocSlug(slug);
      setDocText(text);
    } catch {
      setNotice("Sem rede e este documento ainda não foi salvo neste aparelho.");
    } finally {
      setBusy(null);
    }
  }

  async function askAi() {
    if (!requireOnline("Consultar a IA")) return;
    setBusy("ai");
    const response = await fetch("/api/ai", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt: aiPrompt, kind: aiKind }),
    });
    const payload = (await response.json()) as { answer?: string; error?: string };
    setBusy(null);
    setAiAnswer(payload.answer || payload.error || "Sem resposta.");
  }

  const enrichLive = (version: PlayableVersion): PlayableVersion => {
    const cards = [...version.main, ...version.side, ...version.extra];
    const need: Record<number, number> = {};
    for (const card of cards) {
      need[card.id] = (need[card.id] || 0) + Number(card.qty);
    }
    let missingCopies = 0;
    const missing: PlayableVersion["missing"] = [];
    for (const [rawId, qty] of Object.entries(need)) {
      const id = Number(rawId);
      const have = ownedById[id] || 0;
      if (have < qty) {
        missingCopies += qty - have;
        const source = cards.find((card) => card.id === id);
        missing.push({
          id,
          namePt: source?.namePt || String(id),
          need: qty - have,
          have,
        });
      }
    }
    const issues = legalityIssues(cards);
    const legal = issues.length === 0;
    return { ...version, legal, issues, playable: missingCopies === 0 && legal, missingCopies, missing };
  };
  const liveVersions = workbench.versions.map(enrichLive);
  const liveCustom = (workbench.customLists || []).map(enrichLive);
  const currentLive: PlayableVersion =
    [...liveVersions, ...liveCustom].find((version) => version.id === current.id) || liveVersions[0] || current;
  const strategyLists = liveVersions.filter((version) => version.playable);
  const futureLists = liveVersions.filter((version) => !version.playable);
  const rankedLists = rankLists(strategyLists);
  const rankedFuture = rankLists(futureLists);
  const rankedCustom = rankLists(liveCustom);

  const ownedCopies = inventory.reduce((total, card) => total + card.have, 0);
  const panelMeta = PANELS.find((item) => item.id === panel) || PANELS[0];
  const [narrow, setNarrow] = useState(false);
  const navExpanded = narrow ? mobileNav : desktopNav;

  useEffect(() => {
    const header = headerRef.current;
    if (!header) return;
    const sync = () => {
      document.documentElement.style.setProperty(
        "--stage-top-h",
        `${Math.ceil(header.getBoundingClientRect().bottom)}px`,
      );
    };
    sync();
    const observer = new ResizeObserver(sync);
    observer.observe(header);
    window.addEventListener("resize", sync);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", sync);
    };
  }, [panel, notice, narrow, mobileNav]);

  return (
    <>
      <a className="skip" href="#conteudo">
        Ir para o conteúdo
      </a>
      <div className={`app-shell ${desktopNav ? "nav-desktop" : "nav-desktop-closed"} ${mobileNav ? "nav-mobile" : ""}`}>
        <aside
          className="side-nav"
          id="menu-lateral"
          aria-label="Menu principal"
          aria-hidden={narrow && !mobileNav}
        >
          <div className="side-brand">
            <p className="brand">
              MONARCA
              <small>Domain Extra 0</small>
            </p>
          </div>
          <nav className="side-links" aria-label="Seções">
            {PANELS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`side-link ${panel === item.id ? "active" : ""}`}
                aria-current={panel === item.id ? "page" : undefined}
                onClick={() => go(item.id)}
              >
                <span>{item.label}</span>
                {item.id === "futuro" && workbench.buyPlan.alvoCopies ? (
                  <small>Faltam {workbench.buyPlan.alvoCopies}</small>
                ) : null}
              </button>
            ))}
          </nav>
          <p className="side-foot">
            {ownedCopies} cópias · {liveVersions.filter((version) => version.playable).length} listas completas
          </p>
        </aside>
        <button
          type="button"
          className="nav-scrim"
          aria-label="Fechar menu"
          tabIndex={mobileNav ? 0 : -1}
          onClick={() => setMobileNav(false)}
        />
        <div className="stage">
          <header className="stage-top" ref={headerRef}>
            <button
              type="button"
              className="menu-btn"
              aria-controls="menu-lateral"
              aria-expanded={navExpanded}
              aria-label={navExpanded ? "Fechar menu" : "Abrir menu"}
              onClick={toggleNav}
            >
              <span />
              <span />
              <span />
            </button>
            <h1 className="stage-title">{panelMeta.label}</h1>
          </header>

          {notice ? (
            <p className="notice" aria-live="polite">
              {notice}
            </p>
          ) : null}

          <main id="conteudo">
          {panel === "listas" ? (
            <ListsPanel
              data={{ ...workbench, versions: strategyLists }}
              current={currentLive}
              ranked={rankedLists}
              shop={workbench.buyPlan}
              meta={meta}
              activePlan={activePlan}
              currentSet={currentSet}
              ownedById={ownedById}
              view={openListId ? "deck" : "index"}
              hint="Listas: Síntese (Swiss), Gemini, Zaborg HT, Lock, Break, Órfãs (offmeta). Meta Local está na Personalizada."
              backLabel="Voltar para a lista"
              onVersion={openDeck}
              onBack={backToLists}
              onPlan={setActivePlan}
              onOpen={openDeckCard}
              onGo={go}
            />
          ) : null}

          {panel === "personalizada" ? (
            <>
              {!openListId ? (
                <CustomCreate
                  bases={liveVersions}
                  busy={busy === "custom"}
                  onCreate={(title, baseId) => void createCustom(title, baseId)}
                />
              ) : null}
              <ListsPanel
                data={{ ...workbench, versions: liveCustom }}
                current={currentLive}
                ranked={rankedCustom}
                shop={workbench.buyPlan}
                meta={meta}
                activePlan={activePlan}
                currentSet={currentSet}
                ownedById={ownedById}
                view={openListId ? "deck" : "index"}
                hint="Suas listas. Abra uma para editar main e side."
                backLabel="Voltar para a personalizada"
                editable={Boolean(openListId)}
                onVersion={openDeck}
                onBack={backToLists}
                onPlan={setActivePlan}
                onOpen={openDeckCard}
                onGo={go}
                onRename={(title) => void saveCustom({ ...currentLive, title })}
                onDelete={() => void removeCustom(currentLive.id)}
                onQty={(section, cardId, qty) => void changeCustomQty(section, cardId, qty)}
                onAdd={(section, card) => void addCustomCard(section, card)}
              />
            </>
          ) : null}

          {panel === "futuro" ? (
            <ListsPanel
              data={{ ...workbench, versions: futureLists }}
              current={currentLive}
              ranked={rankedFuture}
              shop={workbench.buyPlan}
              meta={meta}
              activePlan={activePlan}
              currentSet={currentSet}
              ownedById={ownedById}
              view={openListId ? "deck" : "index"}
              hint="Futuro: Swiss, pacote, Ir 2º, Extra, Ir 1º, Ema Extra (sem Domain). Faltar carta não muda a nota."
              backLabel="Voltar para o futuro"
              onVersion={openDeck}
              onBack={backToLists}
              onPlan={setActivePlan}
              onOpen={openDeckCard}
              onGo={go}
            />
          ) : null}

          {panel === "principais" ? (
            <CarryPoolPanel pool={workbench.carryPool} onOpen={openCard} />
          ) : null}

          {panel === "colecao" ? (
            <CollectionPanel
              inventory={inventory}
              needByName={needByName}
              query={query}
              hits={hits}
              searchDone={searchDone}
              busy={busy}
              onQuery={(value) => {
                setQuery(value);
                setHits([]);
                setSearchDone(false);
              }}
              onSearch={() => void searchCards()}
              onAdd={(cardId) => void addCard(cardId)}
              onQty={(cardId, qty) => void setQty(cardId, qty)}
              onOpen={openCard}
            />
          ) : null}

          {panel === "compras" ? (
            <ShopPanel
              plan={workbench.buyPlan}
              onOpen={openCard}
              onBought={(cardId) => void addCard(cardId)}
            />
          ) : null}

          {panel === "meta" ? (
            <MetaPanel
              meta={meta}
              busy={busy}
              banlistDate={workbench.banlist.effective}
              onRefresh={() => void refreshMeta()}
              onOpen={openCard}
            />
          ) : null}

          {panel === "estudo" ? (
            <StudyPanel
              current={currentLive}
              combos={workbench.combos}
              docSlug={docSlug}
              docText={docText}
              busy={busy}
              onDoc={(slug) => void loadDoc(slug)}
              onOpen={openCard}
            />
          ) : null}

          {panel === "assistente" ? (
            <section>
              <div className="deck-head">
                <p>
                  {workbench.ai.configured
                    ? `Pronto para responder.`
                    : "A IA ainda não está configurada. O restante do sistema funciona sem ela."}
                </p>
              </div>
              <div className="ai-box">
                <label htmlFor="ai-kind">Tipo de pedido</label>
                <select id="ai-kind" value={aiKind} onChange={(event) => setAiKind(event.target.value)}>
                  <option value="estrategia">Estratégia</option>
                  <option value="combos">Combos</option>
                  <option value="compras">Compras</option>
                  <option value="sistema">Geral</option>
                </select>
                <label htmlFor="ai-prompt">Pergunta</label>
                <textarea
                  id="ai-prompt"
                  value={aiPrompt}
                  onChange={(event) => setAiPrompt(event.target.value)}
                  placeholder="Com o que eu tenho, qual lista jogo no sábado?"
                  rows={5}
                />
                <button type="button" className="pill" onClick={() => void askAi()} disabled={busy === "ai"}>
                  {busy === "ai" ? "Consultando…" : "Perguntar"}
                </button>
                {aiAnswer ? <pre className="ai-answer">{aiAnswer}</pre> : null}
              </div>
            </section>
          ) : null}
          </main>
        </div>
      </div>

      {modal ? (
        <div
          className="modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-title"
          onClick={(event) => {
            if (event.target === event.currentTarget) setModal(null);
          }}
        >
          <div className="modal-card">
            <img src={modal.card.image} alt="" width={150} height={219} />
            <div>
              <h3 id="modal-title">
                {modal.card.qty || modal.card.have || 1}× {modal.card.namePt}
              </h3>
              <p>{(modal.card.desc || modal.card.name) + modal.extra}</p>
              <button className="modal-close" type="button" onClick={() => setModal(null)}>
                Fechar
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

type CollectionFilter = "all" | "in-list" | "short" | "outside" | "restricted";
type CollectionSort = "name" | "copies-desc" | "copies-asc" | "use" | "restricted";

function banRank(banTcg?: string | null) {
  if (banTcg === "Forbidden") return 0;
  if (banTcg === "Limited") return 1;
  if (banTcg === "Semi-Limited") return 2;
  return 3;
}

function compareCollection(
  a: WorkbenchPayload["inventory"][number],
  b: WorkbenchPayload["inventory"][number],
  sort: CollectionSort,
  needByName: Record<string, number>,
) {
  if (sort === "copies-desc" && a.have !== b.have) return b.have - a.have;
  if (sort === "copies-asc" && a.have !== b.have) return a.have - b.have;
  if (sort === "use") {
    const use = (needByName[b.name] || 0) - (needByName[a.name] || 0);
    if (use) return use;
  }
  if (sort === "restricted") {
    const rank = banRank(a.banTcg) - banRank(b.banTcg);
    if (rank) return rank;
  }
  return a.namePt.localeCompare(b.namePt, "pt-BR");
}
type CollectionKind = "all" | "monster" | "spell" | "trap";

function CarryPoolPanel({
  pool,
  onOpen,
}: {
  pool: CarryPool;
  onOpen: (card: ModalCard, extra?: string) => void;
}) {
  const [filter, setFilter] = useState<CarryFilter>("all");
  const filters: Array<[CarryFilter, string]> = [
    ["all", "Todas"],
    ["core", "Núcleo"],
    ["flex", "Flex"],
    ["short", "Faltam"],
  ];
  const visible = pool.cards.filter((card) => {
    if (filter === "core") return card.inAll;
    if (filter === "flex") return !card.inAll;
    if (filter === "short") return card.short > 0;
    return true;
  });
  const copies = visible.reduce((total, card) => total + card.need, 0);

  return (
    <section>
      <p className="plan-hint">
        Leve {pool.copies} cópias ({pool.names} nomes) para montar qualquer das {pool.versionCount} listas meta
        owned: {pool.versionTitles.join(", ")}. É o case do campeonato — não uma lista registrada de 40/15.
        {pool.shortCopies ? ` Faltam ${pool.shortCopies} cópias na coleção.` : " Coleção cobre o pool."}
      </p>
      <div className="submenu-bar" role="tablist" aria-label="Filtro do pool">
        {filters.map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={filter === id}
            className={`pill ${filter === id ? "active" : ""}`}
            onClick={() => setFilter(id)}
          >
            {label}
            <small>
              {id === "all"
                ? pool.names
                : id === "core"
                  ? pool.cards.filter((card) => card.inAll).length
                  : id === "flex"
                    ? pool.cards.filter((card) => !card.inAll).length
                    : pool.cards.filter((card) => card.short > 0).length}
            </small>
          </button>
        ))}
      </div>
      <p className="plan-hint">
        Mostrando {visible.length} nomes · {copies} cópias
      </p>
      {visible.length ? (
        visible.map((card) => <CarryPoolRow key={card.id} card={card} onOpen={onOpen} />)
      ) : (
        <p className="empty-state">Nada neste filtro.</p>
      )}
    </section>
  );
}

function CarryPoolRow({
  card,
  onOpen,
}: {
  card: CarryPoolCard;
  onOpen: (card: ModalCard, extra?: string) => void;
}) {
  const tag = card.inAll ? "Núcleo" : "Flex";
  return (
    <article className="shop-item">
      <button
        type="button"
        className={`card ${card.short ? "short" : "owned"}`}
        onClick={() =>
          onOpen(
            {
              id: card.id,
              name: card.name,
              namePt: card.namePt,
              image: card.image,
              type: card.type,
              desc: "",
              qty: card.need,
              have: card.have,
            },
            `\n\nLevar ${card.need}× (${tag}). Você tem ${card.have}.${card.short ? ` Falta ${card.short}.` : ""} Versões: ${card.versions.join(", ")}.`,
          )
        }
      >
        <span className="qty">{card.need}</span>
        <img src={card.image} alt={card.namePt} loading="lazy" width={108} height={157} />
        <div className="card-name">{card.namePt}</div>
      </button>
      <div>
        <span className={`prio ${card.inAll ? "" : "p2"}`}>{tag}</span>
        <h3>{card.namePt}</h3>
        <p className="why">{card.versions.join(" · ")}</p>
        <p className="need">
          Levar {card.need}× · você tem {card.have}
          {card.coreQty > 0 ? ` · em todas: ${card.coreQty}×` : ""}
          {card.short ? ` · falta ${card.short}` : ""}
        </p>
      </div>
    </article>
  );
}

function CollectionPanel({
  inventory,
  needByName,
  query,
  hits,
  searchDone,
  busy,
  onQuery,
  onSearch,
  onAdd,
  onQty,
  onOpen,
}: {
  inventory: WorkbenchPayload["inventory"];
  needByName: Record<string, number>;
  query: string;
  hits: Array<{
    id: number;
    name: string;
    namePt: string;
    imagePath?: string;
    image?: string;
    banTcg?: string | null;
    have?: number;
  }>;
  searchDone: boolean;
  busy: string | null;
  onQuery: (value: string) => void;
  onSearch: () => void;
  onAdd: (cardId: number) => void;
  onQty: (cardId: number, qty: number) => void;
  onOpen: (card: ModalCard, extra?: string) => void;
}) {
  const [filter, setFilter] = useState<CollectionFilter>("all");
  const [kind, setKind] = useState<CollectionKind>("all");
  const [sort, setSort] = useState<CollectionSort>("name");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const filterLabel = (
    [
      ["all", "Todas"],
      ["in-list", "Nesta lista"],
      ["short", "Faltam"],
      ["outside", "Fora da lista"],
      ["restricted", "Restritas"],
    ] as Array<[CollectionFilter, string]>
  ).find(([id]) => id === filter)?.[1];
  const sortLabel = (
    [
      ["name", "Nome"],
      ["copies-desc", "Mais cópias"],
      ["copies-asc", "Menos cópias"],
      ["use", "Uso na lista"],
      ["restricted", "Restritas primeiro"],
    ] as Array<[CollectionSort, string]>
  ).find(([id]) => id === sort)?.[1];
  const kindLabel = (
    [
      ["all", "Qualquer tipo"],
      ["monster", "Monstro"],
      ["spell", "Magia"],
      ["trap", "Armadilha"],
    ] as Array<[CollectionKind, string]>
  ).find(([id]) => id === kind)?.[1];

  const visible = inventory
    .filter((card) => {
      const used = needByName[card.name] || 0;
      if (query.trim() && cardSearchScore(query, [card.name, card.namePt]) === 0) return false;
      if (kind !== "all" && cardKind(card.type) !== kind) return false;
      if (filter === "in-list") return used > 0;
      if (filter === "short") return used > card.have;
      if (filter === "outside") return used === 0;
      if (filter === "restricted") return Boolean(card.banTcg);
      return true;
    })
    .slice()
    .sort((a, b) => {
      if (query.trim()) {
        const score = cardSearchScore(query, [b.name, b.namePt]) - cardSearchScore(query, [a.name, a.namePt]);
        if (score) return score;
      }
      return compareCollection(a, b, sort, needByName);
    });

  const copies = visible.reduce((total, card) => total + card.have, 0);

  return (
    <section>
      <form
        className="search-row"
        onSubmit={(event) => {
          event.preventDefault();
          onSearch();
        }}
      >
        <label htmlFor="busca-carta">Buscar carta</label>
        <div className="search-controls">
          <input
            id="busca-carta"
            name="q"
            value={query}
            onChange={(event) => onQuery(event.target.value)}
            placeholder="Droll, passaro, Ema, Evenly…"
            autoComplete="off"
          />
          <button type="submit" className="pill" disabled={busy === "search" || !query.trim()}>
            {busy === "search" ? "Buscando…" : "Buscar no catálogo"}
          </button>
        </div>
      </form>
      <button
        type="button"
        className="submenu-toggle"
        aria-expanded={filtersOpen}
        onClick={() => setFiltersOpen((open) => !open)}
      >
        Filtros
        <small>
          {filterLabel} · {sortLabel} · {kindLabel}
        </small>
      </button>
      {filtersOpen ? (
        <div className="submenu-panel">
          <p className="toolbar-label">Mostrar</p>
          <div className="filter-row" role="group" aria-label="Filtros da coleção">
            {(
              [
                ["all", "Todas"],
                ["in-list", "Nesta lista"],
                ["short", "Faltam"],
                ["outside", "Fora da lista"],
                ["restricted", "Restritas"],
              ] as Array<[CollectionFilter, string]>
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={`pill ${filter === id ? "active" : ""}`}
                aria-pressed={filter === id}
                onClick={() => setFilter(id)}
              >
                {label}
              </button>
            ))}
          </div>
          <p className="toolbar-label">Ordenar</p>
          <div className="sort-row" role="group" aria-label="Ordenar coleção">
            {(
              [
                ["name", "Nome"],
                ["copies-desc", "Mais cópias"],
                ["copies-asc", "Menos cópias"],
                ["use", "Uso na lista"],
                ["restricted", "Restritas primeiro"],
              ] as Array<[CollectionSort, string]>
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={`pill ${sort === id ? "active" : ""}`}
                aria-pressed={sort === id}
                onClick={() => setSort(id)}
              >
                {label}
              </button>
            ))}
          </div>
          <p className="toolbar-label">Tipo</p>
          <div className="filter-row" role="group" aria-label="Tipo de carta">
            {(
              [
                ["all", "Qualquer tipo"],
                ["monster", "Monstro"],
                ["spell", "Magia"],
                ["trap", "Armadilha"],
              ] as Array<[CollectionKind, string]>
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={`pill ${kind === id ? "active" : ""}`}
                aria-pressed={kind === id}
                onClick={() => setKind(id)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      ) : null}
      {searchDone ? (
        hits.length ? (
          <div className="hit-list">
            {hits.map((hit) => {
              const have = hit.have || 0;
              return (
                <div className="hit" key={hit.id}>
                  <div className="hit-main">
                    <img
                      src={hit.imagePath || hit.image || `/cards/${hit.id}.jpg`}
                      alt=""
                      width={42}
                      height={60}
                    />
                    <span>
                      {hit.namePt || hit.name}
                      {banLabel(hit.banTcg) ? ` · ${banLabel(hit.banTcg)}` : ""}
                      <small>{have ? `você tem ${have}` : "ainda não tem"}</small>
                    </span>
                  </div>
                  <button type="button" className="pill" onClick={() => onAdd(hit.id)}>
                    {have ? "Adicionar mais 1" : "Adicionar 1"}
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="empty-state">Nenhuma carta no catálogo com esse nome.</p>
        )
      ) : null}
      <div className="meta">
        <span className="chip">
          {visible.length} de {inventory.length} nomes
        </span>
        <span className="chip">{copies} cópias neste filtro</span>
        <span className="chip">{Object.keys(needByName).length} na lista atual</span>
      </div>
      {visible.length ? (
        <div className="grid">
          {visible.map((card) => {
            const used = needByName[card.name] || 0;
            return (
              <article key={card.id} className={`card owned ${used > card.have ? "short" : ""}`}>
                <button
                  type="button"
                  className="card-hit"
                  onClick={() =>
                    onOpen({ ...card, used }, `\n\nNa coleção: ${card.have}× · lista atual usa ${used}×.`)
                  }
                >
                  <span className="qty">{card.have}</span>
                  <img src={card.image} alt="" loading="lazy" width={108} height={157} />
                  <div className="card-name">{card.namePt}</div>
                  <span className="sub">
                    {used ? `usa ${used} nesta lista` : "fora da lista atual"}
                    {banLabel(card.banTcg) ? ` · ${banLabel(card.banTcg)}` : ""}
                  </span>
                </button>
                <div className="qty-edit">
                  <button
                    type="button"
                    aria-label={`Tirar uma cópia de ${card.namePt}`}
                    onClick={() => onQty(card.id, card.have - 1)}
                  >
                    −
                  </button>
                  <button
                    type="button"
                    aria-label={`Adicionar uma cópia de ${card.namePt}`}
                    onClick={() => onQty(card.id, card.have + 1)}
                  >
                    +
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <p className="empty-state">Nenhuma carta da coleção com esses filtros.</p>
      )}
    </section>
  );
}

function RankButtons({
  versions,
  ranked,
  currentId,
  hint,
  onOpen,
}: {
  versions: PlayableVersion[];
  ranked: RankedList[];
  currentId?: string;
  hint: string;
  onOpen: (id: string) => void;
}) {
  const byId = new Map(versions.map((version) => [version.id, version]));
  return (
    <div className="list-lanes">
      <p className="plan-hint">{hint}</p>
      <div className="pill-row">
        {ranked.map((item) => {
          const version = byId.get(item.id);
          if (!version) return null;
          const plan = version.subtitle || version.tag;
          return (
            <button
              key={version.id}
              type="button"
              className={`pill ${version.id === currentId ? "active" : ""}`}
              onClick={() => onOpen(version.id)}
            >
              #{item.rank} {version.title}
              <small>
                {plan ? `${plan} · ` : ""}
                {rankLine(version, item)}
              </small>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function CustomCreate({
  bases,
  busy,
  onCreate,
}: {
  bases: PlayableVersion[];
  busy: boolean;
  onCreate: (title: string, baseId: string) => void;
}) {
  const [title, setTitle] = useState("Minha lista");
  const [baseId, setBaseId] = useState(bases.find((item) => item.playable)?.id || bases[0]?.id || "");
  return (
    <section className="custom-create">
      <p className="plan-hint">Crie uma lista a partir de uma versão pronta. Depois edite main e side.</p>
      <label>
        Nome
        <input value={title} onChange={(event) => setTitle(event.target.value)} />
      </label>
      <label>
        Copiar de
        <select value={baseId} onChange={(event) => setBaseId(event.target.value)}>
          {bases.map((version) => (
            <option key={version.id} value={version.id}>
              {version.title}
            </option>
          ))}
        </select>
      </label>
      <button type="button" className="pill" disabled={busy || !baseId} onClick={() => onCreate(title, baseId)}>
        Criar lista
      </button>
    </section>
  );
}

function CustomAdd({
  onAdd,
}: {
  onAdd: (
    section: "main" | "side",
    card: { id: number; name: string; namePt: string; imagePath?: string; image?: string; banTcg?: string | null; type?: string },
  ) => void;
}) {
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<
    Array<{ id: number; name: string; namePt: string; imagePath?: string; banTcg?: string | null; type?: string }>
  >([]);
  const [busy, setBusy] = useState(false);

  async function search() {
    if (!query.trim()) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/cards?q=${encodeURIComponent(query.trim())}`);
      const payload = (await response.json()) as { data?: typeof hits };
      setHits(payload.data || []);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="section custom-add">
      <div className="section-head">
        <h2>Adicionar carta</h2>
      </div>
      <div className="custom-search">
        <input
          value={query}
          placeholder="Nome da carta"
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") void search();
          }}
        />
        <button type="button" className="pill" disabled={busy} onClick={() => void search()}>
          Buscar
        </button>
      </div>
      <div className="custom-hits">
        {hits.map((card) => (
          <article key={card.id} className="custom-hit">
            <span>{card.namePt}</span>
            <button type="button" className="pill" onClick={() => onAdd("main", card)}>
              Main
            </button>
            <button type="button" className="pill" onClick={() => onAdd("side", card)}>
              Side
            </button>
          </article>
        ))}
      </div>
    </section>
  );
}

function closeMeta(meta: MetaView[]) {
  return meta.filter((deck) => deck.legal && deck.domainLine && deck.extraCount === 0 && deck.overlapPct >= 85);
}

function ListsPanel({
  data,
  current,
  ranked,
  shop,
  meta,
  activePlan,
  currentSet,
  ownedById,
  view,
  hint,
  backLabel,
  editable = false,
  onVersion,
  onBack,
  onPlan,
  onOpen,
  onGo,
  onRename,
  onDelete,
  onQty,
  onAdd,
}: {
  data: WorkbenchPayload;
  current: PlayableVersion;
  ranked: RankedList[];
  shop: BuyPlan;
  meta: MetaView[];
  activePlan: PlanId;
  currentSet: PlayableVersion["sets"]["first"];
  ownedById: Record<number, number>;
  view: "index" | "deck";
  hint: string;
  backLabel: string;
  editable?: boolean;
  onVersion: (id: string) => void;
  onBack: () => void;
  onPlan: (plan: PlanId) => void;
  onOpen: (card: GuideCard, section: "main" | "side") => void;
  onGo: (panel: Panel) => void;
  onRename?: (title: string) => void;
  onDelete?: () => void;
  onQty?: (section: "main" | "side", cardId: number, qty: number) => void;
  onAdd?: (
    section: "main" | "side",
    card: { id: number; name: string; namePt: string; imagePath?: string; image?: string; banTcg?: string | null; type?: string },
  ) => void;
}) {
  const futureMeta = closeMeta(meta);
  const [champOpen, setChampOpen] = useState(false);
  if (view === "index") {
    return (
      <section className="lists-stage">
        <aside className="rank-rail rank-index" aria-label="Ranking vs meta Advanced">
          {ranked.length ? (
            <RankButtons versions={data.versions} ranked={ranked} hint={hint} onOpen={onVersion} />
          ) : (
            <p className="empty-state">{hint}</p>
          )}
        </aside>
      </section>
    );
  }
  return (
    <section className="lists-stage">
      <div className="lists-main">
        <button type="button" className="pill list-back" onClick={onBack}>
          {backLabel}
        </button>
        <div className="deck-head">
          {editable ? (
            <label className="custom-title">
              Nome
              <input
                key={current.id}
                defaultValue={current.title}
                onBlur={(event) => {
                  const title = event.target.value.trim();
                  if (title && title !== current.title) onRename?.(title);
                }}
              />
            </label>
          ) : (
            <h2>{current.title}</h2>
          )}
            <p>{current.plan}</p>
            <div className="meta">
              <span className="chip">Main {sumQty(current.main)}</span>
              <span className="chip">Side {sumQty(current.side)}</span>
              <span className={`chip ${current.legal ? "" : "bad"}`}>
                {listStatus(current, ranked.find((item) => item.id === current.id))}
              </span>
              {!current.legal
                ? current.issues.map((issue) => (
                    <span className="chip bad" key={issue.id}>
                      {issue.reason}
                    </span>
                  ))
                : null}
            </div>
            {current.missingCopies && !editable ? (
              <button type="button" className="pill" onClick={() => onGo("compras")}>
                Faltam {current.missingCopies} · ver compras
              </button>
            ) : null}
            {editable ? (
              <button type="button" className="pill" onClick={onDelete}>
                Apagar lista
              </button>
            ) : null}
          </div>
          {current.sets.first || current.sets.second ? (
            <div className="plan-bar">
              <div className="pill-row plan-row">
                {[
                  { id: "g1" as const, label: "Game 1" },
                  { id: "first" as const, label: current.sets.first?.title || "Ir 1º" },
                  { id: "second" as const, label: current.sets.second?.title || "Ir 2º" },
                ].map((plan) => (
                  <button
                    key={plan.id}
                    type="button"
                    className={`pill ${activePlan === plan.id ? "active" : ""}`}
                    onClick={() => onPlan(plan.id)}
                  >
                    {plan.label}
                  </button>
                ))}
              </div>
              {currentSet ? (
                <p className="plan-hint">
                  {currentSet.summary} ({sumQty(currentSet.out)} saem / {sumQty(currentSet.inn)} entram)
                </p>
              ) : null}
            </div>
          ) : null}
          <section className="section">
            <div className="section-head">
              <h2>Main Deck</h2>
            </div>
            <CardGrid
              cards={current.main}
              section="main"
              plan={currentSet}
              ownedById={ownedById}
              onOpen={onOpen}
              onQty={editable ? onQty : undefined}
            />
          </section>
          <section className="section">
            <div className="section-head">
              <h2>Side Deck</h2>
            </div>
            {current.side.length ? (
              <CardGrid
                cards={current.side}
                section="side"
                plan={currentSet}
                ownedById={ownedById}
                onOpen={onOpen}
                onQty={editable ? onQty : undefined}
              />
            ) : (
              <p className="empty-extra">Esta lista não tem side.</p>
            )}
          </section>
          <section className="section">
            <div className="section-head">
              <h2>Extra Deck</h2>
            </div>
            <p className="empty-extra">{current.extraNote || "Vazio — necessário para Domain."}</p>
          </section>
          {editable && onAdd ? <CustomAdd onAdd={onAdd} /> : null}
          {!editable && futureMeta.length ? (
            <section className="section">
              <button
                type="button"
                className="submenu-toggle"
                aria-expanded={champOpen}
                onClick={() => setChampOpen((open) => !open)}
              >
                Listas de campeonato
                <small>{futureMeta.length} próximas da sua coleção</small>
              </button>
              {champOpen ? (
                <div className="submenu-panel">
                  <ul className="notes">
                    {futureMeta.map((deck) => (
                      <li key={deck.id}>
                        {deck.tournamentName || deck.name}: overlap {deck.overlapPct}%, faltam {deck.legalMissingCopies}
                        {deck.sideKnown ? " no main e side" : " no main; side fora do cache"}.
                      </li>
                    ))}
                  </ul>
                  <button type="button" className="pill" onClick={() => onGo("meta")}>
                    Ver campeonato
                  </button>
                  {shop.alvoCopies ? (
                    <button type="button" className="pill" onClick={() => onGo("compras")}>
                      Ver compras
                    </button>
                  ) : null}
                </div>
              ) : null}
            </section>
          ) : null}
      </div>
    </section>
  );
}

function CardGrid({
  cards,
  section,
  plan,
  ownedById,
  onOpen,
  onQty,
}: {
  cards: GuideCard[];
  section: "main" | "side";
  plan: { out: Array<{ name: string; qty: number }>; inn: Array<{ name: string; qty: number }> } | null;
  ownedById: Record<number, number>;
  onOpen: (card: GuideCard, section: "main" | "side") => void;
  onQty?: (section: "main" | "side", cardId: number, qty: number) => void;
}) {
  const outMap = planMap(plan?.out);
  const inMap = planMap(plan?.inn);
  return (
    <div className="grid">
      {cards.map((card) => {
        const leaving = section === "main" && outMap[card.name];
        const entering = section === "side" && inMap[card.name];
        const short = (ownedById[card.id] || 0) < card.qty;
        return (
          <article key={`${section}-${card.id}-${card.name}`} className="deck-card">
            <button
              type="button"
              className={`card ${leaving ? "can-out" : ""} ${entering ? "can-in" : ""} ${short ? "short" : ""}`}
              onClick={() => onOpen(card, section)}
            >
              <span className="qty">{card.qty}</span>
              {leaving ? <span className="badge out">sai {leaving}</span> : null}
              {entering ? <span className="badge in">entra {entering}</span> : null}
              <img src={card.image} alt={card.namePt} loading="lazy" width={108} height={157} />
              <div className="card-name">{card.namePt}</div>
              {short ? <span className="sub">falta na coleção</span> : null}
            </button>
            {onQty ? (
              <div className="qty-edit">
                <button type="button" aria-label={`Tirar uma cópia de ${card.namePt}`} onClick={() => onQty(section, card.id, card.qty - 1)}>
                  −
                </button>
                <button type="button" aria-label={`Adicionar uma cópia de ${card.namePt}`} onClick={() => onQty(section, card.id, card.qty + 1)}>
                  +
                </button>
              </div>
            ) : null}
          </article>
        );
      })}
    </div>
  );
}

function ShopPanel({
  plan,
  onOpen,
  onBought,
}: {
  plan: BuyPlan;
  onOpen: (card: ModalCard, extra?: string) => void;
  onBought: (cardId: number) => void;
}) {
  const lanes = BUY_LANES.filter((lane) => plan[lane.id].length);
  const [laneId, setLaneId] = useState<(typeof BUY_LANES)[number]["id"]>(lanes[0]?.id || "alvo");
  const lane = lanes.find((item) => item.id === laneId) || lanes[0];
  return (
    <section>
      {plan.sideUnknown.length ? (
        <p className="plan-hint">
          Side fora do cache: {plan.sideUnknown.join(", ")}. A compra dessa lista pode estar incompleta.
        </p>
      ) : null}
      <div className="submenu-bar" role="tablist" aria-label="Tipos de compra">
        {lanes.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={lane?.id === item.id}
            className={`pill ${lane?.id === item.id ? "active" : ""}`}
            onClick={() => setLaneId(item.id)}
          >
            {item.title}
            <small>{plan[item.id].length}</small>
          </button>
        ))}
      </div>
      {lane ? (
        <section className="section">
          <p className="plan-hint">{lane.hint}</p>
          {plan[lane.id].map((item) => (
            <ShopRow key={`${lane.id}-${item.id}`} item={item} lane={lane.id} onOpen={onOpen} onBought={onBought} />
          ))}
        </section>
      ) : (
        <p className="empty-state">Nenhuma compra pendente com a coleção atual.</p>
      )}
    </section>
  );
}

function ShopRow({
  item,
  lane,
  onOpen,
  onBought,
}: {
  item: BuyRow;
  lane: string;
  onOpen: (card: ModalCard, extra?: string) => void;
  onBought: (cardId: number) => void;
}) {
  return (
    <article className="shop-item">
      <button
        type="button"
        className="card"
        onClick={() => onOpen({ ...item, qty: item.needLive }, `\n\nFalta ${item.needLive}× (tem ${item.haveLive}).`)}
      >
        <span className="qty">{item.needLive}</span>
        <img src={item.image} alt={item.namePt} loading="lazy" width={108} height={157} />
        <div className="card-name">{item.namePt}</div>
      </button>
      <div>
        <span className={`prio ${lane === "alvo" ? "" : "p2"}`}>{item.sources[0] || "Compra"}</span>
        <h3>
          {item.namePt}
          {banLabel(item.banTcg) ? ` · ${banLabel(item.banTcg)}` : ""}
        </h3>
        <p className="why">{item.why}</p>
        <p className="need">
          Comprar {item.needLive}× · você tem {item.haveLive}
        </p>
        <button type="button" className="pill" onClick={() => onBought(item.id)}>
          Comprei 1
        </button>
        {item.substitutes.length ? (
          <div className="shop-subs">
            <span>Substitutos</span>
            <div className="shop-subs-grid">
              {item.substitutes.map((sub) => (
                <button
                  key={`${item.id}-${sub.id}`}
                  type="button"
                  className={`card ${sub.owned ? "owned" : "short"}`}
                  onClick={() =>
                    onOpen(
                      { ...sub, qty: sub.have || 1 },
                      `\n\n${sub.note || (sub.owned ? "Você tem esta carta." : "Também falta.")}`,
                    )
                  }
                >
                  <span className="qty">{sub.have}</span>
                  <img src={sub.image} alt={sub.namePt} loading="lazy" width={84} height={122} />
                  <div className="card-name">{sub.namePt}</div>
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </article>
  );
}

type MetaFilter = "todas" | "legais" | "ilegais" | "domain";
type StudyView = "lista" | "combos" | "documentos";

function MetaPanel({
  meta,
  busy,
  banlistDate,
  onRefresh,
  onOpen,
}: {
  meta: MetaView[];
  busy: string | null;
  banlistDate: string;
  onRefresh: () => void;
  onOpen: (card: ModalCard, extra?: string) => void;
}) {
  const [filter, setFilter] = useState<MetaFilter>("legais");
  const visible = meta.filter((deck) => {
    if (filter === "legais") return deck.legal;
    if (filter === "ilegais") return !deck.legal;
    if (filter === "domain") return deck.legal && deck.domainLine && deck.extraCount === 0;
    return true;
  });
  return (
    <section>
      <p className="plan-hint">F/L TCG desde {banlistDate.trim()}.</p>
      <div className="submenu-bar" role="tablist" aria-label="Filtro de campeonato">
        {(
          [
            ["legais", "Legais"],
            ["domain", "Domain Extra 0"],
            ["ilegais", "Ilegais"],
            ["todas", "Todas"],
          ] as Array<[MetaFilter, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={filter === id}
            className={`pill ${filter === id ? "active" : ""}`}
            onClick={() => setFilter(id)}
          >
            {label}
          </button>
        ))}
      </div>
      <button type="button" className="pill" onClick={onRefresh} disabled={busy === "meta"}>
        {busy === "meta" ? "Buscando listas…" : "Atualizar campeonatos"}
      </button>
      {!meta.length ? (
        <p className="empty-state">Ainda não há listas no cache. Atualize para buscar Top de Monarch.</p>
      ) : !visible.length ? (
        <p className="empty-state">Nenhuma lista neste recorte.</p>
      ) : (
        visible.map((deck) => <MetaCard key={deck.id} deck={deck} onOpen={onOpen} />)
      )}
    </section>
  );
}

function StudyPanel({
  current,
  combos,
  docSlug,
  docText,
  busy,
  onDoc,
  onOpen,
}: {
  current: PlayableVersion;
  combos: WorkbenchPayload["combos"];
  docSlug: string;
  docText: string;
  busy: string | null;
  onDoc: (slug: string) => void;
  onOpen: (card: ModalCard, extra?: string) => void;
}) {
  const [view, setView] = useState<StudyView>("combos");
  return (
    <section>
      <div className="submenu-bar" role="tablist" aria-label="Partes do estudo">
        {(
          [
            ["combos", "Combos"],
            ["lista", "Lista atual"],
            ["documentos", "Documentos"],
          ] as Array<[StudyView, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={view === id}
            className={`pill ${view === id ? "active" : ""}`}
            onClick={() => setView(id)}
          >
            {label}
          </button>
        ))}
      </div>
      {view === "lista" ? (
        <article className="combo">
          <h3>{current.title}</h3>
          <p>{current.plan}</p>
          <ul className="notes">
            {current.notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </article>
      ) : null}
      {view === "documentos" ? (
        <>
          <div className="doc-links">
            {[
              { id: "contexto", label: "contexto-deck.md" },
              { id: "estrategia", label: "prompt estratégia" },
              { id: "combos", label: "prompt combos" },
              { id: "compras", label: "prompt compras" },
              { id: "sistema", label: "prompt sistema" },
            ].map((doc) => (
              <button
                key={doc.id}
                type="button"
                className={`pill ${docSlug === doc.id ? "active" : ""}`}
                onClick={() => onDoc(doc.id)}
                disabled={busy === `doc-${doc.id}`}
              >
                {busy === `doc-${doc.id}` ? "Abrindo…" : doc.label}
              </button>
            ))}
          </div>
          {docText ? <pre className="doc-preview">{docText}</pre> : null}
        </>
      ) : null}
      {view === "combos"
        ? combos.map((combo) => (
            <article className="combo" key={combo.id}>
              <h3>{combo.title}</h3>
              <p>{combo.summary}</p>
              <div className="combo-cards">
                {combo.cards.map((card) => (
                  <button
                    key={`${combo.id}-${card.id}-${card.roleInCombo}`}
                    type="button"
                    className="card"
                    onClick={() => onOpen(card)}
                  >
                    {card.qty ? <span className="qty">{card.qty}</span> : null}
                    <img src={card.image} alt={card.namePt} loading="lazy" width={92} height={134} />
                    <div className="card-name">{card.namePt}</div>
                    {card.roleInCombo ? <span className="combo-role">{card.roleInCombo}</span> : null}
                  </button>
                ))}
              </div>
              <ol>
                {combo.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
              {combo.notes ? <p className="combo-notes">{combo.notes}</p> : null}
            </article>
          ))
        : null}
    </section>
  );
}

function MetaCard({
  deck,
  onOpen,
}: {
  deck: MetaView;
  onOpen: (card: ModalCard, extra?: string) => void;
}) {
  return (
    <article className="combo">
      <h3>
        {deck.tournamentName || deck.name}
        {deck.placement ? ` · ${deck.placement}` : ""}
      </h3>
      <p>
        {deck.playerName || "Jogador não informado"} · {deck.format} · overlap {deck.overlapPct}%
        {deck.legal ? ` · faltam ${deck.legalMissingCopies} legais no main e side` : ""}
        {deck.legal && !deck.sideKnown ? " · side fora do cache" : ""}
        {deck.extraCount ? ` · Extra ${deck.extraCount}` : " · Extra 0"}
        {deck.legal ? " · legal na F/L atual" : " · ilegal na F/L atual"}
      </p>
      {!deck.legal ? (
        <>
          <p>Lista ilegal agora. Não use como referência de compra.</p>
          <ul className="notes">
            {deck.issues.slice(0, 6).map((issue) => (
              <li key={`${deck.id}-${issue.id}`}>{issue.reason}</li>
            ))}
          </ul>
        </>
      ) : null}
      <p>
        <a href={deck.sourceUrl} target="_blank" rel="noreferrer">
          Abrir lista na YGOPRODeck
        </a>
      </p>
      {deck.legal && deck.missing.length ? (
        <div className="combo-cards">
          {deck.missing.map((card) => (
            <button
              key={`${deck.id}-${card.id}`}
              type="button"
              className="card short"
              onClick={() =>
                onOpen(
                  card,
                  `\n\nFaltam ${card.need}× legais para esta lista.${banLabel(card.banTcg) ? ` ${banLabel(card.banTcg)}.` : ""}`,
                )
              }
            >
              <span className="qty">{card.need}</span>
              <img src={card.image} alt={card.namePt} loading="lazy" width={92} height={134} />
              <div className="card-name">{card.namePt}</div>
              {banLabel(card.banTcg) ? <span className="sub">{banLabel(card.banTcg)}</span> : null}
            </button>
          ))}
        </div>
      ) : deck.legal ? (
        <p>Main legal coberto pela coleção.</p>
      ) : null}
    </article>
  );
}
