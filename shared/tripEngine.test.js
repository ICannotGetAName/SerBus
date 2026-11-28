import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  legsFromMvgRoute,
  fixedSpeedLeg,
  shiftLegs,
  timeline,
  arrivalTime,
  plannedArrivalTime,
  totalDelayMin,
  stateAt,
  addDelay,
  setLiveDelay,
  demoClock,
  demoClockFrom,
  tripTime,
  realTimeFor,
  decodePolyline,
  haversineM,
  pointAlong,
  passPoint,
  cleanPath,
  divertAt,
  pathLengthM,
  REAL_CLOCK,
} from "./tripEngine.js";

const MIN = 60000;
const routes = JSON.parse(
  readFileSync(new URL("../fixtures/mvg/routes_hbf_ostbahnhof.json", import.meta.url), "utf8")
);
const s2 = () => legsFromMvgRoute(routes[0]); // walk + S2, S2 leaves 3 min late
const u5 = () => legsFromMvgRoute(routes[1]); // single U5 leg, no delay

const HBF = { name: "Hbf", lat: 48.1402, lon: 11.561 };
const MARIENPLATZ = { name: "Marienplatz", lat: 48.1372, lon: 11.5755 };

test("a walking diversion keeps the travelled path and turns from the current position", () => {
  const leg = fixedSpeedLeg({ kind: "WALK", from: HBF, to: MARIENPLATZ, distanceM: 1000, startMs: 1000 });
  const t = (leg.plannedDep + leg.plannedArr) / 2;
  const original = stateAt([leg], t);
  const plan = divertAt([leg], t);
  assert.equal(plan.at, t);
  assert.ok(haversineM([plan.from.lat, plan.from.lon], [original.lat, original.lon]) < 1);
  assert.equal(arrivalTime(plan.kept), t);
  const onward = fixedSpeedLeg({ kind: "WALK", from: plan.from, to: { ...MARIENPLATZ, lat: 48.15 }, startMs: plan.at });
  const next = [...plan.kept, onward];
  for (const when of [leg.plannedDep, t / 2, t]) {
    const before = stateAt([leg], when);
    const after = stateAt(next, when);
    assert.ok(haversineM([before.lat, before.lon], [after.lat, after.lon]) < 1);
  }
  assert.equal(divertAt([leg], leg.plannedArr), null);
});

test("a transit diversion waits for the next stop and respects a hold", () => {
  const original = u5();
  const t = original[0].plannedDep + 1000;
  const delayed = addDelay(original, t, 2);
  const plan = divertAt(delayed, t + 30000);
  const stop = original[0].stops[1];
  assert.equal(plan.from.name, stop.name);
  assert.equal(plan.at, stop.planned + 2 * MIN);
  assert.equal(arrivalTime(plan.kept), plan.at);
  assert.equal(stateAt(plan.kept, t + 30000).status, "held");
  const oldPosition = stateAt(delayed, t + 30000);
  const keptPosition = stateAt(plan.kept, t + 30000);
  assert.ok(haversineM([oldPosition.lat, oldPosition.lon], [keptPosition.lat, keptPosition.lon]) < 150);
  assert.equal(delayed[0].to.name, original[0].to.name);
});

test("a diversion during a transfer preserves elapsed waiting time", () => {
  const first = fixedSpeedLeg({ kind: "WALK", from: HBF, to: MARIENPLATZ, distanceM: 100, startMs: 1000 });
  const second = { ...first, transit: true, plannedDep: first.plannedArr + 5 * MIN, plannedArr: first.plannedArr + 10 * MIN,
    from: MARIENPLATZ, to: HBF, path: [[MARIENPLATZ.lat, MARIENPLATZ.lon], [HBF.lat, HBF.lon]] };
  const t = first.plannedArr + MIN;
  const plan = divertAt([first, second], t);
  assert.equal(plan.at, t);
  assert.equal(plan.from.name, MARIENPLATZ.name);
  assert.equal(arrivalTime(plan.kept), t);
  const onward = fixedSpeedLeg({ kind: "WALK", from: plan.from, to: HBF, startMs: t });
  assert.equal(timeline([...plan.kept, onward]).at(-1).dep, t);
});

test("rebasing a demo clock preserves current time and speeds up the remaining trip", () => {
  const legs = u5();
  const t = legs[0].plannedDep + MIN;
  const clock = demoClockFrom(legs, t, 1000000, 12);
  assert.equal(tripTime(clock, 1000000), t);
  assert.ok(Math.abs(realTimeFor(clock, arrivalTime(legs)) - 1012000) < 1);
});

test("decodePolyline decodes the documented example", () => {
  const points = decodePolyline("_p~iF~ps|U_ulLnnqC_mqNvxq`@");
  assert.deepEqual(points, [
    [38.5, -120.2],
    [40.7, -120.95],
    [43.252, -126.453],
  ]);
});

test("MVG route becomes legs with a path near the stations", () => {
  const legs = s2();
  assert.equal(legs.length, 2);
  assert.equal(legs[0].kind, "WALK");
  assert.equal(legs[0].transit, false);
  assert.equal(legs[1].kind, "SBAHN");
  assert.equal(legs[1].label, "S2");
  assert.equal(legs[1].depDelayMin, 3);
  assert.equal(legs[1].arrDelayMin, 2);
  assert.equal(legs[1].stops.length, 6);
  const path = legs[1].path;
  assert.ok(path.length > 50);
  assert.ok(haversineM(path[0], [legs[1].from.lat, legs[1].from.lon]) < 300);
  assert.ok(haversineM(path[path.length - 1], [legs[1].to.lat, legs[1].to.lon]) < 300);
});

test("timeline applies the recorded delay", () => {
  const legs = s2();
  const tl = timeline(legs);
  assert.equal(tl[1].dep, legs[1].plannedDep + 3 * MIN);
  assert.equal(tl[1].arr, legs[1].plannedArr + 2 * MIN);
  assert.equal(arrivalTime(legs), legs[1].plannedArr + 2 * MIN);
  assert.equal(plannedArrivalTime(legs), legs[1].plannedArr);
  assert.equal(totalDelayMin(legs), 2);
});

test("state before departure, on the way, and after arrival", () => {
  const legs = u5();
  const tl = timeline(legs);
  const before = stateAt(legs, tl[0].dep - MIN);
  assert.equal(before.status, "waiting");
  assert.equal(before.at, legs[0].from.name);
  assert.equal(before.lat, legs[0].from.lat);

  const mid = stateAt(legs, (tl[0].dep + tl[0].arr) / 2);
  assert.equal(mid.status, "moving");
  assert.ok(mid.progress > 0.4 && mid.progress < 0.6);
  assert.ok(mid.nextStop);
  const toFrom = haversineM([mid.lat, mid.lon], [legs[0].from.lat, legs[0].from.lon]);
  const toEnd = haversineM([mid.lat, mid.lon], [legs[0].to.lat, legs[0].to.lon]);
  assert.ok(toFrom > 200 && toEnd > 200);

  const after = stateAt(legs, tl[0].arr);
  assert.equal(after.status, "arrived");
  assert.equal(after.at, legs[0].to.name);
  assert.equal(after.progress, 1);
});

test("the marker is at an intermediate stop at that stop's scheduled time", () => {
  const legs = u5();
  const leg = legs[0];
  const stop = leg.stops[2];
  const state = stateAt(legs, stop.planned);
  assert.ok(haversineM([state.lat, state.lon], [stop.lat, stop.lon]) < 150);
});

test("position moves forward monotonically along the trip", () => {
  const legs = s2();
  const tl = timeline(legs);
  const start = tl[0].dep;
  const end = tl[tl.length - 1].arr;
  let lastProgress = -1;
  for (let i = 0; i <= 50; i++) {
    const state = stateAt(legs, start + ((end - start) * i) / 50);
    assert.ok(state.progress >= lastProgress);
    assert.ok(Number.isFinite(state.lat) && Number.isFinite(state.lon));
    lastProgress = state.progress;
  }
});

test("a delay before departure pushes departure and arrival back", () => {
  const legs = u5();
  const tl = timeline(legs);
  const delayed = addDelay(legs, tl[0].dep - MIN, 5);
  assert.equal(arrivalTime(delayed), arrivalTime(legs) + 5 * MIN);
  assert.equal(totalDelayMin(delayed), 5);
  assert.equal(stateAt(delayed, tl[0].dep + MIN).status, "waiting");
  // original legs are untouched
  assert.equal(totalDelayMin(legs), 0);
});

test("a delay on the way stops the vehicle where it is", () => {
  const legs = u5();
  const tl = timeline(legs);
  const t = (tl[0].dep + tl[0].arr) / 2;
  const before = stateAt(legs, t);
  const delayed = addDelay(legs, t, 4);
  const during = stateAt(delayed, t + 2 * MIN);
  assert.equal(during.status, "held");
  assert.ok(haversineM([before.lat, before.lon], [during.lat, during.lon]) < 1);
  assert.equal(arrivalTime(delayed), arrivalTime(legs) + 4 * MIN);
  const resumed = stateAt(delayed, t + 4 * MIN + 30000);
  assert.equal(resumed.status, "moving");
  assert.notEqual(stateAt(delayed, arrivalTime(legs)).status, "arrived");
  assert.equal(stateAt(delayed, arrivalTime(delayed)).status, "arrived");
});

test("a delay on the first leg delays the walk that follows", () => {
  const legs = [...u5()];
  const end = legs[0].plannedArr;
  legs.push(
    fixedSpeedLeg({ kind: "WALK", from: HBF, to: MARIENPLATZ, distanceM: 500, startMs: end })
  );
  const base = arrivalTime(legs);
  const delayed = addDelay(legs, legs[0].plannedDep - MIN, 7);
  assert.equal(arrivalTime(delayed), base + 7 * MIN);
});

test("walking, cycling and driving use fixed speeds and cannot be delayed", () => {
  const start = 1_000_000;
  const walk = fixedSpeedLeg({ kind: "WALK", from: HBF, to: MARIENPLATZ, distanceM: 5000, startMs: start });
  const bike = fixedSpeedLeg({ kind: "BIKE", from: HBF, to: MARIENPLATZ, distanceM: 5000, startMs: start });
  const car = fixedSpeedLeg({ kind: "CAR", from: HBF, to: MARIENPLATZ, distanceM: 5000, startMs: start });
  assert.equal(walk.plannedArr - start, 60 * MIN);
  assert.equal(bike.plannedArr - start, 20 * MIN);
  assert.equal(car.plannedArr - start, 10 * MIN);
  assert.equal(addDelay([walk], start + MIN, 5), null);
  const half = stateAt([walk], start + 30 * MIN);
  assert.equal(half.status, "moving");
  assert.ok(Math.abs(half.progress - 0.5) < 0.01);
});

test("live delay replaces the known delay of a leg", () => {
  const legs = s2();
  const updated = setLiveDelay(legs, 1, 10);
  assert.equal(updated[1].depDelayMin, 10);
  assert.equal(updated[1].arrDelayMin, 9);
  assert.equal(totalDelayMin(updated), 9);
});

test("shiftLegs moves the whole trip without changing its shape", () => {
  const legs = s2();
  const shifted = shiftLegs(legs, 3600000);
  assert.equal(arrivalTime(shifted), arrivalTime(legs) + 3600000);
  assert.equal(totalDelayMin(shifted), totalDelayMin(legs));
});

test("demo clock compresses the trip into the requested seconds", () => {
  const legs = s2();
  const realNow = 5_000_000;
  const clock = demoClock(legs, realNow, 15);
  assert.equal(stateAt(legs, tripTime(clock, realNow)).status, "waiting");
  assert.equal(stateAt(legs, tripTime(clock, realNow + 14000)).status !== "arrived", true);
  assert.equal(stateAt(legs, tripTime(clock, realNow + 15000)).status, "arrived");
  const arrivesReal = realTimeFor(clock, arrivalTime(legs));
  assert.ok(Math.abs(arrivesReal - (realNow + 15000)) < 1);
  assert.equal(tripTime(REAL_CLOCK, 123456), 123456);
});

test("pointAlong interpolates along the path", () => {
  const path = [
    [0, 0],
    [0, 1],
    [0, 2],
  ];
  assert.deepEqual(pointAlong(path, 0), [0, 0]);
  assert.deepEqual(pointAlong(path, 1), [0, 2]);
  const mid = pointAlong(path, 0.5);
  assert.ok(Math.abs(mid[1] - 1) < 1e-9);
});

test("passPoint finds when the trip is closest to a place", () => {
  const legs = s2();
  const marienplatz = legs[1].stops.find((stop) => stop.name === "Marienplatz");
  const pass = passPoint(legs, [marienplatz.lat, marienplatz.lon]);
  assert.ok(pass.distanceM < 150);
  const tl = timeline(legs);
  assert.ok(pass.t > tl[1].dep && pass.t < tl[1].arr);
  // A place far from the route is reported as far away.
  assert.ok(passPoint(legs, [48.2, 11.3]).distanceM > 10000);
  // A delay moves the moment of passing back with it.
  const delayed = addDelay(legs, tl[1].dep + 1000, 5);
  assert.ok(passPoint(delayed, [marienplatz.lat, marienplatz.lon]).t > pass.t + 4 * 60000);
});

test("a detour in the path that the vehicle does not make is cut out", () => {
  const stops = [
    { lat: 48.1372, lon: 11.5754 },
    { lat: 48.1398, lon: 11.5653 },
    { lat: 48.1413, lon: 11.56 },
  ];
  const line = (a, b, n = 20) =>
    Array.from({ length: n + 1 }, (_, i) => [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n]);
  const [a, b, c] = stops.map((s) => [s.lat, s.lon]);
  const good = [...line(a, b), ...line(b, c)];
  assert.equal(cleanPath(good, stops), good);

  // Leaves, loops far to the south-east, comes back through the first stop.
  const far = [48.1029, 11.6006];
  const looped = [...line(a, b), ...line(b, far), ...line(far, a), ...good];
  const cleaned = cleanPath(looped, stops);
  assert.ok(pathLengthM(cleaned) < pathLengthM(good) * 1.1);
  assert.ok(cleaned.every((p) => p[0] > 48.13));

  // A path that makes no sense at all falls back to straight lines between stops.
  const nonsense = [...line(a, far), ...line(far, c)];
  assert.deepEqual(cleanPath(nonsense, stops), [a, b, c]);
  assert.deepEqual(cleanPath([], stops), [a, b, c]);
});

test("a trip on a train can only change course at the next stop", () => {
  const legs = u5();
  const tl = timeline(legs);
  const t = tl[0].dep + (tl[0].arr - tl[0].dep) * 0.4;
  const before = stateAt(legs, t);
  const { kept, from, at } = divertAt(legs, t);
  assert.equal(from.name, before.nextStop);
  assert.ok(at > t && at < tl[0].arr);
  assert.equal(kept.length, 1);
  assert.equal(kept[0].to.name, before.nextStop);
  assert.ok(kept[0].stops.length < legs[0].stops.length);
  // Until then nothing changes: same place now, and at that stop when the full trip is.
  const now = stateAt(kept, t);
  assert.ok(haversineM([before.lat, before.lon], [now.lat, now.lon]) < 30);
  const there = stateAt(legs, at);
  assert.ok(haversineM([there.lat, there.lon], [from.lat, from.lon]) < 150);
  assert.equal(stateAt(kept, at).status, "arrived");

  // A new leg can be attached and the trip carries on from the stop.
  const onward = fixedSpeedLeg({ kind: "WALK", from, to: MARIENPLATZ, distanceM: 600, startMs: at });
  const whole = [...kept, onward];
  assert.equal(arrivalTime(whole), at + onward.plannedArr - onward.plannedDep);
  assert.equal(stateAt(whole, at + 60000).kind, "WALK");
});

test("a trip on foot changes course right where it is, and a waiting one where it waits", () => {
  const start = 1_000_000;
  const walk = fixedSpeedLeg({ kind: "WALK", from: HBF, to: MARIENPLATZ, distanceM: 1000, startMs: start });
  const t = start + 4 * MIN;
  const before = stateAt([walk], t);
  const { kept, from, at } = divertAt([walk], t);
  assert.equal(at, t);
  assert.ok(haversineM([before.lat, before.lon], [from.lat, from.lon]) < 2);
  assert.equal(arrivalTime(kept), t);
  // A third of the walk is done: 4 of its 12 minutes.
  assert.ok(Math.abs(pathLengthM(kept[0].path) / pathLengthM(walk.path) - 4 / 12) < 0.02);

  // Walk, then S2: while still walking the train is dropped altogether.
  const legs = s2();
  const tl = timeline(legs);
  const early = divertAt(legs, tl[0].dep + 1000);
  assert.equal(early.kept.length, 1);
  assert.equal(early.kept[0].kind, "WALK");
  // Waiting on the platform: the walk is kept whole, the train is dropped.
  if (tl[1].dep > tl[0].arr) {
    const waiting = divertAt(legs, (tl[0].arr + tl[1].dep) / 2);
    assert.equal(waiting.kept.length, 1);
    assert.equal(waiting.from.name, legs[1].from.name);
  }
  // Before the very first leg nothing is kept; after arrival there is nothing to change.
  assert.deepEqual(divertAt(legs, tl[0].dep - MIN).kept, []);
  assert.equal(divertAt(legs, arrivalTime(legs)), null);
});

test("a demo clock restarted mid-trip carries on without a jump and ends on time", () => {
  const legs = s2();
  const first = demoClock(legs, 1_000_000, 15);
  const realNow = 1_006_000;
  const t = tripTime(first, realNow);
  const next = demoClockFrom(legs, t, realNow, 10);
  assert.equal(tripTime(next, realNow), t);
  assert.ok(Math.abs(realTimeFor(next, arrivalTime(legs)) - (realNow + 10000)) < 1);
});
