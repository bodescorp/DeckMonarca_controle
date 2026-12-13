import { NextRequest, NextResponse } from "next/server";
import { createCustomList, deleteCustomList, saveCustomList } from "@/lib/custom-lists";
import { loadWorkbench } from "@/lib/workbench";

export const dynamic = "force-dynamic";

function fail(error: unknown) {
  const message = error instanceof Error ? error.message : "Não consegui salvar a lista personalizada.";
  return NextResponse.json({ error: message }, { status: 400 });
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { title?: string; baseId?: string };
    const id = await createCustomList(body);
    const data = await loadWorkbench();
    return NextResponse.json({ ok: true, id, data });
  } catch (error) {
    return fail(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      id?: string;
      title?: string;
      main?: Array<{ id: number; qty: number }>;
      side?: Array<{ id: number; qty: number }>;
    };
    if (!body.id) return NextResponse.json({ error: "Informe a lista." }, { status: 400 });
    await saveCustomList({
      id: body.id,
      title: body.title,
      main: body.main || [],
      side: body.side || [],
    });
    const data = await loadWorkbench();
    return NextResponse.json({ ok: true, data });
  } catch (error) {
    return fail(error);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const id = new URL(request.url).searchParams.get("id") || "";
    if (!id) return NextResponse.json({ error: "Informe a lista." }, { status: 400 });
    await deleteCustomList(id);
    const data = await loadWorkbench();
    return NextResponse.json({ ok: true, data });
  } catch (error) {
    return fail(error);
  }
}
