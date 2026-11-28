import User from "../models/User.js";
import { nearestStation } from "../services/mvgService.js";

export function me(req, res) {
  res.json({ user: req.user });
}

// Everyone who has registered; the client uses this as the contact list.
// Other people's positions are not included, only whether they have one.
export function listUsers(req, res) {
  res.json({
    users: User.all().map((u) => ({ id: u.id, username: u.username, hasLocation: Boolean(u.location) })),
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
// null to stop sharing it), home (the address to use instead, or null).
export async function updateMe(req, res) {
  const { hasTicket, gps, home } = req.body ?? {};
  if (hasTicket === undefined && gps === undefined && home === undefined) {
    return res.status(400).json({ message: "Nothing to change" });
  }
  if (hasTicket !== undefined && typeof hasTicket !== "boolean") {
    return res.status(400).json({ message: "hasTicket must be true or false" });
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
  if (gps !== undefined) User.setGps(req.user.id, nextGps);
  if (home !== undefined) User.setHome(req.user.id, nextHome);
  res.json({ user: User.findById(req.user.id) });
}
