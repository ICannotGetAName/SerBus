// Preferences shared by the route sheet and the server. Surprise includes all
// themes; selecting specific themes never silently falls back to another one.
export const SOUVENIR_THEMES = [
  { id: "together", label: "Events & Activities", shortLabel: "Events & Activities", note: "Events, exhibitions and community activities", icon: "ticket", color: "#d0214a" },
  { id: "history", label: "History & Culture", shortLabel: "History & Culture", note: "Museums, landmarks and the stories behind street names", icon: "history", color: "#6e4488" },
  { id: "food", label: "Food & Beverage", shortLabel: "Food & Beverage", note: "Food markets, Christmas markets and beer gardens", icon: "utensils", color: "#b65d14" },
  { id: "nature", label: "Nature & Outdoors", shortLabel: "Nature & Outdoors", note: "Parks, gardens and riverside places", icon: "leaf", color: "#408335" },
  { id: "surprise", label: "Surprise us", shortLabel: "Surprise", note: "Choose from all themes", icon: "sparkles", color: "#d0214a" },
];

export const SOUVENIR_THEME_BY_ID = Object.fromEntries(SOUVENIR_THEMES.map((theme) => [theme.id, theme]));

// Older clients and messages may still use the two retired activity themes.
// Keep them readable without adding more choices to the picker.
const LEGACY_THEMES = { green: "together", community: "together" };
export function souvenirCategory(id) {
  return Object.hasOwn(LEGACY_THEMES, id) ? LEGACY_THEMES[id] : id;
}
for (const [id, category] of Object.entries(LEGACY_THEMES)) {
  SOUVENIR_THEME_BY_ID[id] = SOUVENIR_THEME_BY_ID[category];
}

export function validSouvenirPreferences(value) {
  return Array.isArray(value) && value.length > 0 && value.length <= SOUVENIR_THEMES.length &&
    value.every((id) => typeof id === "string" && Object.hasOwn(SOUVENIR_THEME_BY_ID, id)) &&
    new Set(value).size === value.length && (!value.includes("surprise") || value.length === 1);
}
