import { syncMetaDecks } from "../lib/meta";
import { writeDocs } from "../lib/docs";

async function main() {
  const meta = await syncMetaDecks();
  await writeDocs();
  console.log(meta);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
