// The app's name and look in one place. The name is still being decided,
// so change it here (and swap the files in public/brand/) to rebrand.
// Translation files write the name as {appName}; it is filled in on load.
// Also update: SMS text in supabase/config.jsonc, supabase/templates/, public/brand/.
export const brand = {
  name: "EnableU",
  shortName: "EnableU",
  logo: { src: "/brand/logo-b-sun-badge.svg", width: 132, height: 29 },
  // Version for the deep-green footer (light lettering).
  logoOnDark: { src: "/brand/logo-on-dark.svg", width: 132, height: 29 },
  icon: "/brand/logo-b-sun-badge.svg",
  themeColor: "#173b35",
  backgroundColor: "#f4f1ea",
} as const;
