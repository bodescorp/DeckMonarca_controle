import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { ensureCards } from "@/lib/card-cache";
import { writeDocs } from "@/lib/docs";

export async function PATCH(request: NextRequest) {
  const body = (await request.json()) as { cardId?: number; qty?: number };
  const cardId = Number(body.cardId);
  const qty = Number(body.qty);
  if (!cardId || Number.isNaN(qty) || qty < 0) {
    return NextResponse.json({ error: "Informe cardId e qty >= 0." }, { status: 400 });
  }

  await ensureCards([cardId]);

  if (qty === 0) {
    await prisma.inventoryItem.deleteMany({ where: { cardId } });
  } else {
    await prisma.inventoryItem.upsert({
      where: { cardId },
      create: { cardId, qty },
      update: { qty },
    });
  }

  await writeDocs().catch(() => undefined);
  const item = await prisma.inventoryItem.findUnique({ where: { cardId }, include: { card: true } });
  return NextResponse.json({ ok: true, item });
}

export async function POST(request: NextRequest) {
  const body = (await request.json()) as { cardId?: number; qty?: number };
  const cardId = Number(body.cardId);
  const add = Math.max(1, Number(body.qty || 1));
  if (!cardId) {
    return NextResponse.json({ error: "Informe cardId." }, { status: 400 });
  }
  await ensureCards([cardId]);
  const current = await prisma.inventoryItem.findUnique({ where: { cardId } });
  const qty = (current?.qty || 0) + add;
  const item = await prisma.inventoryItem.upsert({
    where: { cardId },
    create: { cardId, qty },
    update: { qty },
  });
  await writeDocs().catch(() => undefined);
  return NextResponse.json({ ok: true, item });
}
