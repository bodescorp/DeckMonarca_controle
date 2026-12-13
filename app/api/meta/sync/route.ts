import { NextResponse } from "next/server";
import { syncMetaDecks } from "@/lib/meta";
import { writeDocs } from "@/lib/docs";

export async function POST() {
  try {
    const result = await syncMetaDecks();
    await writeDocs();
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Falha ao buscar listas públicas";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
