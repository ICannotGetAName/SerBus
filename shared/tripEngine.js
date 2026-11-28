// Trip engine: pure functions shared by Backend and Frontend.
// A trip is a list of legs. Given the legs and a point in time, the engine
// answers where the message is, when it will arrive, and whether it has arrived.
//
// Leg shape:
// {
//   kind: "WALK" | "BIKE" | "CAR" | "SBAHN" | "UBAHN" | "TRAM" | "BUS" | "BAHN" | ...,
//   transit: boolean,            // true for vehicles with a timetable (can be delayed)
//   label: "S2", destination: "Ostbahnhof",
//   from: { name, lat, lon, id }, to: { name, lat, lon, id },
//   plannedDep, plannedArr,      // ms since epoch, timetable times
//   depDelayMin, arrDelayMin,    // delay known for departure / arrival
//   holds: [{ start, durationMs }], // extra stops while the leg is under way
//   path: [[lat, lon], ...],
//   stops: [{ name, lat, lon, planned, id }]  // from, intermediate stops, to
// }

const MIN = 60 * 1000;

export const TRANSIT_KINDS = ["SBAHN", "BAHN", "UBAHN", "TRAM", "BUS", "REGIONAL_BUS", "SCHIFF", "RUFTAXI"];

export const FIXED_SPEED_KMH = { WALK: 5, BIKE: 15, CAR: 30 };

// ---------- geometry ----------

// Decodes a Google encoded polyline into [[lat, lon], ...].
export function decodePolyline(str, precision = 5) {
  const factor = Math.pow(10, precision);
  const points = [];
  let index = 0;
  let lat = 0;
  let lon = 0;
  while (index < str.length) {
    for (const which of ["lat", "lon"]) {
      let result = 0;
      let shift = 0;
      let byte;
      do {
        byte = str.charCodeAt(index++) - 63;
        result |= (byte & 0x1f) << shift;
        shift += 5;
      } while (byte >= 0x20 && index < str.length);
      const delta = result & 1 ? ~(result >> 1) : result >> 1;
      if (which === "lat") lat += delta;
      else lon += delta;
    }
    points.push([lat / factor, lon / factor]);
  }
  return points;
}

export function haversineM(a, b) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b[0] - a[0]);
  const dLon = toRad(b[1] - a[1]);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

function cumulative(path) {
  const cum = [0];
  for (let i = 1; i < path.length; i++) {
    cum.push(cum[i - 1] + haversineM(path[i - 1], path[i]));
  }
  return cum;
}

export function pathLengthM(path) {
  const cum = cumulative(path);
  return cum[cum.length - 1] || 0;
}

// Point at a fraction (0..1) of the path length.
export function pointAlong(path, fraction) {
  if (!path || path.length === 0) return null;
  if (path.length === 1) return path[0];
  const cum = cumulative(path);
  const total = cum[cum.length - 1];
  if (total === 0) return path[0];
  const target = Math.min(Math.max(fraction, 0), 1) * total;
  let i = 1;
  while (i < cum.length - 1 && cum[i] < target) i++;
  const segment = cum[i] - cum[i - 1];
  const f = segment === 0 ? 0 : (target - cum[i - 1]) / segment;
  return [
    path[i - 1][0] + (path[i][0] - path[i - 1][0]) * f,
    path[i - 1][1] + (path[i][1] - path[i - 1][1]) * f,
  ];
}

// ---------- building legs ----------

function place(p) {
  return {
    name: p.name || "",
    lat: p.latitude,
    lon: p.longitude,
    id: p.stationGlobalId || null,
  };
}

// Index of the path point closest to `point` within [from, to), and its distance.
function closestIndex(path, point, from = 0, to = path.length) {
  let best = from;
  let bestM = Infinity;
  for (let i = from; i < to; i++) {
    const d = haversineM(path[i], point);
    if (d < bestM) {
      bestM = d;
      best = i;
    }
  }
  return { index: best, distanceM: bestM };
}

// True when the path visits every stop in order without wandering off: it may
// not be much longer than the straight lines from stop to stop.
function followsStops(path, stops) {
  let from = 0;
  for (const stop of stops) {
    const { index, distanceM } = closestIndex(path, [stop.lat, stop.lon], from);
    if (distanceM > 400) return false;
    from = index;
  }
  const direct = pathLengthM(stops.map((s) => [s.lat, s.lon]));
  return pathLengthM(path) <= direct * 1.6 + 300;
}

// The line a vehicle follows between the stops of a leg. The path from the
// MVG API sometimes contains a detour that the vehicle does not make (the
// line leaves, loops through other parts of town and comes back through the
// first station). Such a loop is cut out; if the path still does not follow
// the stops, straight lines from stop to stop are used instead.
export function cleanPath(path, stops) {
  const straight = stops.map((s) => [s.lat, s.lon]);
  if (path.length < 2) return straight;
  if (followsStops(path, stops)) return path;
  const first = straight[0];
  const last = straight[straight.length - 1];
  // Start at the last time the path is at the first stop, end the next time
  // it reaches the last one.
  let start = 0;
  for (let i = 0; i < path.length; i++) if (haversineM(path[i], first) < 150) start = i;
  let end = path.length - 1;
  for (let i = start + 1; i < path.length; i++) {
    if (haversineM(path[i], last) < 150) {
      end = i;
      break;
    }
  }
  const cut = path.slice(start, end + 1);
  return cut.length >= 2 && followsStops(cut, stops) ? cut : straight;
}

// Converts one route from the MVG routes API into legs.
export function legsFromMvgRoute(route) {
  return route.parts.map((part) => {
    const type = part.line?.transportType || "PEDESTRIAN";
    const transit = type !== "PEDESTRIAN";
    const from = place(part.from);
    const to = place(part.to);
    const plannedDep = Date.parse(part.from.plannedDeparture);
    const plannedArr = Date.parse(part.to.plannedDeparture);
    let path = [];
    if (typeof part.pathPolyline === "string" && part.pathPolyline) {
      path = decodePolyline(part.pathPolyline);
    } else if (Array.isArray(part.pathPolyline)) {
      path = part.pathPolyline.map((p) => [p.latitude, p.longitude]);
    }
    const stops = [
      { ...from, planned: plannedDep },
      ...(part.intermediateStops || []).map((s) => ({
        ...place(s),
        planned: Date.parse(s.plannedDeparture),
      })),
      { ...to, planned: plannedArr },
    ];
    path = cleanPath(path, stops);
    return {
      kind: transit ? type : "WALK",
      transit,
      label: transit ? part.line.label : "Walk",
      destination: transit ? part.line.destination || "" : "",
      from,
      to,
      plannedDep,
      plannedArr,
      depDelayMin: transit ? part.from.departureDelayInMinutes || 0 : 0,
      arrDelayMin: transit ? part.to.arrivalDelayInMinutes || 0 : 0,
      holds: [],
      path,
      stops,
    };
  });
}

// One leg travelled at a fixed speed (walking, cycling, driving). Never delayed.
export function fixedSpeedLeg({ kind, from, to, path, distanceM, startMs }) {
  const speed = FIXED_SPEED_KMH[kind];
  if (!speed) throw new Error(`Unknown fixed-speed kind: ${kind}`);
  const usePath = path && path.length >= 2 ? path : [[from.lat, from.lon], [to.lat, to.lon]];
  const dist = distanceM ?? pathLengthM(usePath);
  const durationMs = Math.max((dist / 1000 / speed) * 3600 * 1000, 1000);
  const labels = { WALK: "Walk", BIKE: "Bike", CAR: "Car" };
  return {
    kind,
    transit: false,
    label: labels[kind],
    destination: "",
    from,
    to,
    plannedDep: startMs,
    plannedArr: startMs + durationMs,
    depDelayMin: 0,
    arrDelayMin: 0,
    holds: [],
    path: usePath,
    stops: [
      { ...from, planned: startMs },
      { ...to, planned: startMs + durationMs },
    ],
    distanceM: dist,
  };
}

// Moves a whole trip in time (used to replay recorded data as if it were now).
export function shiftLegs(legs, deltaMs) {
  return legs.map((leg) => ({
    ...leg,
    plannedDep: leg.plannedDep + deltaMs,
    plannedArr: leg.plannedArr + deltaMs,
    holds: leg.holds.map((h) => ({ ...h, start: h.start + deltaMs })),
    stops: leg.stops.map((s) => ({ ...s, planned: s.planned + deltaMs })),
  }));
}

// ---------- timeline ----------

function holdTotal(leg) {
  return leg.holds.reduce((sum, h) => sum + h.durationMs, 0);
}

// Effective departure and arrival of every leg, with delays applied.
// A late leg pushes the following legs back; nothing is re-planned.
// Walking legs after the first one start as soon as the previous leg arrives.
export function timeline(legs, { ignoreDelays = false } = {}) {
  const out = [];
  let prevArr = null;
  legs.forEach((leg, i) => {
    const depDelay = ignoreDelays ? 0 : leg.depDelayMin * MIN;
    const arrDelay = ignoreDelays ? 0 : leg.arrDelayMin * MIN;
    const ownDep = leg.plannedDep + depDelay;
    const ownArr = leg.plannedArr + arrDelay;
    const base = Math.max(ownArr - ownDep, 1000);
    let dep;
    if (i === 0) dep = ownDep;
    else if (!leg.transit) dep = prevArr;
    // The timetable baseline keeps each vehicle at its scheduled time: MVG shifts
    // the walking legs to match a late train, so chaining would count the delay twice.
    else if (ignoreDelays) dep = ownDep;
    else dep = Math.max(ownDep, prevArr);
    const arr = dep + base + (ignoreDelays ? 0 : holdTotal(leg));
    out.push({ dep, arr, base });
    prevArr = arr;
  });
  return out;
}

export function arrivalTime(legs) {
  const tl = timeline(legs);
  return tl[tl.length - 1].arr;
}

export function plannedArrivalTime(legs) {
  const tl = timeline(legs, { ignoreDelays: true });
  return tl[tl.length - 1].arr;
}

export function totalDelayMin(legs) {
  return Math.max(0, Math.round((arrivalTime(legs) - plannedArrivalTime(legs)) / MIN));
}

// Time actually spent moving on a leg at time t (holds do not count).
function movingTime(leg, dep, t) {
  let moved = t - dep;
  for (const h of leg.holds) {
    moved -= Math.min(Math.max(t - h.start, 0), h.durationMs);
  }
  return Math.max(moved, 0);
}

// Wall-clock time at which a leg has been moving for `moving` ms.
function wallTimeForMoving(leg, dep, moving) {
  let wall = dep + moving;
  const holds = [...leg.holds].sort((a, b) => a.start - b.start);
  for (const h of holds) {
    if (h.start <= wall) wall += h.durationMs;
  }
  return wall;
}

function activeHold(leg, t) {
  return leg.holds.find((h) => t >= h.start && t < h.start + h.durationMs) || null;
}

// Maps a fraction of the leg's travel time to a fraction of its path length,
// so the marker is at each stop at that stop's scheduled time.
function timeToPathFraction(leg, timeFraction) {
  const span = leg.plannedArr - leg.plannedDep;
  if (leg.stops.length <= 2 || span <= 0) return timeFraction;
  const cum = cumulative(leg.path);
  const total = cum[cum.length - 1];
  if (total === 0) return timeFraction;
  const keys = [];
  let minIndex = 0;
  leg.stops.forEach((stop, i) => {
    let tf;
    let pf;
    if (i === 0) {
      tf = 0;
      pf = 0;
    } else if (i === leg.stops.length - 1) {
      tf = 1;
      pf = 1;
    } else {
      tf = (stop.planned - leg.plannedDep) / span;
      let best = minIndex;
      let bestDist = Infinity;
      for (let k = minIndex; k < leg.path.length; k++) {
        const d = haversineM(leg.path[k], [stop.lat, stop.lon]);
        if (d < bestDist) {
          bestDist = d;
          best = k;
        }
      }
      minIndex = best;
      pf = cum[best] / total;
    }
    const prev = keys[keys.length - 1];
    if (!prev || (tf > prev.tf && pf >= prev.pf)) keys.push({ tf, pf, stop });
  });
  if (keys[keys.length - 1].tf < 1) keys.push({ tf: 1, pf: 1 });
  for (let i = 1; i < keys.length; i++) {
    if (timeFraction <= keys[i].tf) {
      const a = keys[i - 1];
      const b = keys[i];
      const f = (timeFraction - a.tf) / (b.tf - a.tf);
      return a.pf + (b.pf - a.pf) * f;
    }
  }
  return 1;
}

// ---------- state at a point in time ----------

// Where the message is at time t.
// status: "waiting" (at a stop, before a leg departs), "moving", "held"
// (stopped on the way because of a delay), or "arrived".
export function stateAt(legs, t) {
  const tl = timeline(legs);
  const start = tl[0].dep;
  const end = tl[tl.length - 1].arr;
  const common = {
    eta: end,
    plannedEta: plannedArrivalTime(legs),
    delayMin: totalDelayMin(legs),
    progress: end > start ? Math.min(Math.max((t - start) / (end - start), 0), 1) : 1,
  };
  const last = legs[legs.length - 1];
  if (t >= end) {
    return {
      ...common,
      status: "arrived",
      legIndex: legs.length - 1,
      lat: last.to.lat,
      lon: last.to.lon,
      at: last.to.name,
      nextStop: null,
      label: last.label,
      kind: last.kind,
      progress: 1,
    };
  }
  for (let i = 0; i < legs.length; i++) {
    const leg = legs[i];
    const { dep, arr, base } = tl[i];
    if (t < dep) {
      return {
        ...common,
        status: "waiting",
        legIndex: i,
        lat: leg.from.lat,
        lon: leg.from.lon,
        at: leg.from.name,
        nextStop: leg.to.name,
        label: leg.label,
        kind: leg.kind,
        departsAt: dep,
      };
    }
    if (t < arr) {
      const moved = movingTime(leg, dep, t);
      const timeFraction = Math.min(moved / base, 1);
      const point = pointAlong(leg.path, timeToPathFraction(leg, timeFraction));
      const span = leg.plannedArr - leg.plannedDep;
      let nextStop = leg.to.name;
      let lastStop = leg.from.name;
      for (let k = 1; k < leg.stops.length; k++) {
        const sf = span > 0 ? (leg.stops[k].planned - leg.plannedDep) / span : 1;
        const stopFraction = k === leg.stops.length - 1 ? 1 : Math.min(Math.max(sf, 0), 1);
        if (wallTimeForMoving(leg, dep, stopFraction * base) > t) {
          nextStop = leg.stops[k].name;
          lastStop = leg.stops[k - 1].name;
          break;
        }
      }
      return {
        ...common,
        status: activeHold(leg, t) ? "held" : "moving",
        legIndex: i,
        lat: point[0],
        lon: point[1],
        at: lastStop,
        nextStop,
        label: leg.label,
        kind: leg.kind,
      };
    }
  }
  // Unreachable: t < end guarantees a leg matched above.
  return { ...common, status: "arrived", legIndex: legs.length - 1, lat: last.to.lat, lon: last.to.lon, at: last.to.name, nextStop: null, label: last.label, kind: last.kind };
}

// The moment the trip passes closest to a point, and how close it gets.
// Found by sampling the trip; good to a few seconds on a city trip.
export function passPoint(legs, point, samples = 240) {
  const tl = timeline(legs);
  const start = tl[0].dep;
  const end = tl[tl.length - 1].arr;
  let best = { t: start, distanceM: Infinity };
  for (let i = 0; i <= samples; i++) {
    const t = start + ((end - start) * i) / samples;
    const state = stateAt(legs, t);
    const distanceM = haversineM([state.lat, state.lon], point);
    if (distanceM < best.distanceM) best = { t, distanceM };
  }
  return best;
}

// Keep the travelled part of a leg, ending at a stop or the current position.
function cutLeg(leg, timing, at, to, planned) {
  const moving = movingTime(leg, timing.dep, at);
  const fraction = timeToPathFraction(leg, Math.min(moving / timing.base, 1));
  const distances = cumulative(leg.path);
  const endDistance = distances[distances.length - 1] * fraction;
  const path = leg.path.filter((_, i) => distances[i] < endDistance);
  path.push([to.lat, to.lon]);
  if (path.length < 2) path.unshift([leg.from.lat, leg.from.lon]);
  const holds = leg.holds
    .filter((hold) => hold.start < at)
    .map((hold) => ({ ...hold, durationMs: Math.min(hold.durationMs, at - hold.start) }));
  const held = holds.reduce((sum, hold) => sum + hold.durationMs, 0);
  return {
    ...leg,
    to,
    plannedArr: planned,
    arrDelayMin: (at - planned - held) / MIN,
    holds,
    path,
    stops: [...leg.stops.filter((stop) => stop.planned < planned), { ...to, planned }],
  };
}

// Where a message can leave its old route. Public transport continues to the
// next stop; walking, cycling and driving can turn at their current position.
// Completed legs stay in the itinerary so past positions and souvenirs survive.
export function divertAt(legs, t) {
  if (legs.length === 0) return null;
  const state = stateAt(legs, t);
  if (state.status === "arrived") return null;
  const index = state.legIndex;
  const leg = legs[index];
  const times = timeline(legs);
  const timing = times[index];
  const kept = legs.slice(0, index);
  if (state.status === "waiting") {
    if (index > 0 && t > times[index - 1].arr) {
      // Preserve the time already spent waiting before starting the new route.
      const wait = fixedSpeedLeg({ kind: "WALK", from: leg.from, to: leg.from, distanceM: 0, startMs: times[index - 1].arr });
      wait.label = "Wait";
      wait.plannedArr = Math.max(t, wait.plannedDep + 1000);
      wait.stops[1].planned = wait.plannedArr;
      kept.push(wait);
    }
    return { kept, from: leg.from, at: kept.length ? arrivalTime(kept) : t };
  }
  if (leg.transit) {
    const span = leg.plannedArr - leg.plannedDep;
    for (const stop of leg.stops.slice(1)) {
      const fraction = span > 0 ? (stop.planned - leg.plannedDep) / span : 1;
      const at = wallTimeForMoving(leg, timing.dep, fraction * timing.base);
      if (at < t) continue;
      const from = { name: stop.name, lat: stop.lat, lon: stop.lon, id: stop.id || null };
      kept.push(stop === leg.stops.at(-1) ? leg : cutLeg(leg, timing, at, from, stop.planned));
      return { kept, from, at };
    }
  }
  const from = { name: `Near ${state.at}`, lat: state.lat, lon: state.lon, id: null };
  // There is no travelled segment to retain at the exact departure instant.
  if (t > timing.dep) {
    const fraction = Math.min(movingTime(leg, timing.dep, t) / timing.base, 1);
    const planned = leg.plannedDep + fraction * (leg.plannedArr - leg.plannedDep);
    kept.push(cutLeg(leg, timing, t, from, planned));
  }
  return { kept, from, at: t };
}

// ---------- delays ----------

// Adds a delay at time t. If a transit leg is under way, the vehicle stops
// where it is for that long. Otherwise the next transit leg departs later.
// Returns new legs, or null if no transit leg is left to delay.
export function addDelay(legs, t, minutes) {
  const tl = timeline(legs);
  const durationMs = minutes * MIN;
  for (let i = 0; i < legs.length; i++) {
    const leg = legs[i];
    if (!leg.transit) continue;
    const { dep, arr } = tl[i];
    if (t >= arr) continue;
    const copy = legs.map((l) => ({ ...l, holds: [...l.holds] }));
    if (t >= dep) {
      copy[i].holds.push({ start: t, durationMs });
    } else {
      copy[i].depDelayMin += minutes;
      copy[i].arrDelayMin += minutes;
    }
    return copy;
  }
  return null;
}

// Sets the delay reported by live data for a transit leg that has not left yet.
export function setLiveDelay(legs, legIndex, delayMin) {
  return legs.map((leg, i) => {
    if (i !== legIndex) return leg;
    const change = delayMin - leg.depDelayMin;
    return { ...leg, depDelayMin: delayMin, arrDelayMin: leg.arrDelayMin + change };
  });
}

// ---------- clock ----------

// A clock maps real time to trip time: tripTime = v0 + (real - r0) * scale.
// Real mode is the identity. Demo mode compresses the whole trip into a few seconds.
export const REAL_CLOCK = Object.freeze({ r0: 0, v0: 0, scale: 1 });

export function demoClock(legs, realNow, demoSeconds = 15) {
  const tl = timeline(legs);
  const start = tl[0].dep;
  const end = tl[tl.length - 1].arr;
  const lead = (end - start) * 0.05;
  const v0 = start - lead;
  return { r0: realNow, v0, scale: (end - v0) / (demoSeconds * 1000) };
}

// Speed up the remaining trip while keeping its current virtual time intact.
export function demoClockFrom(legs, t, realNow, demoSeconds = 12) {
  return { r0: realNow, v0: t, scale: Math.max(arrivalTime(legs) - t, 1) / (demoSeconds * 1000) };
}

export function tripTime(clock, realNow) {
  return clock.v0 + (realNow - clock.r0) * clock.scale;
}

// Real time at which the trip reaches the given trip time.
export function realTimeFor(clock, t) {
  return clock.r0 + (t - clock.v0) / clock.scale;
}
