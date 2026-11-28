// Downloads what a message can bring back from the City of Munich's open
// data (sights, parks, markets, Christmas markets, street-name stories) and
// saves a snapshot to fixtures/city_munich.json. The server only ever reads
// the snapshot. Run before a demo: `npm run fetch-city`.
import fs from "node:fs";
import config from "./config.js";
import { SOURCES, parseCsv, poiSouvenir, marketSouvenir, christmasSouvenir, streetSouvenir } from "./services/cityData.js";
import { fetchSportsVenues } from "./services/sportsVenues.js";

async function get(url, as = "json") {
  const response = await fetch(url, { signal: AbortSignal.timeout(60000), headers: { "User-Agent": "hackathon-demo/1.0" } });
  if (!response.ok) throw new Error(`${response.status} for ${url}`);
  return as === "json" ? response.json() : response.text();
}

// The tourist points of interest are a CSV file whose address is listed in
// the catalogue entry, so a new upload is found without changing this script.
async function pois() {
  const entry = await get(SOURCES.poi.api);
  const file = entry.result.resources.find((r) => String(r.format).toUpperCase() === "CSV");
  if (!file) throw new Error("The points of interest dataset has no CSV file");
  return parseCsv(await get(file.url, "text")).map((row) => poiSouvenir(row));
}

const features = async (key, convert) => (await get(SOURCES[key].api)).features.map(convert);

const jobs = {
  poi: pois,
  markets: () => features("markets", marketSouvenir),
  christmas: () => features("christmas", christmasSouvenir),
  streets: () => features("streets", streetSouvenir),
  venues: (previous) => fetchSportsVenues(previous),
};

async function main() {
  let previous = [];
  let previousSources = [];
  try {
    const snapshot = JSON.parse(fs.readFileSync(config.SOUVENIRS_FILE, "utf8"));
    previous = snapshot.souvenirs || [];
    previousSources = snapshot.sources || [];
  } catch {
    // No snapshot yet.
  }
  const souvenirs = [];
  const sources = [];
  const requested = process.argv.find((arg) => arg.startsWith("--only="));
  const selected = new Set(requested ? requested.slice(7).split(",") : Object.keys(jobs));
  if ([...selected].some((key) => !Object.hasOwn(jobs, key))) throw new Error("Unknown --only source; choose poi, markets, christmas, streets or venues");
  for (const [key, job] of Object.entries(jobs)) {
    const source = SOURCES[key];
    const prefix = { poi: "poi-", markets: "market-", christmas: "xmas-", streets: "street-", venues: "venue-" }[key];
    if (!selected.has(key)) {
      const kept = previous.filter((s) => String(s.id).startsWith(prefix));
      souvenirs.push(...kept);
      if (kept.length) sources.push(previousSources.find((s) => s.key === key) || { key, title: source.title, page: source.page, licence: source.licence, used: kept.length });
      continue;
    }
    try {
      const all = await job(previous);
      const usable = all.filter(Boolean).map((place) => {
        const old = previous.find((known) => known.id === place.id && known.name === place.name && known.lat === place.lat && known.lon === place.lon);
        // Refresh publisher fields while retaining photo caches and key order.
        return old ? { ...old, ...place } : place;
      });
      souvenirs.push(...usable);
      sources.push({ key, title: source.title, page: source.page, ...(source.pages ? { pages: source.pages } : {}), licence: source.licence, records: all.length, used: usable.length });
      console.log(`${source.title}: ${usable.length} of ${all.length} records used`);
    } catch (error) {
      // One source being down should not throw away what the others gave,
      // nor what an earlier run saved for this one.
      const kept = previous.filter((s) => String(s.id).startsWith(prefix));
      souvenirs.push(...kept);
      sources.push({ key, title: source.title, page: source.page, licence: source.licence, error: error.message, keptFromBefore: kept.length });
      console.error(`${source.title}: failed (${error.message}); kept ${kept.length} from the last snapshot`);
    }
  }
  if (souvenirs.length === 0) throw new Error("Nothing could be downloaded; the snapshot was left as it was");
  const snapshot = { fetchedAt: new Date().toISOString(), sources, souvenirs };
  fs.writeFileSync(config.SOUVENIRS_FILE, JSON.stringify(snapshot, null, 1) + "\n");
  const count = (category) => souvenirs.filter((s) => s.category === category).length;
  console.log(`Saved ${souvenirs.length} to ${config.SOUVENIRS_FILE}: history ${count("history")}, nature ${count("nature")}, food ${count("food")}, activities ${count("together")}`);
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
