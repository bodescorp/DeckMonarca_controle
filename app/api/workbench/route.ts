import { NextResponse } from "next/server";
import { loadWorkbench } from "@/lib/workbench";

export const dynamic = "force-dynamic";

export async function GET() {
  const data = await loadWorkbench();
  return NextResponse.json(data);
}
