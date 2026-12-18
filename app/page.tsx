import { MonarcaApp } from "@/components/MonarcaApp";
import { loadWorkbench } from "@/lib/workbench";

export const dynamic = "force-dynamic";

const ABAS = [
  "listas",
  "principais",
  "futuro",
  "personalizada",
  "colecao",
  "compras",
  "meta",
  "estudo",
  "assistente",
] as const;

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ aba?: string; lista?: string }>;
}) {
  const params = await searchParams;
  const requested = params.aba === "mesa" ? "listas" : params.aba;
  const initialAba = ABAS.includes(requested as (typeof ABAS)[number])
    ? (requested as (typeof ABAS)[number])
    : "listas";
  const initialLista = typeof params.lista === "string" ? params.lista : "";

  try {
    const data = await loadWorkbench();
    if (!data.versions.length) {
      return (
        <main className="wrap">
          <p className="empty-state">O banco ainda não tem listas. Rode o seed: npm run db:seed</p>
        </main>
      );
    }
    return <MonarcaApp data={data} initialAba={initialAba} initialLista={initialLista} />;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Falha ao ler o banco";
    return (
      <main className="wrap">
        <h1 className="brand">MONARCA</h1>
        <p className="empty-state">Não consegui ler o Postgres. {message}</p>
      </main>
    );
  }
}
