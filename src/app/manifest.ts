import type { MetadataRoute } from "next";

// Web App Manifest (віддається як /manifest.webmanifest).
// Каже телефону: назва під іконкою, іконки, кольори, відкривати без рядка адреси (standalone).
// start_url "/" — proxy сам додасть мову й, якщо треба, відправить на вхід.

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Leo Luxe",
    short_name: "Leo Luxe",
    description: "Leo Smart — асистент студії Leo Luxe",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#F7F3EF",
    theme_color: "#F7F3EF",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
