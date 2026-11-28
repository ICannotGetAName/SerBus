import User from "../models/User.js";
import { nearestStation } from "../services/mvgService.js";
import { chaseAllTo } from "../services/chaseService.js";
import Message from "../models/Message.js";
import { stateAt, tripTime } from "../../../shared/tripEngine.js";
import { ecoSummary, ECO_SOURCE, CAR_G_PER_KM, G_PER_KM } from "../../../shared/eco.js";

export function me(req, res) {
  res.json({ user: req.user });
}

// The carbon this person's messages saved by not going by car: every message
// they sent that has arrived, leg by leg, against the same distance driven.
export function eco(req, res) {
  const now = Date.now();
  const arrived = Message.forUser(req.user.id).filter(
    (m) => m.senderId === req.user.id && stateAt(m.legs, tripTime(m.clock, now)).status === "arrived"
  );
  res.json({
    eco: {
      ...ecoSummary(arrived.map((m) => m.legs)),
      factors: { carGPerKm: CAR_G_PER_KM, gPerKm: G_PER_KM },
      source: ECO_SOURCE,
    },
  });
}

function readCoordinates(value) {
  if (!value || typeof value !== "object") return null;
  const lat = Number(value.lat);
  const lon = Number(value.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  return { lat, lon };
}

// Changes any of: hasTicket (self-declared), gps (the device's position, or
// null to stop sharing it), home (the address to use instead, or null),
// onMap (whether friends see this person on their map).
export async function updateMe(req, res) {
  const { hasTicket, gps, home, onMap } = req.body ?? {};
  if (hasTicket === undefined && gps === undefined && home === undefined && onMap === undefined) {
    return res.status(400).json({ message: "Nothing to change" });
  }
  if (hasTicket !== undefined && typeof hasTicket !== "boolean") {
    return res.status(400).json({ message: "hasTicket must be true or false" });
  }
  if (onMap !== undefined && typeof onMap !== "boolean") {
    return res.status(400).json({ message: "onMap must be true or false" });
  }
  let nextGps = gps;
  if (gps != null) {
    const point = readCoordinates(gps);
    if (!point) return res.status(400).json({ message: "gps needs lat and lon" });
    const station = await nearestStation(point.lat, point.lon);
    nextGps = { ...point, name: station ? `Near ${station}` : "Current location", id: null, at: Date.now() };
  }
  let nextHome = home;
  if (home != null) {
    const point = readCoordinates(home);
    const name = String(home.name ?? "").trim().slice(0, 120);
    if (!point || !name) return res.status(400).json({ message: "Choose an address from the list" });
    nextHome = { ...point, name, id: typeof home.id === "string" ? home.id : null };
  }
  if (hasTicket !== undefined) User.setTicket(req.user.id, hasTicket);
  if (onMap !== undefined) User.setOnMap(req.user.id, onMap);
  if (gps !== undefined) User.setGps(req.user.id, nextGps);
  if (home !== undefined) User.setHome(req.user.id, nextHome);
  // Messages on their way here follow the move.
  if (gps !== undefined || home !== undefined) chaseAllTo(req.user.id, Date.now());
  res.json({ user: User.findById(req.user.id) });
}
