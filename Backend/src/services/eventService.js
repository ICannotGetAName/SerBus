// Events a message can pick up on its way. Reads the snapshot written by
// `npm run fetch-events`; nothing is downloaded while the server is running.
import fs from "node:fs";
import config from "../config.js";
import { passPoint } from "../../../shared/tripEngine.js";

const dayFormat = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" });

// "2026-11-28" for a moment in time, in Munich.
function munichDay(ms) {
  return dayFormat.format(new Date(ms));
}

let cache = null;
let cachedVersion = null;

function snapshot() {
  try {
    const stat = fs.statSync(config.EVENTS_FILE);
    const version = `${stat.mtimeMs}:${stat.size}`;
    if (!cache || cachedVersion !== version) {
      cache = JSON.parse(fs.readFileSync(config.EVENTS_FILE, "utf8")).events || [];
      cachedVersion = version;
    }
  } catch {
    return cache || [];
  }
  return cache;
}

// Used only to update presentation for already-collected souvenirs; dates,
// itinerary, selected items and collection progress remain stored on a message.
export function eventByUrl(url) {
  return snapshot().find((event) => event.url === url) || null;
}

// Events that take place on the given day, without duplicates.
export function eventsOn(ms) {
  const day = munichDay(ms);
  const seen = new Set();
  return snapshot().filter((e) => {
    const current = e.date === day || (e.date && e.until && e.date <= day && e.until >= day);
    const key = `${e.name}|${e.venue}`;
    if (!current || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// Up to FINDS_MAX events close to the route, one per venue, in the order the
// message passes them.
export function findsAlong(legs, now) {
  const near = eventsOn(now)
    .map((event) => ({ event, pass: passPoint(legs, [event.lat, event.lon]) }))
    .filter(({ pass }) => pass.distanceM <= config.FINDS_RADIUS_M)
    .sort((a, b) => a.pass.distanceM - b.pass.distanceM);
  const chosen = [];
  for (const candidate of near) {
    if (chosen.length >= config.FINDS_MAX) break;
    if (chosen.some((c) => c.event.venue === candidate.event.venue)) continue;
    chosen.push(candidate);
  }
  return chosen
    .sort((a, b) => a.pass.t - b.pass.t)
    .map(({ event }) => ({
      name: event.name,
      venue: event.venue,
      url: event.url,
      startTime: event.startTime,
      endTime: event.endTime,
      lat: event.lat,
      lon: event.lon,
    }));
}
