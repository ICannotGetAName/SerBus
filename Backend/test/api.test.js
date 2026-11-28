// End-to-end tests of the HTTP API, using recorded data only (no network).
process.env.OFFLINE = "1";
process.env.DB_PATH = ":memory:";
process.env.DEMO_SECONDS = "1";
// A fixed set of events, dated today, so the test does not depend on the snapshot.
import { writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" }).format(new Date());
const eventsFile = join(mkdtempSync(join(tmpdir(), "events-")), "events.json");
writeFileSync(
  eventsFile,
  JSON.stringify({
    events: [
      { name: "Market at Marienplatz", venue: "Marienplatz", url: "https://example.org/a", description: "Christmas market with craft stalls.", facts: { audience: null, admission: "Free", registration: null }, date: today, startTime: "10:00", endTime: "21:00", until: null, lat: 48.1372, lon: 11.5755 },
      { name: "Second stall", venue: "Marienplatz", url: "https://example.org/b", date: today, startTime: "10:00", endTime: "21:00", until: null, lat: 48.1373, lon: 11.5756 },
      { name: "Ice rink at Stachus", venue: "Karlsplatz", url: "https://example.org/c", date: today, startTime: "10:30", endTime: "22:00", until: null, lat: 48.1394, lon: 11.5657, photo: { url: "https://example.org/photo.jpg" } },
      { name: "Far away fair", venue: "Pasing", url: "https://example.org/d", date: today, startTime: "10:00", endTime: "18:00", until: null, lat: 48.1499, lon: 11.4614 },
      { name: "Yesterday's concert", venue: "Isartor", url: "https://example.org/e", date: "2020-01-01", startTime: "19:00", endTime: "22:00", until: null, lat: 48.1339, lon: 11.5829 },
    ],
  })
);
process.env.EVENTS_FILE = eventsFile;
const souvenirsFile = join(mkdtempSync(join(tmpdir(), "souvenirs-")), "souvenirs.json");
writeFileSync(souvenirsFile, JSON.stringify({ reviewedOn: today, souvenirs: [
  { id: "clock", category: "history", kind: "story", name: "A backwards clock", venue: "Isartor", description: "A local story", invitation: "Find it together", url: "https://www.muenchen.de/", sourceLabel: "City portal", lat: 48.1337, lon: 11.5828, photo: { url: "https://example.org/photo.jpg" } },
  { id: "park", category: "nature", kind: "place", name: "A green pause", venue: "Karlsplatz park", description: "A little green corner", url: "https://www.muenchen.de/", sourceLabel: "City portal", lat: 48.1394, lon: 11.5657, photo: { url: "https://example.org/photo.jpg" } },
] }));
process.env.SOUVENIRS_FILE = souvenirsFile;

import { test, before, after } from "node:test";
import assert from "node:assert/strict";

const { default: app } = await import("../src/app.js");

let server;
let base;
const users = {};

async function call(method, path, { as, body } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(as ? { "X-User-Id": String(as.id) } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, data: await res.json() };
}

// Sends a message the way the app does: ask which trips are on offer, pick
// one, send. `mode` picks the trip: WALK, BIKE, CAR, or TRAIN for the first
// public transport trip that uses the S-Bahn.
async function post(as, { recipientId, mode, ...rest }) {
  const offered = await call("GET", `/messages/options?recipientId=${recipientId}`, { as });
  if (offered.status !== 200) return offered;
  const option = offered.data.options.find((o) =>
    mode === "TRAIN" ? o.mode === "TRANSIT" && o.legs.some((leg) => leg.kind === "SBAHN") : o.mode === mode
  );
  return call("POST", "/messages", { as, body: { optionId: option?.id, ...rest } });
}

const HBF = { name: "München Hbf", lat: 48.14122, lon: 11.559961, id: "de:09162:100" };
const OST = { name: "Ostbahnhof", lat: 48.127492, lon: 11.605209, id: "de:09162:5" };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

before(async () => {
  server = app.listen(0);
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${server.address().port}/api`;
  for (const name of ["anna", "ben", "clara"]) {
    const { status, data } = await call("POST", "/auth/login", { body: { username: name } });
    assert.equal(status, 201);
    users[name] = data.user;
  }
  // Messages travel between people: anna lives at the main station, ben at Ostbahnhof.
  users.anna = (await call("PATCH", "/users/me", { as: users.anna, body: { home: HBF } })).data.user;
  users.ben = (await call("PATCH", "/users/me", { as: users.ben, body: { home: OST } })).data.user;
  // anna is friends with ben and clara; ben and clara are not friends with each other.
  for (const name of ["ben", "clara"]) {
    const asked = await call("POST", "/friends", { as: users.anna, body: { username: name } });
    assert.equal(asked.status, 201);
    assert.equal(asked.data.status, "requested");
    const yes = await call("POST", `/friends/requests/${users.anna.id}`, { as: users[name], body: { accept: true } });
    assert.equal(yes.data.status, "friends");
  }
});

after(() => server.close());

test("login returns the same account the second time", async () => {
  const again = await call("POST", "/auth/login", { body: { username: "Anna" } });
  assert.equal(again.status, 200);
  assert.equal(again.data.user.id, users.anna.id);
  const bad = await call("POST", "/auth/login", { body: { username: "a" } });
  assert.equal(bad.status, 400);
});

test("requests without a login are rejected", async () => {
  assert.equal((await call("GET", "/messages")).status, 401);
  assert.equal((await call("GET", "/friends")).status, 401);
});

test("a friend request has to be accepted before anyone is a friend", async () => {
  const mine = await call("GET", "/friends", { as: users.anna });
  assert.deepEqual(mine.data.friends.map((u) => u.username), ["ben", "clara"]);
  assert.deepEqual((await call("GET", "/friends", { as: users.ben })).data.friends.map((u) => u.username), ["anna"]);

  // ben asks clara: nothing happens until she answers.
  const asked = await call("POST", "/friends", { as: users.ben, body: { username: "CLARA" } });
  assert.equal(asked.data.status, "requested");
  assert.deepEqual((await call("GET", "/friends", { as: users.ben })).data.outgoing.map((u) => u.username), ["clara"]);
  const claras = await call("GET", "/friends", { as: users.clara });
  assert.deepEqual(claras.data.incoming.map((u) => u.username), ["ben"]);
  assert.deepEqual(claras.data.friends.map((u) => u.username), ["anna"]);
  const stranger = await call("GET", `/messages/options?recipientId=${users.clara.id}`, { as: users.ben });
  assert.equal(stranger.status, 403);

  // She declines; the request is gone and they are still not friends.
  const no = await call("POST", `/friends/requests/${users.ben.id}`, { as: users.clara, body: { accept: false } });
  assert.equal(no.data.status, "declined");
  assert.deepEqual((await call("GET", "/friends", { as: users.clara })).data.incoming, []);
  assert.equal((await call("POST", `/friends/requests/${users.ben.id}`, { as: users.clara, body: { accept: true } })).status, 404);

  assert.equal((await call("POST", "/friends", { as: users.anna, body: { username: "ben" } })).data.status, "friends");
  assert.equal((await call("POST", "/friends", { as: users.anna, body: { username: "nobody" } })).status, 404);
  assert.equal((await call("POST", "/friends", { as: users.anna, body: { username: "anna" } })).status, 400);
  assert.equal((await call("POST", "/friends", { as: users.anna, body: {} })).status, 400);
});

test("station search falls back to recorded stations", async () => {
  const { data } = await call("GET", "/locations?query=marien", { as: users.anna });
  assert.equal(data.recorded, true);
  assert.ok(data.results.some((r) => r.name === "Marienplatz" && r.id === "de:09162:2"));
});

test("public transport needs a Deutschlandticket", async () => {
  const body = { recipientId: users.ben.id, body: "hi", mode: "TRAIN" };
  const denied = await post(users.anna, body);
  assert.equal(denied.status, 403);
  const walk = await post(users.anna, { ...body, mode: "WALK" });
  assert.equal(walk.status, 201);
  const ticket = await call("PATCH", "/users/me", { as: users.anna, body: { hasTicket: true } });
  assert.equal(ticket.data.user.hasTicket, true);
  users.anna = ticket.data.user;
  const allowed = await post(users.anna, body);
  assert.equal(allowed.status, 201);
  assert.equal(allowed.data.message.recorded, true);
  assert.equal(allowed.data.message.legs.at(-1).label, "S2");
});

test("invalid messages are rejected with a reason", async () => {
  const good = { recipientId: users.ben.id, body: "hi", mode: "WALK" };
  const cases = [
    { ...good, body: "  " },
    { ...good, recipientId: 9999 },
    { ...good, mode: "ROCKET" },
    { ...good, body: "x".repeat(1001) },
  ];
  for (const body of cases) {
    const res = await post(users.anna, body);
    assert.equal(res.status, 400);
    assert.ok(res.data.message);
  }
});

test("the recipient does not see a message until it arrives", async () => {
  const sent = await post(users.anna, { recipientId: users.ben.id, body: "secret until arrival", mode: "WALK" });
  const id = sent.data.message.id;
  assert.equal(sent.data.message.body, "secret until arrival");
  assert.equal(sent.data.message.direction, "out");

  const forBen = await call("GET", `/messages/${id}`, { as: users.ben });
  assert.equal(forBen.status, 404);
  assert.ok(sent.data.message.arrivesAt > Date.now() + 10 * 60000);

  const inList = await call("GET", "/messages", { as: users.ben });
  assert.equal(inList.data.messages.find((m) => m.id === id), undefined);
  const forAnna = await call("GET", "/messages", { as: users.anna });
  assert.ok(forAnna.data.messages.some((m) => m.id === id));
  assert.ok(!JSON.stringify(inList.data).includes("secret until arrival"));

  const forClara = await call("GET", `/messages/${id}`, { as: users.clara });
  assert.equal(forClara.status, 404);
});

test("a demo message arrives within seconds and then appears for the recipient", async () => {
  const sent = await post(users.anna, { recipientId: users.ben.id, body: "demo text", mode: "TRAIN", demo: true });
  const id = sent.data.message.id;
  const early = await call("GET", `/messages/${id}`, { as: users.ben });
  assert.equal(early.status, 404);
  const hiddenDelay = await call("POST", `/messages/${id}/delay`, { as: users.ben, body: {} });
  assert.equal(hiddenDelay.status, 404);
  await sleep(1200);
  const late = await call("GET", `/messages/${id}`, { as: users.ben });
  assert.equal(late.data.message.arrived, true);
  assert.equal(late.data.message.body, "demo text");
  assert.equal(late.data.message.direction, "in");
  const inList = await call("GET", "/messages", { as: users.ben });
  assert.ok(inList.data.messages.some((m) => m.id === id));
  const tooLate = await call("POST", `/messages/${id}/delay`, { as: users.ben, body: {} });
  assert.equal(tooLate.status, 409);
});

test("a manual delay pushes the arrival of a demo message back", async () => {
  const sent = await post(users.anna, { recipientId: users.ben.id, body: "late", mode: "TRAIN", demo: true });
  const before = sent.data.message;
  const delayed = await call("POST", `/messages/${before.id}/delay`, { as: users.anna, body: { minutes: 10 } });
  assert.equal(delayed.status, 200);
  assert.equal(delayed.data.message.state.delayMin, before.state.delayMin + 10);
  assert.ok(delayed.data.message.arrivesAt > before.arrivesAt + 500);
  await sleep(1200);
  const stillOnTheWay = await call("GET", `/messages/${before.id}`, { as: users.anna });
  assert.equal(stillOnTheWay.data.message.arrived, false);
  const hidden = await call("GET", `/messages/${before.id}`, { as: users.ben });
  assert.equal(hidden.status, 404);
});

test("only demo messages on public transport can be delayed by hand", async () => {
  const base = { recipientId: users.ben.id, body: "x" };
  const real = await post(users.anna, { ...base, mode: "TRAIN" });
  const r1 = await call("POST", `/messages/${real.data.message.id}/delay`, { as: users.anna, body: {} });
  assert.equal(r1.status, 400);
  const walk = await post(users.anna, { ...base, mode: "WALK", demo: true });
  const r2 = await call("POST", `/messages/${walk.data.message.id}/delay`, { as: users.anna, body: {} });
  assert.equal(r2.status, 409);
});

test("a message picks up events along its route and reveals them as it passes", async () => {
  const body = { recipientId: users.ben.id, body: "x", mode: "TRAIN", demo: true };
  const plain = await post(users.anna, body);
  assert.deepEqual(plain.data.message.finds, []);

  const sent = await post(users.anna, { ...body, pickUp: true });
  const finds = sent.data.message.finds;
  // One per venue, nothing far away, nothing from another day.
  assert.equal(finds.length, 2);
  assert.ok(finds[0].passAt < finds[1].passAt);
  // Nothing is revealed before the message gets there, not even to the sender.
  assert.ok(finds.every((f) => f.collected === false && f.name === undefined));
  assert.ok(!JSON.stringify(sent.data).includes("Ice rink"));

  await sleep(1200);
  const arrived = await call("GET", `/messages/${sent.data.message.id}`, { as: users.ben });
  assert.deepEqual(
    arrived.data.message.finds.map((f) => f.name),
    ["Ice rink at Stachus", "Market at Marienplatz"]
  );
  assert.ok(arrived.data.message.finds.every((f) => f.collected && f.url));
});

test("themed souvenirs are saved, stay sealed in transit, and arrive with their sources", async () => {
  const sent = await post(users.anna, { recipientId: users.ben.id, body: "A little Munich for you", mode: "TRAIN", demo: true, pickUp: true, souvenirCategories: ["history", "nature"] });
  assert.equal(sent.status, 201);
  const message = sent.data.message;
  assert.deepEqual(message.souvenirCategories, ["history", "nature"]);
  assert.equal(message.finds.length, 2);
  assert.ok(message.finds.every((s) => !s.collected && !s.name && !s.description && !s.url && !s.category));
  assert.equal((await call("GET", `/messages/${message.id}`, { as: users.ben })).status, 404);

  await sleep(1200);
  const delivered = (await call("GET", `/messages/${message.id}`, { as: users.ben })).data.message;
  assert.equal(delivered.body, "A little Munich for you");
  assert.deepEqual(new Set(delivered.finds.map((s) => s.category)), new Set(["history", "nature"]));
  assert.ok(delivered.finds.every((s) => s.collected && s.url && s.sourceLabel && s.description && s.discovery.stopName));
  const again = (await call("GET", `/messages/${message.id}`, { as: users.anna })).data.message;
  assert.deepEqual(again.finds.map((s) => s.id), delivered.finds.map((s) => s.id));
});

test("collection can be switched off and invalid themes are rejected", async () => {
  const base = { recipientId: users.ben.id, body: "x", mode: "TRAIN" };
  const disabled = await post(users.anna, { ...base, pickUp: false, souvenirCategories: ["history"] });
  assert.deepEqual(disabled.data.message.finds, []);
  assert.deepEqual(disabled.data.message.souvenirCategories, []);
  const noMatches = await post(users.anna, { ...base, pickUp: true, souvenirCategories: ["food"] });
  assert.deepEqual(noMatches.data.message.finds, []);
  for (const preferences of [[], ["unknown"], ["surprise", "history"], "history"]) {
    const invalid = await post(users.anna, { ...base, pickUp: true, souvenirCategories: preferences });
    assert.equal(invalid.status, 400);
  }
});

test("stored souvenirs receive factual presentation updates without changing their itinerary or discovery", async () => {
  const { default: Message } = await import("../src/models/Message.js");
  const { fixedSpeedLeg, REAL_CLOCK } = await import("../../shared/tripEngine.js");
  const discovery = { kind: "passing", stopName: "Marienplatz" };
  const saved = Message.create({ senderId: users.anna.id, recipientId: users.ben.id, body: "An existing message", mode: "WALK", originName: HBF.name, destName: OST.name,
    legs: [fixedSpeedLeg({ kind: "WALK", from: HBF, to: OST, startMs: Date.now() - 7200000 })], clock: REAL_CLOCK,
    finds: [{ name: "Market at Marienplatz", url: "https://example.org/a", venue: "Marienplatz", lat: 48.1372, lon: 11.5755, description: "Something to share at Marienplatz. Your message found this along its journey.", invitation: "Could this be your next little plan together?", discovery }],
  });
  const delivered = (await call("GET", `/messages/${saved.id}`, { as: users.ben })).data.message;
  assert.equal(delivered.finds[0].description, "Christmas market with craft stalls.");
  assert.equal(delivered.finds[0].facts.admission, "Free");
  assert.equal(delivered.finds[0].invitation, undefined);
  assert.deepEqual(delivered.finds[0].discovery, discovery);
  assert.equal(delivered.finds[0].lat, saved.finds[0].lat);
  assert.equal(delivered.finds[0].url, saved.finds[0].url);
  assert.deepEqual(delivered.legs, saved.legs);
});

test("a message travels from the sender's place to the recipient's place", async () => {
  const body = { recipientId: users.ben.id, body: "x", mode: "WALK" };
  const sent = await post(users.anna, body);
  assert.equal(sent.data.message.originName, "München Hbf");
  assert.equal(sent.data.message.destName, "Ostbahnhof");

  // clara has neither shared a position nor chosen an address.
  const toClara = await post(users.anna, { ...body, recipientId: users.clara.id });
  assert.equal(toClara.status, 409);
  const fromClara = await post(users.clara, { ...body, recipientId: users.anna.id });
  assert.equal(fromClara.status, 409);
  const list = await call("GET", "/friends", { as: users.anna });
  assert.deepEqual(list.data.friends.map((u) => u.hasLocation), [true, false]);
  // Friends see where a friend is, for the map: place name and coordinates only.
  const ben = list.data.friends.find((u) => u.username === "ben");
  assert.deepEqual(Object.keys(ben.location).sort(), ["lat", "lon", "name"]);
  assert.equal(list.data.friends.find((u) => u.username === "clara").location, null);

  // A shared position wins over the chosen address; turning it off falls back.
  const gps = await call("PATCH", "/users/me", { as: users.clara, body: { gps: { lat: 48.1525, lon: 11.592 } } });
  assert.equal(gps.data.user.location.name, "Current location");
  const nowFine = await post(users.clara, { ...body, recipientId: users.anna.id });
  assert.equal(nowFine.status, 201);
  const off = await call("PATCH", "/users/me", { as: users.clara, body: { gps: null } });
  assert.equal(off.data.user.location, null);

  // Two people at the same spot have no trip between them.
  await call("PATCH", "/users/me", { as: users.clara, body: { home: HBF } });
  const same = await post(users.clara, { ...body, recipientId: users.anna.id });
  assert.equal(same.status, 409);
  await call("PATCH", "/users/me", { as: users.clara, body: { home: null } });
});

test("several trips are offered, and the chosen one is the one that travels", async () => {
  const offered = await call("GET", `/messages/options?recipientId=${users.ben.id}`, { as: users.anna });
  assert.equal(offered.status, 200);
  const all = offered.data.options;
  const transit = all.filter((o) => o.mode === "TRANSIT");
  // More than one public transport connection, each a different set of lines.
  assert.ok(transit.length >= 2);
  const lines = transit.map((o) => o.legs.filter((l) => l.transit).map((l) => l.label).join(">"));
  assert.equal(new Set(lines).size, transit.length);
  assert.ok(transit.every((o) => o.needsTicket && o.arrivesAt > o.departsAt));
  assert.deepEqual(all.filter((o) => o.mode !== "TRANSIT").map((o) => o.mode), ["WALK", "BIKE", "CAR"]);
  // Nothing about the events along the way is given away.
  assert.ok(all.every((o) => o.findsCount === undefined && o.finds === undefined));
  assert.ok(!JSON.stringify(offered.data).includes("Ice rink"));

  const chosen = transit[1];
  const sent = await call("POST", "/messages", { as: users.anna, body: { optionId: chosen.id, body: "x" } });
  assert.equal(sent.status, 201);
  assert.deepEqual(sent.data.message.legs.map((l) => l.label), chosen.legs.map((l) => l.label));

  // Somebody else cannot use an offer that was made to anna.
  const stolen = await call("POST", "/messages", { as: users.ben, body: { optionId: chosen.id, body: "x" } });
  assert.equal(stolen.status, 400);
});

test("a message on its way follows the recipient when they move", async () => {
  const MARIENPLATZ = { name: "Marienplatz", lat: 48.137245, lon: 11.575421, id: "de:09162:2" };
  const sent = await post(users.anna, { recipientId: users.ben.id, body: "catch me", mode: "WALK" });
  const id = sent.data.message.id;
  assert.equal(sent.data.message.destName, "Ostbahnhof");
  assert.equal(sent.data.message.reroutes, 0);

  // ben moves; the message turns towards the new place from where it is now.
  await call("PATCH", "/users/me", { as: users.ben, body: { home: MARIENPLATZ } });
  await sleep(150);
  const turned = (await call("GET", `/messages/${id}`, { as: users.anna })).data.message;
  assert.equal(turned.reroutes, 1);
  assert.equal(turned.destName, "Marienplatz");
  assert.equal(turned.arrived, false);
  const end = turned.legs.at(-1).to;
  assert.ok(Math.abs(end.lat - MARIENPLATZ.lat) < 0.001 && Math.abs(end.lon - MARIENPLATZ.lon) < 0.001);
  // Still hidden from ben: it has not arrived.
  assert.equal((await call("GET", `/messages/${id}`, { as: users.ben })).status, 404);

  // A move of a few metres changes nothing; moving back turns it round again.
  await call("PATCH", "/users/me", { as: users.ben, body: { home: { ...MARIENPLATZ, lat: MARIENPLATZ.lat + 0.0003 } } });
  await sleep(150);
  assert.equal((await call("GET", `/messages/${id}`, { as: users.anna })).data.message.reroutes, 1);
  await call("PATCH", "/users/me", { as: users.ben, body: { home: OST } });
  await sleep(150);
  const back = (await call("GET", `/messages/${id}`, { as: users.anna })).data.message;
  assert.equal(back.reroutes, 2);
  assert.equal(back.destName, "Ostbahnhof");
});

test("a message that has arrived stays where it arrived", async () => {
  const sent = await post(users.anna, { recipientId: users.ben.id, body: "done", mode: "TRAIN", demo: true });
  await sleep(1200);
  await call("PATCH", "/users/me", { as: users.ben, body: { home: HBF } });
  await sleep(150);
  const after = (await call("GET", `/messages/${sent.data.message.id}`, { as: users.anna })).data.message;
  assert.equal(after.arrived, true);
  assert.equal(after.reroutes, 0);
  await call("PATCH", "/users/me", { as: users.ben, body: { home: OST } });
});

test("a request can be withdrawn and a friendship ended", async () => {
  const dora = (await call("POST", "/auth/login", { body: { username: "dora" } })).data.user;
  await call("POST", "/friends", { as: dora, body: { username: "anna" } });
  assert.equal((await call("DELETE", `/friends/requests/${users.anna.id}`, { as: dora })).data.status, "withdrawn");
  assert.deepEqual((await call("GET", "/friends", { as: users.anna })).data.incoming, []);
  assert.equal((await call("DELETE", `/friends/requests/${users.anna.id}`, { as: dora })).status, 404);

  // Friends, then not: it ends for both, and messages stop.
  await call("POST", "/friends", { as: dora, body: { username: "anna" } });
  await call("POST", `/friends/requests/${dora.id}`, { as: users.anna, body: { accept: true } });
  assert.ok((await call("GET", "/friends", { as: dora })).data.friends.some((u) => u.username === "anna"));
  await call("PATCH", "/users/me", { as: dora, body: { home: OST } });
  const offered = await call("GET", `/messages/options?recipientId=${dora.id}`, { as: users.anna });
  const option = offered.data.options.find((o) => o.mode === "WALK");
  assert.equal((await call("DELETE", `/friends/${dora.id}`, { as: users.anna })).data.status, "removed");
  assert.ok(!(await call("GET", "/friends", { as: dora })).data.friends.some((u) => u.username === "anna"));
  assert.equal((await call("GET", `/messages/options?recipientId=${dora.id}`, { as: users.anna })).status, 403);
  assert.equal((await call("POST", "/messages", { as: users.anna, body: { optionId: option.id, body: "An old route offer" } })).status, 403);
  assert.equal((await call("DELETE", `/friends/${dora.id}`, { as: users.anna })).status, 404);
});

test("friends see each other on the map unless that is switched off", async () => {
  const before = (await call("GET", "/friends", { as: users.anna })).data.friends.find((u) => u.username === "ben");
  assert.ok(before.location && Number.isFinite(before.location.lat));

  const off = await call("PATCH", "/users/me", { as: users.ben, body: { onMap: false } });
  assert.equal(off.data.user.onMap, false);
  const hidden = (await call("GET", "/friends", { as: users.anna })).data.friends.find((u) => u.username === "ben");
  assert.equal(hidden.location, null);
  // He can still be written to: only the pin is gone.
  assert.equal(hidden.hasLocation, true);
  assert.equal((await call("GET", `/messages/options?recipientId=${users.ben.id}`, { as: users.anna })).status, 200);

  assert.equal((await call("PATCH", "/users/me", { as: users.ben, body: { onMap: "yes" } })).status, 400);
  await call("PATCH", "/users/me", { as: users.ben, body: { onMap: true } });

  // Someone who only sent a request learns nothing about where anna is.
  const eve = (await call("POST", "/auth/login", { body: { username: "eve" } })).data.user;
  await call("POST", "/friends", { as: eve, body: { username: "anna" } });
  const eves = (await call("GET", "/friends", { as: eve })).data;
  assert.deepEqual(eves.friends, []);
  assert.ok(!JSON.stringify(eves).includes("lat"));
  await call("DELETE", `/friends/requests/${users.anna.id}`, { as: eve });
});

test("a message is unread for its recipient until they open the chat, and never for the sender", async () => {
  const sent = await post(users.anna, { recipientId: users.ben.id, body: "read me", mode: "TRAIN", demo: true });
  const id = sent.data.message.id;
  // The sender has nothing to read: it is their own message.
  assert.equal(sent.data.message.read, null);

  // While it is on its way, opening the chat marks nothing: ben cannot see it yet.
  const early = await call("POST", "/messages/read", { as: users.ben, body: { senderId: users.anna.id } });
  assert.ok(!(await call("GET", "/messages", { as: users.ben })).data.messages.some((m) => m.id === id));
  await sleep(1200);
  const arrived = (await call("GET", "/messages", { as: users.ben })).data.messages.find((m) => m.id === id);
  assert.equal(arrived.read, false);
  assert.ok(early.data.read >= 0);

  const opened = await call("POST", "/messages/read", { as: users.ben, body: { senderId: users.anna.id } });
  assert.ok(opened.data.read >= 1);
  assert.equal((await call("GET", `/messages/${id}`, { as: users.ben })).data.message.read, true);
  assert.equal((await call("GET", `/messages/${id}`, { as: users.anna })).data.message.read, null);
  // Nothing left to mark, and a missing sender is refused.
  assert.equal((await call("POST", "/messages/read", { as: users.ben, body: { senderId: users.anna.id } })).data.read, 0);
  assert.equal((await call("POST", "/messages/read", { as: users.ben, body: {} })).status, 400);
});

test("the eco summary counts only the messages a person sent, once they have arrived", async () => {
  const fresh = (await call("POST", "/auth/login", { body: { username: "ecotester" } })).data.user;
  await call("POST", "/friends", { as: fresh, body: { username: "ben" } });
  await call("POST", `/friends/requests/${fresh.id}`, { as: users.ben, body: { accept: true } });
  await call("PATCH", "/users/me", { as: fresh, body: { home: { name: "Marienplatz", lat: 48.1372, lon: 11.5755 } } });

  const empty = (await call("GET", "/users/me/eco", { as: fresh })).data.eco;
  assert.equal(empty.trips, 0);
  assert.equal(empty.savedG, 0);
  assert.equal(empty.factors.carGPerKm, 164);
  assert.ok(empty.source.url.startsWith("https://"));

  const sent = await post(fresh, { recipientId: users.ben.id, body: "by bike", mode: "BIKE", demo: true });
  assert.equal(sent.status, 201);
  // Still on its way: nothing counted yet.
  assert.equal((await call("GET", "/users/me/eco", { as: fresh })).data.eco.trips, 0);
  await sleep(1200);
  const eco = (await call("GET", "/users/me/eco", { as: fresh })).data.eco;
  assert.equal(eco.trips, 1);
  assert.ok(eco.km > 0);
  assert.equal(eco.emittedG, 0);
  assert.equal(eco.savedG, eco.carG);
  assert.deepEqual(eco.byKind.map((row) => row.kind), ["BIKE"]);
  // The recipient did not choose the route, so it does not count for them.
  const before = (await call("GET", "/users/me/eco", { as: users.clara })).data.eco;
  await post(fresh, { recipientId: users.ben.id, body: "again", mode: "BIKE", demo: true });
  await sleep(1200);
  assert.deepEqual((await call("GET", "/users/me/eco", { as: users.clara })).data.eco, before);
  assert.equal((await call("GET", "/users/me/eco")).status, 401);
});

test("the recipient learns that a message is on its way, and nothing else about it", async () => {
  // Earlier tests left slower messages travelling, so count from where we start.
  const fromAnna = (data) => data.incoming.find((i) => i.senderId === users.anna.id)?.count ?? 0;
  const before = fromAnna((await call("GET", "/messages", { as: users.ben })).data);
  const sent = await post(users.anna, { recipientId: users.ben.id, body: "top secret", mode: "TRAIN", demo: true });
  const id = sent.data.message.id;
  const early = (await call("GET", "/messages", { as: users.ben })).data;
  assert.ok(!early.messages.some((m) => m.id === id));
  assert.equal(fromAnna(early), before + 1);
  assert.deepEqual(Object.keys(early.incoming[0]).sort(), ["count", "senderId"]);
  assert.ok(!JSON.stringify(early.incoming).includes("top secret"));
  // The sender's own message on the way is not "incoming" for them.
  assert.ok(!(await call("GET", "/messages", { as: users.anna })).data.incoming.some((i) => i.senderId === users.ben.id || i.senderId === users.anna.id));
  await sleep(1200);
  const late = (await call("GET", "/messages", { as: users.ben })).data;
  assert.ok(late.messages.some((m) => m.id === id));
  assert.equal(fromAnna(late), before);
});
