// Turns "from A to B" into the trips a message could take.
import { fixedSpeedLeg } from "../../../shared/tripEngine.js";
import { transitOptions } from "./mvgService.js";
import { planPath } from "./routingService.js";

export const FIXED_MODES = ["WALK", "BIKE", "CAR"];
// Every public transport trip has this mode, whatever mix of lines it uses.
export const TRANSIT_MODE = "TRANSIT";

async function fixedTrip(mode, origin, destination, now) {
  const { path, distanceM, recorded } = await planPath({ origin, destination, kind: mode });
  const from = { name: origin.name, lat: origin.lat, lon: origin.lon, id: origin.id || null };
  const to = { name: destination.name, lat: destination.lat, lon: destination.lon, id: destination.id || null };
  return { mode, legs: [fixedSpeedLeg({ kind: mode, from, to, path, distanceM, startMs: now })], recorded };
}

// Every way to get from origin to destination right now: several public
// transport connections, then on foot, by bike and by car.
// Returns [{ mode, legs, recorded }]; `recorded` marks recorded or simplified data.
export async function tripOptions({ origin, destination, now }) {
  const [transit, ...fixed] = await Promise.all([
    transitOptions({ origin, destination, now }),
    ...FIXED_MODES.map((mode) => fixedTrip(mode, origin, destination, now)),
  ]);
  return [
    ...transit.routes.map((legs) => ({ mode: TRANSIT_MODE, legs, recorded: transit.recorded })),
    ...fixed,
  ];
}
