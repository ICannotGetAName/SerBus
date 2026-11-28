// A small set of official source pages fills gaps in the tourism CSV. Content
// and pictures are extracted on refresh; precise coordinates come from MVG POIs.
import config from "../config.js";
import { getJson } from "./http.js";
import { officialPagePhoto } from "./placePhotos.js";

export const SPORTS_VENUE_SOURCES = [
  {
    key: "gruenwalder-stadion", category: "history",
    page: "https://www.muenchen.de/veranstaltungen/veranstaltungsorte/gruenwalder-stadion",
    names: ["Grünwalder Stadion", "Städtisches Stadion an der Grünwalder Straße"],
    label: "muenchen.de · Official city portal",
  },
  {
    key: "olympia-schwimmhalle", category: "together",
    page: "https://www.swm.de/baeder/olympia-schwimmhalle",
    names: ["Olympia-Schwimmhalle"],
    label: "SWM · Official pool operator",
  },
  {
    key: "sap-garden", category: "together",
    page: "https://www.muenchen.de/veranstaltungen/veranstaltungsorte/sap-garden-muenchen-eishockey-basketball",
    names: ["SAP Garden"],
    label: "muenchen.de · Official city portal",
  },
];

const normalize = (value) => String(value || "").toLowerCase().normalize("NFKD").replace(/ß/g, "ss").replace(/[^a-z0-9]/g, "");
const plain = (value) => String(value || "").replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/&nbsp;/g, " ").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/\s+/g, " ").trim();

export function matchSportsVenue(source, locations) {
  const names = source.names.map(normalize);
  return locations.filter((location) => location.type === "POI" && location.place === "München" &&
    Number.isFinite(location.latitude) && location.latitude > 48 && location.latitude < 48.3 &&
    Number.isFinite(location.longitude) && location.longitude > 11.3 && location.longitude < 11.8 &&
    names.some((name) => normalize(location.name).includes(name)))
    // Prefer the venue itself over its ticket office, sauna or restaurant.
    .sort((a, b) => Number(names.includes(normalize(b.name))) - Number(names.includes(normalize(a.name))) || a.name.length - b.name.length)[0] || null;
}

export function sportsVenueFromPage(html, source, location, now = Date.now()) {
  const headline = plain(html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1]);
  if (!headline || !source.names.some((name) => normalize(headline).includes(normalize(name)))) throw new Error("Official venue title does not match the requested place");
  if (!matchSportsVenue(source, [location])) throw new Error("No matching Munich venue POI");
  const meta = [...html.matchAll(/<meta\b[^>]*>/gi)].map((m) => Object.fromEntries([...m[0].matchAll(/([\w:-]+)\s*=\s*(["'])(.*?)\2/gs)].map((a) => [a[1].toLowerCase(), a[3]])));
  const intro = html.match(/<p\b[^>]*itemprop=["']description["'][^>]*>([\s\S]*?)<\/p>/i)?.[1];
  const description = plain(intro || meta.find((m) => m.name === "description")?.content) || null;
  const photo = officialPagePhoto(html, source.page);
  // Sharing titles often advertise today's programme or renovation news.
  // Use the verified short venue label, retaining the publisher's full name.
  const name = source.names[0];
  return {
    id: `venue-${source.key}`, category: source.category, kind: "place",
    name, venue: name, officialName: headline, type: source.category === "history" ? "Sports landmark" : "Sports & recreation",
    description, url: source.page, sourceLabel: source.label,
    ...(photo ? { photo } : {}),
    lat: location.latitude, lon: location.longitude,
    coordinateSource: `MVG locations · ${location.name} (POI)`,
    detailsFetchedAt: new Date(now).toISOString(), extractionMethod: "official-venue-page-rules",
  };
}

export async function fetchSportsVenues(previous = [], { fetchPage, searchLocations, now = Date.now() } = {}) {
  const page = fetchPage || (async (url) => {
    if (config.OFFLINE) throw new Error("offline mode");
    const response = await fetch(url, { headers: { "User-Agent": config.HTTP_USER_AGENT }, signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error(`Venue page HTTP ${response.status}`);
    return response.text();
  });
  const search = searchLocations || ((name) => getJson(`${config.MVG_BASE}/locations?query=${encodeURIComponent(name)}`));
  const records = [];
  for (const source of SPORTS_VENUE_SOURCES) {
    try {
      const html = await page(source.page);
      const match = matchSportsVenue(source, await search(source.names[0]));
      if (!match) throw new Error("No matching venue coordinates");
      records.push(sportsVenueFromPage(html, source, match, now));
    } catch (error) {
      console.error(`${source.names[0]}: ${error.message}; retaining the previous record if available`);
      records.push(previous.find((record) => record.id === `venue-${source.key}`) || null);
    }
  }
  if (!records.some(Boolean)) throw new Error("No sports venue source was available");
  return records;
}
