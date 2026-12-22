import type { MetadataRoute } from "next";

/**
 * Previously missing entirely — without a manifest, mobile Chrome has no
 * brand icon to show for its large-icon loading/page-transition UI and
 * falls back to a generic placeholder (reported by Erwin, 2026-12-22:
 * black circle/white triangle flashing on load). `icon-maskable-*` uses a
 * solid navy background with the shield well inside the safe zone so it
 * survives being cropped to a circle; `icon-*` is the plain transparent
 * version for contexts that don't mask icons into a shape.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "TEKMESIS",
    short_name: "TEKMESIS",
    description: "TEKMESIS macht aus deiner Frage einen Evidence Report — echte Studien gefunden, verglichen und verständlich erklärt.",
    start_url: "/",
    display: "standalone",
    background_color: "#f8fafb",
    theme_color: "#0b2540",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
