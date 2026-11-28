// Integration of recipient movement with themed souvenirs; no external requests.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fixedSpeedLeg, REAL_CLOCK, stateAt, legsFromMvgRoute, shiftLegs, timeline } from "../../shared/tripEngine.js";
import { readFileSync } from "node:fs";

process.env.OFFLINE = "1";
process.env.DB_PATH = ":memory:";
const directory = mkdtempSync(join(tmpdir(), "serbus-chase-"));
process.env.EVENTS_FILE = join(directory, "events.json");
process.env.SOUVENIRS_FILE = join(directory, "souvenirs.json");
writeFileSync(process.env.EVENTS_FILE, JSON.stringify({ events: [] }));
const item = (id, category, lat, lon) => ({ id, name: id, venue: id, category, lat, lon, kind: "place", url: `https://example.org/${id}`, photo: { url: `https://example.org/${id}.jpg` } });
writeFileSync(process.env.SOUVENIRS_FILE, JSON.stringify({ souvenirs: [
  item("past", "history", 48.14, 11.565),
  item("old-destination", "history", 48.14, 11.599),
  item("new-history", "history", 48.155, 11.59),
  item("new-nature", "nature", 48.156, 11.591),
  item("new-community", "community", 48.154, 11.589),
] }));

const { default: db } = await import("../src/db.js");
const { default: User } = await import("../src/models/User.js");
const { default: Message } = await import("../src/models/Message.js");
const { chase } = await import("../src/services/chaseService.js");
const { souvenirsAlong } = await import("../src/services/souvenirService.js");
after(() => db.close());

const origin = { name: "West", lat: 48.14, lon: 11.56 };
const destination = { name: "East", lat: 48.14, lon: 11.60 };
const moved = { name: "North", lat: 48.17, lon: 11.60 };
const anna = User.create("anna", false, origin);
const ben = User.create("ben", false, moved);

function travelling(themes, now, finds) {
  const legs = [fixedSpeedLeg({ kind: "WALK", from: origin, to: destination, distanceM: 1000, startMs: now - 6 * 60000 })];
  return Message.create({ senderId: anna.id, recipientId: ben.id, body: "Catch up", mode: "WALK", originName: origin.name,
    destName: destination.name, legs, clock: REAL_CLOCK, target: destination, souvenirCategories: themes,
    finds: finds ?? souvenirsAlong(legs, now, themes), createdAt: now });
}

test("rerouting retains collected souvenirs and selects new ones only from the requested themes", async () => {
  const now = Date.now();
  const before = travelling(["history"], now);
  assert.deepEqual(new Set(before.finds.map((s) => s.id)), new Set(["past", "old-destination"]));
  assert.equal(await chase(before.id, now, { force: true }), true);
  const after = Message.findById(before.id);
  assert.equal(after.reroutes, 1);
  assert.deepEqual(after.souvenirCategories, ["history"]);
  assert.deepEqual(new Set(after.finds.map((s) => s.id)), new Set(["past", "new-history"]));
  assert.ok(after.finds.find((s) => s.id === "past").collectedAt <= now);
  assert.ok(!Object.hasOwn(after.finds.find((s) => s.id === "new-history"), "collectedAt"));
  assert.equal(stateAt(after.legs, now).status, "moving");
  assert.equal(after.legs.at(-1).to.name, moved.name);
});

test("collection stays disabled after a diversion", async () => {
  const now = Date.now();
  const message = travelling([], now, []);
  await chase(message.id, now, { force: true });
  assert.deepEqual(Message.findById(message.id).finds, []);
});

test("an enabled theme with no initial matches can discover something on the new route", async () => {
  const now = Date.now();
  const message = travelling(["community"], now);
  assert.deepEqual(message.finds, []);
  await chase(message.id, now, { force: true });
  assert.deepEqual(Message.findById(message.id).finds.map((s) => s.id), ["new-community"]);
});

test("rerouting keeps the total cap and never rerolls already collected souvenirs", async () => {
  const now = Date.now();
  const collected = Array.from({ length: 5 }, (_, i) => ({ ...item(`saved-${i}`, "history", 48.14, 11.56), collectedAt: now - 1000 }));
  const message = travelling(["history"], now, collected);
  await chase(message.id, now, { force: true });
  const after = Message.findById(message.id);
  assert.deepEqual(after.finds, collected);
});

test("an offline train diversion reaches the new destination without replaying an unrelated route", async () => {
  const now = Date.now();
  const routes = JSON.parse(readFileSync(new URL("../../fixtures/mvg/routes_hbf_ostbahnhof.json", import.meta.url), "utf8"));
  const recorded = legsFromMvgRoute(routes[1]);
  const legs = shiftLegs(recorded, now - recorded[0].plannedDep - 1000);
  const current = stateAt(legs, now);
  const message = Message.create({ senderId: anna.id, recipientId: ben.id, body: "On a train", mode: "TRANSIT",
    originName: legs[0].from.name, destName: legs.at(-1).to.name, legs, clock: REAL_CLOCK, target: destination,
    souvenirCategories: ["nature"], finds: [], createdAt: now });
  await chase(message.id, now, { force: true });
  const after = Message.findById(message.id);
  assert.equal(after.legs[0].transit, true);
  assert.equal(after.legs[0].to.name, current.nextStop);
  assert.equal(after.legs.at(-1).kind, "WALK");
  assert.deepEqual([after.legs.at(-1).to.lat, after.legs.at(-1).to.lon], [moved.lat, moved.lon]);
  assert.equal(after.recorded, true);
  assert.equal(timeline(after.legs)[1].dep, timeline(after.legs)[0].arr);
});
