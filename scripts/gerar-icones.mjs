import { mkdir } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const root = process.cwd();
const out = path.join(root, "public", "icons");

async function raster(src, dest, size) {
  await sharp(src).resize(size, size).png().toFile(dest);
}

await mkdir(out, { recursive: true });
await raster(path.join(out, "icon.svg"), path.join(out, "icon-192.png"), 192);
await raster(path.join(out, "icon.svg"), path.join(out, "icon-512.png"), 512);
await raster(path.join(out, "icon.svg"), path.join(out, "apple-touch-icon.png"), 180);
await raster(path.join(out, "icon-maskable.svg"), path.join(out, "icon-maskable-512.png"), 512);
console.log("Ícones PWA gerados em public/icons");
