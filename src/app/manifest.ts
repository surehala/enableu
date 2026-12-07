import type { MetadataRoute } from "next";

// Installable PWA basics. Icons in PNG sizes are added with the final logo (M4).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "EnableU",
    short_name: "EnableU",
    description: "Helping people. Enabling possibilities. Share and find assistive equipment in Bengaluru.",
    start_url: "/",
    display: "standalone",
    background_color: "#fffbf2",
    theme_color: "#115e59",
    icons: [{ src: "/brand/logo-c-on-teal.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
