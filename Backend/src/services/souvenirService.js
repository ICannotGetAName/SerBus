// What a message can bring back: the city's open data (saved by
// `npm run fetch-city`) plus the official event snapshot.
// Selection happens once when sending; the selected souvenirs live with the
// message, so refreshing never rerolls the surprise. No AI or live fetch here.
import fs from "node:fs";
import config from "../config.js";
import { eventsOn, eventByUrl } from "./eventService.js";
import { haversineM, passPoint, stateAt } from "../../../shared/tripEngine.js";
import { souvenirCategory } from "../../../shared/souvenirs.js";
import { availableAt } from "./cityData.js";

const timeFormat = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Berlin", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const dayFormat = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" });

let cache = [];
let cachedVersion = null;

// The snapshot, read again only when the file has changed.
function catalogue() {
  try {
    const stat = fs.statSync(config.SOUVENIRS_FILE);
    const version = `${stat.mtimeMs}:${stat.size}`;
    if (cachedVersion !== version) {
      const snapshot = JSON.parse(fs.readFileSync(config.SOUVENIRS_FILE, "utf8"));
      cache = (snapshot.souvenirs || []).map((s) => ({ ...s, category: souvenirCategory(s.category) }));
      cachedVersion = version;
    }
  } catch {
    return [];
  }
  return cache;
}

// Classify only when the publisher hasn't supplied a supported theme. General
// exhibitions and markets stay Events & Activities; no inference that an event is free.
export function eventTheme(event) {
  const category = souvenirCategory(event.category);
  if (["together", "history", "food", "nature"].includes(category)) return category;
  const text = `${event.name} ${event.venue}`.toLowerCase();
  // A Repair Café is a community activity, not a restaurant recommendation.
  if (/repair|reparatur|recycling|nachhaltig|tausch|secondhand|ehrenamt|freiwillig|benefiz|charity|volunteer|nachbarschaft/.test(text)) return "together";
  if (/street.?food|food.?festival|kulinar|weinverkost|bierverkost|wine.?tasting|beer.?tasting/.test(text)) return "food";
  if (/naturführung|naturfuehrung|vogelbeobachtung|botanische führung/.test(text)) return "nature";
  return "together";
}

export function eventSouvenir(event) {
  return {
    ...event,
    id: event.id || event.url,
    kind: "event",
    category: eventTheme(event),
    description: event.description || null,
    sourceLabel: "muenchen.de · Official city portal",
  };
}

export function souvenirContent(find) {
  const entries = catalogue();
  const byId = find.id && entries.find((item) => item.id === find.id);
  const byUrl = entries.filter((item) => item.url === find.url);
  const current = byId || (byUrl.length === 1 ? byUrl[0] : null);
  const event = !current && eventByUrl(find.url);
  const updated = current || (event && eventSouvenir(event));
  const content = { ...find, category: souvenirCategory(find.category) };
  // Correct old copied prose as well as new messages, without rerolling finds
  // or changing historical dates, coordinates, source links or discovery stops.
  for (const field of ["name", "category", "kind", "type", "photo", "description", "facts", "factSources", "detailsFetchedAt", "extractionMethod"]) {
    if (updated && Object.hasOwn(updated, field)) content[field] = updated[field];
  }
  if (/^Something to share at .*Your message found this along its journey\./.test(content.description || "")) content.description = null;
  delete content.invitation;
  return content;
}

function shuffled(values, random) {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// Exported separately so category, geography and diversity can be checked
// using fixed candidates and a deterministic random source.
export function chooseSouvenirs(candidates, legs, preferences, random = Math.random) {
  const limit = config.FINDS_MIN + Math.floor(random() * (config.FINDS_MAX - config.FINDS_MIN + 1));
  preferences = preferences.map(souvenirCategory);
  const surprise = preferences.includes("surprise");
  const points = legs.flatMap((leg) => leg.path?.length ? leg.path : leg.stops.map((stop) => [stop.lat, stop.lon]));
  // The radius in degrees, with some room to spare.
  const reachLat = (config.FINDS_RADIUS_M * 1.2) / 111000;
  const reachLon = reachLat / Math.cos((48.14 * Math.PI) / 180);
  const reachable = candidates
    .map((s) => ({ ...s, category: souvenirCategory(s.category) }))
    .filter((s) => Number.isFinite(s.lat) && Number.isFinite(s.lon) && (surprise || preferences.includes(s.category)))
    // Working out when the message passes something is slow, so first drop
    // everything that is nowhere near any stretch of the route.
    .filter((s) => points.some((p, i) => {
      const q = points[i + 1] ?? p;
      return s.lat > Math.min(p[0], q[0]) - reachLat && s.lat < Math.max(p[0], q[0]) + reachLat &&
        s.lon > Math.min(p[1], q[1]) - reachLon && s.lon < Math.max(p[1], q[1]) + reachLon;
    }))
    .map((souvenir) => {
      const pass = passPoint(legs, [souvenir.lat, souvenir.lon]);
      const state = stateAt(legs, pass.t);
      const stops = legs.flatMap((leg) => leg.stops);
      const closest = stops.reduce((best, stop) => {
        const distance = haversineM([stop.lat, stop.lon], [souvenir.lat, souvenir.lon]);
        return !best || distance < best.distance ? { name: stop.name, distance } : best;
      }, null);
      return {
        souvenir,
        pass,
        // A small random variation gives repeated journeys different keepsakes.
        score: pass.distanceM + random() * 200 - (state.status === "waiting" ? 100 : 0),
        discovery: { kind: state.status === "waiting" ? "waiting" : "passing", stopName: closest?.name || state.at },
      };
    })
    .filter(({ pass }) => pass.distanceM <= config.FINDS_RADIUS_M);
  // Where several finds crowd together, one of them is kept at random.
  const apart = [];
  for (const candidate of shuffled(reachable, random)) {
    const here = [candidate.souvenir.lat, candidate.souvenir.lon];
    if (!apart.some((kept) => haversineM([kept.souvenir.lat, kept.souvenir.lon], here) < config.FINDS_APART_M)) apart.push(candidate);
  }
  const near = apart
    .sort((a, b) => Number(Boolean(b.souvenir.photo)) - Number(Boolean(a.souvenir.photo)) || a.score - b.score);

  // Try different themes first, then fill the random target from nearby finds.
  const themes = shuffled([...new Set(near.map(({ souvenir }) => souvenir.category))], random);
  const chosen = [];
  const add = (candidate) => {
    if (!candidate || chosen.length >= limit) return;
    if (chosen.some((c) => c.souvenir.venue === candidate.souvenir.venue || c.souvenir.id === candidate.souvenir.id)) return;
    chosen.push(candidate);
  };
  for (const theme of themes) add(near.find((c) => c.souvenir.category === theme));
  for (const candidate of near) add(candidate);
  return chosen.sort((a, b) => a.pass.t - b.pass.t).map(({ souvenir, discovery }) => ({ ...souvenir, discovery }));
}

export function souvenirsAlong(legs, now, preferences, { exclude = [] } = {}) {
  const today = dayFormat.format(new Date(now));
  const time = timeFormat.format(new Date(now));
  const events = eventsOn(now)
    // Don't recommend an event whose known end time today has already passed.
    .filter((event) => !event.endTime || event.endTime > time || (event.until && event.until > today))
    .map(eventSouvenir);
  // A market counts only while it is open, a seasonal one only in season.
  const places = catalogue().filter((souvenir) => availableAt(souvenir, now));
  const candidates = [...events, ...places].filter((candidate) => !exclude.some((known) =>
    // Many records share one source page, so a link identifies something
    // only when there is no id to go by.
    (candidate.id && known.id ? candidate.id === known.id : candidate.url && candidate.url === known.url) ||
    candidate.name === known.name || candidate.venue === known.venue ||
    // Nor something right next to what the message already carries.
    (Number.isFinite(known.lat) && Number.isFinite(known.lon) && haversineM([known.lat, known.lon], [candidate.lat, candidate.lon]) < config.FINDS_APART_M)
  ));
  return chooseSouvenirs(candidates, legs, preferences);
}
