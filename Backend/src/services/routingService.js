// Paths for walking, cycling and driving from the OSRM instance behind
// openstreetmap.org. Only the path and distance are used; speed is fixed.
import config from "../config.js";
import { getJson } from "./http.js";
import { haversineM } from "../../../shared/tripEngine.js";

const PROFILE = { WALK: "routed-foot", BIKE: "routed-bike", CAR: "routed-car" };

// Returns { path: [[lat, lon], ...], distanceM, recorded }.
// Falls back to a straight line when the service is unreachable.
export async function planPath({ origin, destination, kind }) {
  try {
    const url =
      `${config.OSRM_BASE}/${PROFILE[kind]}/route/v1/driving/` +
      `${origin.lon},${origin.lat};${destination.lon},${destination.lat}` +
      `?overview=full&geometries=geojson`;
    const data = await getJson(url);
    const route = data.routes?.[0];
    if (data.code !== "Ok" || !route) throw new Error("no route");
    return {
      path: route.geometry.coordinates.map(([lon, lat]) => [lat, lon]),
      distanceM: route.distance,
      recorded: false,
    };
  } catch {
    const path = [
      [origin.lat, origin.lon],
      [destination.lat, destination.lon],
    ];
    // Streets are longer than the straight line; 1.3 is a common rule of thumb.
    return { path, distanceM: haversineM(path[0], path[1]) * 1.3, recorded: true };
  }
}
