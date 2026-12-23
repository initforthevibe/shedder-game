import type { MetadataRoute } from "next";
import { copyText, isCleanCopyAtBuild } from "@/lib/copy/clean";

export default function manifest(): MetadataRoute.Manifest {
  const clean = isCleanCopyAtBuild();
  return {
    name: copyText("site.manifestName", clean),
    short_name: copyText("site.name", clean),
    description: copyText("site.tagline", clean),
    start_url: "/",
    display: "standalone",
    background_color: "#120826",
    theme_color: "#120826",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      {
        src: "/icon-512-maskable.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
