// A message follows its recipient. When they have moved while it is on its
// way, it changes course: it keeps going to the next place it can leave its
// route (the next stop, or right where it is on foot, by bike or by car) and
// takes a new route from there to where they are now. This repeats for as
// long as they keep moving.
import config from "../config.js";
import User from "../models/User.js";
import Message from "../models/Message.js";
import { transitOptions } from "./mvgService.js";
import { planPath } from "./routingService.js";
import { TRANSIT_MODE } from "./tripService.js";
import { findsAlong } from "./eventService.js";
import { divertAt, demoClockFrom, fixedSpeedLeg, haversineM, passPoint, tripTime } from "../../../shared/tripEngine.js";

const lastCheck = new Map(); // message id -> real time of the last check
const working = new Set(); // message ids being re-routed right now

const coords = (p) => [p.lat, p.lon];

async function legsFrom(origin, destination, mode, startMs) {
  if (haversineM(coords(origin), coords(destination)) < config.MIN_TRIP_M) return [];
  if (mode === TRANSIT_MODE) {
    const { routes } = await transitOptions({ origin, destination, now: startMs, limit: 1 });
    if (routes.length > 0) return routes[0];
  }
  // On foot when there is no connection, otherwise the way it was sent.
  const kind = mode === TRANSIT_MODE ? "WALK" : mode;
  const { path, distanceM } = await planPath({ origin, destination, kind });
  const to = { name: destination.name, lat: destination.lat, lon: destination.lon, id: destination.id || null };
  return [fixedSpeedLeg({ kind, from: origin, to, path, distanceM, startMs })];
}

// Re-routes one message if its recipient is no longer where it is heading.
// `force` skips the wait between checks (used when the recipient just moved).
export async function chase(messageId, now, { force = false } = {}) {
  if (working.has(messageId)) return false;
  const message = Message.findById(messageId);
  if (!message) return false;
  const wait = message.demo ? config.CHASE_CHECK_DEMO_MS : config.CHASE_CHECK_MS;
  if (!force && now - (lastCheck.get(messageId) ?? 0) < wait) return false;
  lastCheck.set(messageId, now);

  const recipient = User.findById(message.recipientId);
  const here = recipient?.location;
  const last = message.legs[message.legs.length - 1];
  const target = message.target ?? { lat: last.to.lat, lon: last.to.lon };
  if (!here || haversineM(coords(target), coords(here)) < config.CHASE_MIN_MOVE_M) return false;

  const t = tripTime(message.clock, now);
  const plan = divertAt(message.legs, t);
  if (!plan) return false; // Already arrived.

  working.add(messageId);
  try {
    const onward = await legsFrom(plan.from, here, message.mode, plan.at);
    // The trip may have been delayed by hand while the route was being planned.
    const fresh = Message.findById(messageId);
    const again = fresh && divertAt(fresh.legs, t);
    if (!again) return false;
    let legs = [...again.kept, ...onward];
    if (legs.length === 0) {
      // Not set off yet, and the recipient has come to where the message is.
      legs = [fixedSpeedLeg({ kind: "WALK", from: again.from, to: { ...again.from, name: here.name }, distanceM: 1, startMs: again.at })];
    }
    // What it already picked up stays; the new stretch can add more.
    let finds = fresh.finds;
    if (finds.length > 0) {
      const kept = finds
        .map((find) => ({ ...find, collectedAt: find.collectedAt ?? passPoint(fresh.legs, coords(find)).t }))
        .filter((find) => find.collectedAt <= t);
      const known = new Set(kept.map((find) => find.name));
      const more = onward.length > 0 ? findsAlong(onward, now).filter((find) => !known.has(find.name)) : [];
      finds = [...kept, ...more].slice(0, config.FINDS_TOTAL_MAX);
    }
    Message.reroute(messageId, {
      legs,
      destName: here.name,
      target: { lat: here.lat, lon: here.lon },
      finds,
      // A demo trip is squeezed into seconds. The new route may include a long
      // wait for the next vehicle, so what is left is squeezed again.
      clock: fresh.demo ? demoClockFrom(legs, t, now, config.DEMO_REROUTE_SECONDS) : fresh.clock,
    });
    return true;
  } finally {
    working.delete(messageId);
  }
}

// Checks every message on its way to this person. Does not wait for the result.
export function chaseAllTo(userId, now) {
  for (const message of Message.toRecipient(userId)) {
    chase(message.id, now, { force: true }).catch(() => {});
  }
}
