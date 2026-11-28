const timeFormat = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/Berlin",
});

// "14:05" in Munich time.
export function clockTime(ms) {
  return timeFormat.format(new Date(ms));
}

// "in 7 min", "in 1 h 5 min", "in 40 s", or "now".
export function untilText(ms) {
  if (ms <= 0) return "now";
  const seconds = Math.ceil(ms / 1000);
  if (seconds < 60) return `in ${seconds} s`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `in ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `in ${hours} h ${rest} min` : `in ${hours} h`;
}

// "5 min ago", "2 h ago", "just now".
export function agoText(ms) {
  const minutes = Math.floor(ms / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  return `${Math.floor(hours / 24)} d ago`;
}

// Grams of CO2: "320 g" below a kilogram, "1.2 kg" from there on.
export function co2Text(grams) {
  const g = Math.max(0, Math.round(grams));
  return g < 1000 ? `${g} g` : `${(g / 1000).toFixed(g < 10000 ? 1 : 0)} kg`;
}
