// Recorded MVG responses from fixtures/. Used when the live API is unreachable
// or returns nothing (for example at night, when no trains run).
import fs from "node:fs";
import path from "node:path";
import config from "../config.js";

function load(name) {
  return JSON.parse(fs.readFileSync(path.join(config.FIXTURES_DIR, name), "utf8"));
}

let cache = null;

export function recorded() {
  if (!cache) {
    const routes = load("mvg/routes_hbf_ostbahnhof.json");
    const locations = load("mvg/locations_marienplatz.json");
    // Every station that appears in the recorded data, for offline search.
    const stations = new Map();
    const add = (p, id) => {
      if (id && p.name && !stations.has(id)) {
        stations.set(id, { name: p.name, place: p.place || "München", lat: p.latitude, lon: p.longitude, id, type: "STATION" });
      }
    };
    for (const route of routes) {
      for (const part of route.parts) {
        add(part.from, part.from.stationGlobalId);
        add(part.to, part.to.stationGlobalId);
        for (const stop of part.intermediateStops || []) add(stop, stop.stationGlobalId);
      }
    }
    for (const loc of locations) if (loc.type === "STATION") add(loc, loc.globalId);
    cache = { routes, stations: [...stations.values()] };
  }
  return cache;
}
