// Downloads today's events from muenchen.de, finds coordinates for their
// venues through the MVG place search, and saves a snapshot to
// fixtures/events_muenchen.json. The server only ever reads the snapshot.
// Run on the day of a demo: `npm run fetch-events`.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import config from "./config.js";
import { getJson } from "./services/http.js";
import { enrichEvents } from "./services/eventDetails.js";

const PAGE = "https://www.muenchen.de/veranstaltungen/event/heute";
const SITE = "https://www.muenchen.de";
const STOP_WORDS = new Set(["in", "münchen", "am", "im", "an", "der", "die", "das", "und", "ek", "e", "k", "v"]);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function decode(text) {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/\s+/g, " ")
    .trim();
}

// "28.11.2026 - 09:00:00" -> { date: "2026-11-28", time: "09:00" }
function parseDayTime(text) {
  const m = /(\d\d)\.(\d\d)\.(\d{4}) - (\d\d:\d\d)/.exec(text || "");
  return m ? { date: `${m[3]}-${m[2]}-${m[1]}`, time: m[4] } : null;
}

export function parseEvents(html) {
  const events = [];
  for (const block of html.split('itemtype="https://schema.org/Event"').slice(1)) {
    const link = /itemprop="url" href="([^"]+)"[^>]*>\s*<span>([\s\S]*?)<\/span>/.exec(block);
    const venue = /itemprop="location">[\s\S]*?<\/svg>([\s\S]*?)<\/p>/.exec(block);
    if (!link || !venue) continue;
    const times = [...block.matchAll(/<time datetime="(\d\d\.\d\d\.\d{4} - [\d:]+)"/g)].map((m) => parseDayTime(m[1]));
    const until = /itemprop="endDate" datetime="(\d{4}-\d\d-\d\d)/.exec(block);
    events.push({
      name: decode(link[2]),
      url: SITE + link[1],
      venue: decode(venue[1]),
      date: times[0]?.date ?? null,
      startTime: times[0]?.time ?? null,
      endTime: times[1]?.time ?? null,
      until: until ? until[1] : null,
    });
  }
  return events;
}

function tokens(text) {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .split(" ")
    .filter((t) => t && !STOP_WORDS.has(t));
}

// Accepts a search result only if it is in Munich and its name and the venue
// name agree (one contains all words of the other), to avoid wrong matches.
export function matchVenue(venue, results) {
  const want = tokens(venue);
  if (want.length === 0) return null;
  for (const r of results) {
    if (r.place !== "München" || !r.name) continue;
    const got = tokens(r.name);
    if (got.length === 0) continue;
    if (want.every((t) => got.includes(t)) || got.every((t) => want.includes(t))) return r;
  }
  return null;
}

async function main() {
  if (process.argv.includes("--enrich-only")) {
    const snapshot = JSON.parse(fs.readFileSync(config.EVENTS_FILE, "utf8"));
    snapshot.events = await enrichEvents(snapshot.events || []);
    snapshot.detailsUpdatedAt = new Date().toISOString();
    fs.writeFileSync(config.EVENTS_FILE, JSON.stringify(snapshot, null, 1) + "\n");
    console.log(`Updated official event details: ${snapshot.events.filter((e) => e.description).length}/${snapshot.events.length} descriptions. Saved to ${config.EVENTS_FILE}`);
    return;
  }
  const res = await fetch(PAGE, {
    headers: { "User-Agent": config.HTTP_USER_AGENT },
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error(`${res.status} from muenchen.de`);
  const events = parseEvents(await res.text());
  if (events.length === 0) throw new Error("No events found; the page layout may have changed");

  const coords = new Map();
  for (const venue of new Set(events.map((e) => e.venue))) {
    try {
      const results = await getJson(`${config.MVG_BASE}/locations?query=${encodeURIComponent(venue)}`);
      const match = matchVenue(venue, results);
      if (match) coords.set(venue, { lat: match.latitude, lon: match.longitude, matchedPlace: match.name });
    } catch {
      // A venue without coordinates is simply left out.
    }
    await sleep(200);
  }

  const located = await enrichEvents(events.filter((e) => coords.has(e.venue)).map((e) => ({ ...e, ...coords.get(e.venue) })));
  const file = path.join(config.FIXTURES_DIR, "events_muenchen.json");
  fs.writeFileSync(
    file,
    JSON.stringify({ fetchedAt: new Date().toISOString(), source: PAGE, events: located }, null, 1)
  );
  console.log(`${events.length} events found, ${located.length} with coordinates (${coords.size} venues). Saved to ${file}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
}
