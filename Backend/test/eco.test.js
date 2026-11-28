// The carbon calculation: pure functions, no network, no database.
import { test } from "node:test";
import assert from "node:assert/strict";
import { legImpact, tripImpact, ecoSummary, CAR_G_PER_KM } from "../../shared/eco.js";

const leg = (kind, km) => ({ kind, distanceM: km * 1000, path: [] });

test("a leg saves the difference between a car and its own emissions", () => {
  assert.equal(legImpact(leg("BIKE", 10)).savedG, 10 * CAR_G_PER_KM);
  assert.equal(legImpact(leg("WALK", 1)).savedG, CAR_G_PER_KM);
  assert.equal(legImpact(leg("UBAHN", 10)).savedG, 10 * (164 - 42));
  assert.equal(legImpact(leg("SBAHN", 10)).savedG, 10 * (164 - 44));
  assert.equal(legImpact(leg("BUS", 10)).savedG, 10 * (164 - 90));
  // A car saves nothing, and neither does a kind the table does not know.
  assert.equal(legImpact(leg("CAR", 10)).savedG, 0);
  assert.equal(legImpact(leg("SCHIFF", 10)).savedG, 0);
});

test("a leg without a recorded distance is measured along its path", () => {
  const impact = legImpact({ kind: "TRAM", path: [[48.14, 11.56], [48.14, 11.6]] });
  assert.ok(impact.km > 2.9 && impact.km < 3.0, `km was ${impact.km}`);
});

test("recorded distances take priority and missing geometry cannot invent savings", () => {
  const path = [[48.14, 11.56], [48.14, 11.6]];
  assert.equal(legImpact({ kind: "BIKE", distanceM: 1000, path }).km, 1);
  assert.equal(legImpact({ kind: "BIKE", distanceM: 0, path }).km, 0);
  assert.equal(legImpact({ kind: "BIKE" }).savedG, 0);
  assert.equal(legImpact({ kind: "BIKE", distanceM: -1000 }).km, 0);
  assert.equal(legImpact(leg("toString", 1)).savedG, 0);
});

test("trips add up, in total and per kind of transport", () => {
  const trips = [[leg("WALK", 0.5), leg("UBAHN", 4), leg("WALK", 0.5)], [leg("BIKE", 3)], [leg("CAR", 8)]];
  assert.equal(tripImpact(trips[0]).savedG, 164 + 4 * 122);
  const summary = ecoSummary(trips);
  assert.equal(summary.trips, 3);
  assert.equal(summary.km, 16);
  assert.equal(summary.savedG, 164 + 4 * 122 + 3 * 164);
  assert.equal(summary.carG, 16 * 164);
  assert.equal(summary.emittedG, summary.carG - summary.savedG);
  assert.deepEqual(summary.byKind.map((row) => row.kind), ["BIKE", "UBAHN", "WALK", "CAR"]);
  assert.equal(summary.byKind.find((row) => row.kind === "WALK").legs, 2);
  assert.deepEqual(ecoSummary([]), { trips: 0, km: 0, emittedG: 0, carG: 0, savedG: 0, byKind: [] });
});
