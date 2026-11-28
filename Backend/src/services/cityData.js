// Turns the City of Munich's open data into things a message can bring back.
// Pure functions: `npm run fetch-city` downloads the records and saves the
// result; the server only ever reads that snapshot.

import { tourismPhoto } from "./placePhotos.js";
import { SPORTS_VENUE_SOURCES } from "./sportsVenues.js";

const OPEN_DATA = "https://opendata.muenchen.de/dataset/";
const GEO = "https://geoportal.muenchen.de/geoserver/gsm_wfs/ows?service=WFS&version=1.0.0&request=GetFeature&outputFormat=application/json&srsName=EPSG:4326&typeName=gsm_wfs:";

// Where each kind of record comes from, and under which licence.
export const SOURCES = {
  venues: {
    title: "Sports venues · Official city and operator pages",
    page: "https://www.muenchen.de/veranstaltungen/veranstaltungsorte",
    pages: SPORTS_VENUE_SOURCES.map((source) => source.page),
    licence: "Publisher terms · see individual source pages",
    label: "Official city / venue operator",
  },
  poi: {
    title: "Touristische Points of Interests (POI) München",
    page: `${OPEN_DATA}touristische-points-of-interests-poi-muenchen`,
    api: "https://opendata.muenchen.de/api/3/action/package_show?id=touristische-points-of-interests-poi-muenchen",
    licence: "CC0 1.0",
    label: "einfach-muenchen.de · City of Munich open data",
  },
  markets: {
    title: "Märkte der Landeshauptstadt München",
    page: `${OPEN_DATA}maerkte`,
    api: `${GEO}maerkte`,
    licence: "dl-de/by-2-0",
    label: "City of Munich open data · Markets",
  },
  christmas: {
    title: "Weihnachtsmärkte München",
    page: `${OPEN_DATA}weihnachtsmaerkte-muenchen`,
    api: `${GEO}weihnachtsmaerkte_2026_en`,
    licence: "CC BY 4.0",
    label: "City of Munich open data · Christmas markets",
  },
  streets: {
    title: "Informationen zu Straßennamen",
    page: `${OPEN_DATA}erlaeuterung_strassennamen`,
    api: `${GEO}erlaeuterung_strassennamen`,
    licence: "dl-de/by-2-0",
    label: "City of Munich open data · Street names",
  },
};

// A CSV file as a list of objects keyed by the header row. Handles quoted
// fields with commas, doubled quotes and line breaks inside them.
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  const source = text.replace(/^﻿/, "");
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (quoted) {
      if (c === '"' && source[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && source[i + 1] === "\n") i++;
      row.push(field);
      field = "";
      if (row.some((value) => value !== "")) rows.push(row);
      row = [];
    } else field += c;
  }
  if (field !== "" || row.length) { row.push(field); rows.push(row); }
  const [header, ...body] = rows;
  if (!header) return [];
  return body.map((values) => Object.fromEntries(header.map((key, index) => [key, values[index] ?? ""])));
}

const clean = (value) => String(value ?? "").replace(/\s+/g, " ").trim();
const number = (value) => (value === "" || value == null ? NaN : Number(value));

// The dataset also lists day trips (Salzburg, the Zugspitze): keep the city.
const inMunich = (lat, lon) => lat > 48.0 && lat < 48.3 && lon > 11.3 && lon < 11.8;

// The tourism portal's own categories, sorted into ours. Anything not listed
// (festivals, general sports, shopping, tourist offices) is left out. Allianz
// Arena is also a tourism landmark and is admitted separately below.
const POI_THEMES = [
  [/^(Ausstellung & Führungen|Bauwerk & Denkmäler|Kirchen & Klöster|Burgen & Schlösser|Literatur|Tradition & Brauchtum|schöne Plätze|Aufführungen)/, "history"],
  [/^(Natur|Sonstige Natur-Sehenswürdigkeiten|Natur- & Nationalparks|Aussichtspunkte|Gewässer)/, "nature"],
  [/^(Kulinarik|Märkte)/, "food"],
];

// One row of the tourist points of interest, or null when it is not usable.
export function poiSouvenir(row, year = new Date().getFullYear()) {
  const name = clean(row.name);
  const type = clean(row.bayernCloudType);
  const category = /^Sport(?:::|$)/.test(type) && /^Allianz Arena$/i.test(name)
    ? "history" : POI_THEMES.find(([pattern]) => pattern.test(type))?.[1];
  const lat = number(row["geo-latitude"]);
  const lon = number(row["geo-longitude"]);
  if (!name || !category || !inMunich(lat, lon)) return null;
  // The portal marks closed places itself, and its Christmas markets come
  // from their own dataset, which knows the dates.
  if (/^aktuell geschlossen/i.test(clean(row.description)) || /christkindl|weihnacht|christmas/i.test(name)) return null;
  // "Landesgartenschau 2024": something that was on in an earlier year.
  const mentioned = [...`${name} ${clean(row.description).slice(0, 160)}`.matchAll(/\b(20\d\d)\b/g)].map((m) => Number(m[1]));
  if (/\b20\d\d\b/.test(name) && mentioned.every((y) => y < year)) return null;
  return {
    id: `poi-${clean(row["@id"])}`,
    category,
    kind: "place",
    name,
    venue: name,
    type,
    description: clean(row.description) || null,
    url: /^https?:\/\//.test(clean(row.url)) ? clean(row.url) : SOURCES.poi.page,
    sourceLabel: SOURCES.poi.label,
    ...(tourismPhoto(row) ? { photo: tourismPhoto(row) } : {}),
    lat,
    lon,
  };
}

const DAYS = { Montag: 1, Dienstag: 2, Mittwoch: 3, Donnerstag: 4, Freitag: 5, Samstag: 6, Sonntag: 7 };
const DAY_NAMES = ["", "Mondays", "Tuesdays", "Wednesdays", "Thursdays", "Fridays", "Saturdays", "Sundays"];
const hhmm = (value) => value.padStart(5, "0");

// "Freitag, 10:00 - 18:00 und Samstag, 7:00 - 13:00" as opening hours.
export function parseHours(text) {
  const pattern = /(Montag|Dienstag|Mittwoch|Donnerstag|Freitag|Samstag|Sonntag)\s*,?\s*(\d{1,2}:\d{2})\s*[-–]\s*(\d{1,2}:\d{2})/g;
  return [...String(text ?? "").matchAll(pattern)].map((m) => ({ day: DAYS[m[1]], from: hhmm(m[2]), to: hhmm(m[3]) }));
}

const MARKET_KINDS = { Wochenmarkt: "Weekly market", Bauernmarkt: "Farmers' market", "Ständiger Markt": "Permanent market" };

function point(feature) {
  const [lon, lat] = feature.geometry?.coordinates ?? [];
  return { lat: Number(lat), lon: Number(lon) };
}

// One market. Wholesale markets are not for visitors, and a weekly market
// without stated hours (one that has not opened yet) cannot be recommended.
export function marketSouvenir(feature) {
  const p = feature.properties ?? {};
  const kind = MARKET_KINDS[p.rubrik];
  const { lat, lon } = point(feature);
  if (!kind || !Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  const [title, ...rest] = String(p.inhalt ?? "").split(/,?\s*Öffnungszeiten:/);
  const hours = parseHours(rest.join(" "));
  const permanent = p.rubrik === "Ständiger Markt";
  if (!permanent && hours.length === 0) return null;
  const name = clean(title);
  const when = hours.map((h) => `${DAY_NAMES[h.day]} ${h.from}–${h.to}`).join(" and ");
  const address = clean(p.adresse);
  return {
    id: `market-${feature.id}`,
    category: "food",
    kind: "place",
    name,
    venue: address || name,
    address: address || null,
    description: [kind, when, address].filter(Boolean).join(" · "),
    ...(hours.length ? { hours } : {}),
    url: /^https?:\/\//.test(clean(p.link)) ? clean(p.link) : SOURCES.markets.page,
    sourceLabel: SOURCES.markets.label,
    lat,
    lon,
  };
}

// One Christmas market, with the dates it runs. Those with food and drink in
// their description count as Food & Beverage, the rest as activities.
export function christmasSouvenir(feature) {
  const p = feature.properties ?? {};
  const { lat, lon } = point(feature);
  const name = clean(p.marktname);
  if (!name || !Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  const description = clean(p.beschreibung);
  const food = /culinar|mulled|food|drink|feuerzangenbowle|gastronom|punch|treats/i.test(description);
  const dates = /^\d{4}-\d{2}-\d{2}$/;
  return {
    id: `xmas-${feature.id}`,
    category: food ? "food" : "together",
    kind: "place",
    name,
    venue: clean(p.adress) || name,
    address: clean(p.adress) || null,
    district: clean(p.stadtbezirk) || null,
    description: [description, clean(p.date)].filter(Boolean).join(" ") || null,
    ...(dates.test(p.startdate ?? "") && dates.test(p.enddate ?? "") ? { season: { from: p.startdate, to: p.enddate } } : {}),
    url: /^https?:\/\//.test(clean(p.website)) ? clean(p.website) : SOURCES.christmas.page,
    sourceLabel: SOURCES.christmas.label,
    lat,
    lon,
  };
}

// Cuts a text at the end of a sentence, so it fits a card.
function shorten(text, limit = 320) {
  if (text.length <= limit) return text;
  const cut = text.slice(0, limit);
  const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("; "));
  return end > limit / 2 ? cut.slice(0, end + 1) : `${cut.slice(0, cut.lastIndexOf(" "))} …`;
}

// A street whose name the city has explained: who or what it is named after.
export function streetSouvenir(feature) {
  const p = feature.properties ?? {};
  const { lat, lon } = point(feature);
  const name = clean(p.strassenname);
  const story = clean(p.namenserlaeuterung);
  if (!name || story.length < 40 || !Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  return {
    id: `street-${feature.id}`,
    category: "history",
    kind: "story",
    name,
    venue: name,
    district: clean(p.sb_name) || null,
    description: shorten(story),
    ...(Number(p.jahr) > 1800 ? { namedIn: Number(p.jahr) } : {}),
    url: SOURCES.streets.page,
    sourceLabel: SOURCES.streets.label,
    lat,
    lon,
  };
}

const dayFormat = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" });
const timeFormat = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Berlin", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const weekdayFormat = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Berlin", weekday: "short" });
const WEEKDAYS = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };

// Whether something can be visited at this moment, in Munich time: inside
// its season if it has one, and inside its opening hours if it has those.
export function availableAt(souvenir, now) {
  const date = new Date(now);
  if (souvenir.season) {
    const today = dayFormat.format(date);
    if (today < souvenir.season.from || today > souvenir.season.to) return false;
  }
  if (souvenir.hours?.length) {
    const day = WEEKDAYS[weekdayFormat.format(date)];
    const time = timeFormat.format(date);
    return souvenir.hours.some((h) => h.day === day && time >= h.from && time < h.to);
  }
  return true;
}
