import { writeDocs } from "../lib/docs";

writeDocs()
  .then(() => {
    console.log("Documentos gerados em docs/");
  })
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
