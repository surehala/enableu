// The app's name and look in one place. The name is still being decided,
// so change it here (and swap the files in public/brand/) to rebrand.
// Translation files write the name as {appName}; it is filled in on load.
// Also update: SMS text in supabase/config.jsonc, supabase/templates/, public/brand/.
export const brand = {
  name: "EnableU",
  shortName: "EnableU",
  logo: { src: "/brand/logo-b-sun-badge.svg", width: 132, height: 29 },
  icon: "/brand/logo-b-sun-badge.svg",
  themeColor: "#115e59",
  backgroundColor: "#fffbf2",
} as const;
