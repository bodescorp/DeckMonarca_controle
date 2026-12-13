import { NextRequest, NextResponse } from "next/server";
import { askDeckAi, getAiStatus } from "@/lib/ai";
import { buildDocs } from "@/lib/docs";

export async function GET() {
  return NextResponse.json(getAiStatus());
}

export async function POST(request: NextRequest) {
  const status = getAiStatus();
  if (!status.configured) {
    return NextResponse.json(
      {
        error: "IA ainda sem chave. Coloque GROQ_API_KEY ou OPENROUTER_API_KEY no .env e reinicie o app.",
        status,
      },
      { status: 503 },
    );
  }

  const body = (await request.json()) as { prompt?: string; kind?: string };
  const prompt = body.prompt?.trim();
  if (!prompt) {
    return NextResponse.json({ error: "Escreva a pergunta." }, { status: 400 });
  }

  const docs = await buildDocs();
  const kind = body.kind || "sistema";
  const extra =
    kind === "estrategia"
      ? docs.estrategia
      : kind === "combos"
        ? docs.combos
        : kind === "compras"
          ? docs.compras
          : docs.sistema;

  try {
    const answer = await askDeckAi(`${docs.sistema}\n\n${extra}\n\n${docs.contexto}`, prompt);
    return NextResponse.json({ answer, status });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Falha na IA";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
