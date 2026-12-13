import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Monarca — gestão de deck",
    short_name: "Monarca",
    description: "Coleção, listas, compras e campeonatos para montar Monarca competitivo.",
    start_url: "/?aba=listas",
    scope: "/",
    display: "standalone",
    orientation: "portrait-primary",
    background_color: "#0a0908",
    theme_color: "#0a0908",
    lang: "pt-BR",
    categories: ["games", "utilities"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
