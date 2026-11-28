// Access to the unofficial MVG API: station search, route planning, live delays.
import config from "../config.js";
import { getJson } from "./http.js";
import { recorded } from "./recordedData.js";
import { legsFromMvgRoute, shiftLegs, timeline, arrivalTime } from "../../../shared/tripEngine.js";

// The two public transport choices from the requirements, and the MVG
// transport types each one may use.
export const TRANSIT_GROUPS = {
  TRANSIT: ["UBAHN", "TRAM", "BUS", "REGIONAL_BUS"],
  TRAIN: ["SBAHN", "BAHN"],
};

function toLocation(loc) {
  return {
    name: loc.name,
    place: loc.place || "",
    lat: loc.latitude,
    lon: loc.longitude,
    id: loc.globalId || null,
    type: loc.type,
  };
}

// Stations and addresses matching a search text.
export async function searchLocations(query) {
  try {
    const data = await getJson(`${config.MVG_BASE}/locations?query=${encodeURIComponent(query)}`);
    const results = data
      .filter((l) => Number.isFinite(l.latitude) && Number.isFinite(l.longitude) && l.name)
      .map(toLocation);
    return { results: results.slice(0, 12), recorded: false };
  } catch {
    const q = query.toLowerCase();
    const results = recorded().stations.filter((s) => s.name.toLowerCase().includes(q));
    return { results: results.slice(0, 12), recorded: true };
  }
}

// Name of the closest stop within walking distance, to describe a position
// in words. Null when there is none or the service cannot be reached.
export async function nearestStation(lat, lon) {
  try {
    const data = await getJson(`${config.MVG_BASE}/stations/nearby?latitude=${lat}&longitude=${lon}`);
    const station = data.find((s) => s.name && s.distanceInMeters <= 1500);
    return station ? station.name : null;
  } catch {
    return null;
  }
}

function endpointParams(prefix, p) {
  if (p.id) return `${prefix}StationGlobalId=${encodeURIComponent(p.id)}`;
  return `${prefix}Latitude=${p.lat}&${prefix}Longitude=${p.lon}`;
}

function usable(route, types) {
  const transitParts = route.parts.filter((p) => p.line?.transportType !== "PEDESTRIAN");
  return (
    transitParts.length > 0 &&
    transitParts.every((p) => types.includes(p.line.transportType) && !p.isCancelled)
  );
}

async function fetchRoutes(origin, destination, types, now) {
  const url =
    `${config.MVG_BASE}/routes?${endpointParams("origin", origin)}` +
    `&${endpointParams("destination", destination)}` +
    `&routingDateTime=${new Date(now).toISOString()}&routingDateTimeIsArrival=false` +
    `&transportTypes=${types.join(",")}`;
  const routes = await getJson(url);
  return Array.isArray(routes) ? routes : [];
}

const ALL_TYPES = Object.values(TRANSIT_GROUPS).flat();

// The lines a route uses, to tell two routes apart.
function signature(route) {
  return route.parts.map((p) => p.line?.label || "walk").join(">");
}

// Public transport connections to choose from, like a route planner shows
// them: up to `limit` different ones, earliest arrival first.
// Returns { routes: [legs, ...], recorded }. When the MVG API cannot be
// reached, recorded routes are replayed instead. An empty list means the API
// answered but knows no connection.
export async function transitOptions({ origin, destination, now, limit = 4 }) {
  let found;
  let isRecorded = false;
  try {
    found = await fetchRoutes(origin, destination, ALL_TYPES, now);
  } catch {
    found = recorded().routes;
    isRecorded = true;
  }
  const seen = new Set();
  let routes = [];
  for (const route of found) {
    if (!usable(route, ALL_TYPES) || seen.has(signature(route))) continue;
    seen.add(signature(route));
    routes.push(legsFromMvgRoute(route));
  }
  if (isRecorded && routes.length > 0) {
    // Replay the recording as if its first connection left two minutes from now.
    const first = Math.min(...routes.map((legs) => timeline(legs)[0].dep));
    routes = routes.map((legs) => shiftLegs(legs, now + 2 * 60000 - first));
  }
  for (const legs of routes) {
    // Routes between coordinates use placeholder names for the two ends.
    legs[0].from.name = origin.name;
    legs[0].stops[0].name = origin.name;
    const last = legs[legs.length - 1];
    last.to.name = destination.name;
    last.stops[last.stops.length - 1].name = destination.name;
  }
  routes.sort((a, b) => arrivalTime(a) - arrivalTime(b));
  return { routes: routes.slice(0, limit), recorded: isRecorded };
}

// A recorded route, shifted so its first leg departs at `firstDeparture`.
export function recordedLegs(group, firstDeparture) {
  const types = TRANSIT_GROUPS[group];
  const route = recorded().routes.find((r) => usable(r, types));
  const legs = legsFromMvgRoute(route);
  return shiftLegs(legs, firstDeparture - timeline(legs)[0].dep);
}

// Current delay (minutes) of the vehicle a leg uses, read from the departure
// board of the leg's first station. Returns null when there is no live value.
export async function liveDelay(leg) {
  if (!leg.from.id) return null;
  try {
    const url =
      `${config.MVG_BASE}/departures?globalId=${encodeURIComponent(leg.from.id)}` +
      `&limit=80&transportTypes=${leg.kind}`;
    const departures = await getJson(url);
    const match = departures.find(
      (d) => d.label === leg.label && d.plannedDepartureTime === leg.plannedDep
    );
    if (!match || !match.realtime || match.delayInMinutes == null) return null;
    return match.delayInMinutes;
  } catch {
    return null;
  }
}
