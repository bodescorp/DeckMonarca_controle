import { mkdir, access, copyFile, writeFile } from "node:fs/promises";
import path from "node:path";

const API = process.env.YGOPRODECK_API ?? "https://db.ygoprodeck.com/api/v7";
const IMAGE_DIR = process.env.CARD_IMAGE_DIR ?? path.join(process.cwd(), "public", "cards");
const LEGACY_IMAGES = path.join(process.cwd(), "legacy", "images");

export type YgoCard = {
  id: number;
  name: string;
  type: string;
  frameType: string;
  desc: string;
  atk?: number;
  def?: number;
  level?: number;
  attribute?: string;
  race?: string;
  archetype?: string;
  ygoprodeck_url?: string;
  banlist_info?: {
    ban_tcg?: string;
    ban_ocg?: string;
  };
  card_images?: Array<{
    id: number;
    image_url: string;
    image_url_small?: string;
  }>;
  card_prices?: Array<Record<string, string>>;
};

type CardInfoResponse = {
  data?: YgoCard[];
  error?: string;
};

type DbVersionResponse = {
  database_version?: string;
  date?: string;
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(`YGOPRODeck ${response.status} em ${url}`);
  }
  return (await response.json()) as T;
}

export async function fetchDatabaseVersion(): Promise<string | null> {
  try {
    const data = await getJson<DbVersionResponse>(`${API}/checkDBVer.php`);
    return data.database_version ?? data.date ?? null;
  } catch {
    return null;
  }
}

export async function fetchCardsByIds(ids: number[], language?: "pt"): Promise<YgoCard[]> {
  const unique = [...new Set(ids.filter((id) => Number.isFinite(id) && id > 0))];
  const cards: YgoCard[] = [];
  const batchSize = 20;

  for (let i = 0; i < unique.length; i += batchSize) {
    const batch = unique.slice(i, i + batchSize);
    const params = new URLSearchParams({ id: batch.join(",") });
    if (language) params.set("language", language);
    try {
      const payload = await getJson<CardInfoResponse>(`${API}/cardinfo.php?${params.toString()}`);
      if (payload.error) {
        throw new Error(payload.error);
      }
      cards.push(...(payload.data ?? []));
    } catch (error) {
      if (!language) throw error;
      for (const id of batch) {
        const single = new URLSearchParams({ id: String(id), language });
        try {
          const payload = await getJson<CardInfoResponse>(`${API}/cardinfo.php?${single.toString()}`);
          cards.push(...(payload.data ?? []));
        } catch {
          // YGOPRODeck devolve 400 quando a carta ainda não tem tradução.
        }
        await sleep(80);
      }
    }
    if (i + batchSize < unique.length) {
      await sleep(250);
    }
  }

  return cards;
}

export async function fetchCardByName(name: string, language?: "pt"): Promise<YgoCard | null> {
  const params = new URLSearchParams({ name });
  if (language) params.set("language", language);
  try {
    const payload = await getJson<CardInfoResponse>(`${API}/cardinfo.php?${params.toString()}`);
    return payload.data?.[0] ?? null;
  } catch {
    return null;
  }
}

export async function fetchCardsByFuzzy(fname: string, language?: "pt"): Promise<YgoCard[]> {
  const params = new URLSearchParams({ fname, num: "12", offset: "0" });
  if (language) params.set("language", language);
  try {
    const payload = await getJson<CardInfoResponse>(`${API}/cardinfo.php?${params.toString()}`);
    return payload.data ?? [];
  } catch {
    return [];
  }
}

export function imagePublicPath(cardId: number): string {
  return `/cards/${cardId}.jpg`;
}

export function imageDiskPath(cardId: number): string {
  return path.join(IMAGE_DIR, `${cardId}.jpg`);
}

async function exists(filePath: string): Promise<boolean> {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

export async function ensureCardImage(card: YgoCard): Promise<string> {
  await mkdir(IMAGE_DIR, { recursive: true });
  const dest = imageDiskPath(card.id);
  if (await exists(dest)) {
    return imagePublicPath(card.id);
  }

  const legacy = path.join(LEGACY_IMAGES, `${card.id}.jpg`);
  if (await exists(legacy)) {
    await copyFile(legacy, dest);
    return imagePublicPath(card.id);
  }

  const remote = card.card_images?.[0]?.image_url ?? `https://images.ygoprodeck.com/images/cards/${card.id}.jpg`;
  const response = await fetch(remote, { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`Falha ao baixar imagem ${card.id}: ${response.status}`);
  }
  const buffer = Buffer.from(await response.arrayBuffer());
  await writeFile(dest, buffer);
  await sleep(120);
  return imagePublicPath(card.id);
}
