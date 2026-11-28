// Preferences shared by the route sheet and the server. Surprise includes all
// themes; selecting specific themes never silently falls back to another one.
export const SOUVENIR_THEMES = [
  { id: "together", label: "Find something to do together", shortLabel: "Together", note: "Exhibitions, markets and events", icon: "ticket", color: "#d0214a" },
  { id: "history", label: "Bring me a little Munich history", shortLabel: "History & culture", note: "Local history, traditions and culture", icon: "history", color: "#6e4488" },
  { id: "nature", label: "Find a little breathing space", shortLabel: "Nature", note: "Parks, gardens and riverside places", icon: "leaf", color: "#408335" },
  { id: "green", label: "Discover a greener Munich", shortLabel: "A greener city", note: "Reuse, sharing and environmental projects", icon: "recycle", color: "#408335" },
  { id: "community", label: "Find a little community spirit", shortLabel: "Community", note: "Community spaces and volunteering", icon: "heart", color: "#0065ae" },
  { id: "surprise", label: "Surprise us", shortLabel: "Surprise", note: "Choose from all themes", icon: "sparkles", color: "#d0214a" },
];

export const SOUVENIR_THEME_BY_ID = Object.fromEntries(SOUVENIR_THEMES.map((theme) => [theme.id, theme]));

export function validSouvenirPreferences(value) {
  return Array.isArray(value) && value.length > 0 && value.length <= SOUVENIR_THEMES.length &&
    value.every((id) => typeof id === "string" && Object.hasOwn(SOUVENIR_THEME_BY_ID, id)) &&
    new Set(value).size === value.length && (!value.includes("surprise") || value.length === 1);
}
