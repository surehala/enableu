import type { MetadataRoute } from "next";
import { brand } from "@/config/brand";

// Installable PWA basics. Icons in PNG sizes are added with the final logo (M4).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: brand.name,
    short_name: brand.name,
    description: "Helping people. Enabling possibilities. Share and find assistive equipment in Bengaluru.",
    start_url: "/",
    display: "standalone",
    background_color: brand.backgroundColor,
    theme_color: brand.themeColor,
    icons: [{ src: "/brand/logo-c-on-teal.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
