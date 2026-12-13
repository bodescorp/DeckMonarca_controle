import { NextRequest, NextResponse } from "next/server";
import { buildDocs } from "@/lib/docs";

const FILES: Record<string, keyof Awaited<ReturnType<typeof buildDocs>>> = {
  contexto: "contexto",
  estrategia: "estrategia",
  combos: "combos",
  compras: "compras",
  sistema: "sistema",
};

export async function GET(_request: NextRequest, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params;
  const key = FILES[slug];
  if (!key) {
    return NextResponse.json({ error: "Documento não encontrado" }, { status: 404 });
  }
  const docs = await buildDocs();
  return new NextResponse(docs[key], {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Content-Disposition": `inline; filename="${slug}.md"`,
    },
  });
}
