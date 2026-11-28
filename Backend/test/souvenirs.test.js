import { test } from "node:test";
import assert from "node:assert/strict";
import { chooseSouvenirs, eventTheme, souvenirContent } from "../src/services/souvenirService.js";
import { readFileSync } from "node:fs";
import config from "../src/config.js";
import { fixedSpeedLeg } from "../../shared/tripEngine.js";
import { validSouvenirPreferences } from "../../shared/souvenirs.js";

const from = { name: "West", lat: 48.14, lon: 11.56 };
const to = { name: "East", lat: 48.14, lon: 11.59 };
const legs = [fixedSpeedLeg({ kind: "WALK", from, to, startMs: 1000 })];
// Unless told where, each candidate gets its own spot along the route, more
// than 200 m from the last, so the spacing rule leaves them all in play.
let spot = 0;
const candidate = (id, category, lon = 11.562 + (spot++ % 9) * 0.003) => ({ id, category, name: id, venue: id, lat: 48.14, lon, url: "https://www.muenchen.de/" });
const constantRandom = () => 0.5;

test("existing finds receive current photo metadata without rerolling the place", () => {
  const current = JSON.parse(readFileSync(config.SOUVENIRS_FILE, "utf8")).souvenirs.find((s) => s.photo);
  assert.ok(current);
  const saved = { id: current.id, name: current.name, category: current.category, url: current.url, lat: current.lat, lon: current.lon, discovery: { stopName: "Saved stop" } };
  const updated = souvenirContent(saved);
  assert.deepEqual(updated.photo, current.photo);
  assert.equal(updated.type, current.type);
  assert.equal(updated.id, saved.id);
  assert.deepEqual(updated.discovery, saved.discovery);
  assert.equal(updated.url, saved.url);
});

test("souvenirs respect requested themes and distance when candidates are scarce", () => {
  const candidates = [candidate("history", "history"), candidate("park", "nature"), candidate("other park", "nature"), { ...candidate("far park", "nature"), lat: 49 }];
  const selected = chooseSouvenirs(candidates, legs, ["nature"], constantRandom);
  assert.equal(selected.length, 2);
  assert.ok(selected.every((s) => s.category === "nature" && s.id !== "far park"));
  assert.deepEqual(chooseSouvenirs(candidates, legs, ["food"], constantRandom), []);
});

test("each journey draws a target from two through five, without duplicate places", () => {
  const candidates = Array.from({ length: 12 }, (_, i) => candidate(`place-${i}`, ["food", "history", "nature", "together"][i % 4], 11.562 + i * 0.003));
  candidates.push({ ...candidates[0], id: "same-venue" }, { ...candidates[1], venue: "same-id" });
  for (const [random, expected] of [[0, 2], [0.25, 3], [0.5, 4], [0.999, 5]]) {
    const selected = chooseSouvenirs(candidates, legs, ["surprise"], () => random);
    assert.equal(selected.length, expected);
    assert.equal(new Set(selected.map((s) => s.venue)).size, expected);
    assert.equal(new Set(selected.map((s) => s.id)).size, expected);
    assert.equal(new Set(selected.map((s) => s.category)).size, Math.min(expected, 4));
    assert.deepEqual(selected.map((s) => s.lon), selected.map((s) => s.lon).toSorted((a, b) => a - b));
  }
});

test("nearby photographed places are preferred", () => {
  const candidates = Array.from({ length: 9 }, (_, i) => candidate(`p${i}`, "history"));
  candidates[7].photo = { url: "https://example.org/real-place.jpg" };
  const selected = chooseSouvenirs(candidates, legs, ["history"], () => 0);
  assert.equal(selected.length, 2);
  assert.ok(selected.some((s) => s.id === "p7"));
});

test("of two finds within 200 m of each other only one is shown", () => {
  const close = [candidate("a", "history", 11.57), candidate("b", "nature", 11.572), candidate("c", "food", 11.58)];
  for (const random of [0, 0.5, 0.999]) {
    const ids = chooseSouvenirs(close, legs, ["surprise"], () => random).map((s) => s.id);
    assert.equal(ids.length, 2);
    assert.ok(ids.includes("c") && ids.includes("a") !== ids.includes("b"));
  }
});

test("multiple themes and Surprise us favour diversity without duplicate venues", () => {
  const candidates = [candidate("h1", "history"), candidate("h2", "history"), candidate("n1", "nature")];
  for (const preferences of [["history", "nature"], ["surprise"]]) {
    const selected = chooseSouvenirs(candidates, legs, preferences, constantRandom);
    assert.deepEqual(new Set(selected.map((s) => s.category)), new Set(["history", "nature"]));
  }
  const duplicate = { ...candidate("another", "nature"), venue: "h1" };
  assert.equal(chooseSouvenirs([candidates[0], duplicate], legs, ["surprise"], constantRandom).length, 1);
});

test("waiting at a transfer can discover a nearby souvenir", () => {
  const next = fixedSpeedLeg({ kind: "WALK", from: to, to: { ...to, name: "Further east", lon: 11.62 }, startMs: 300000 });
  const waitingLegs = [
    { ...legs[0], transit: true, plannedDep: 1000, plannedArr: 100000 },
    { ...next, transit: true, plannedDep: 300000, plannedArr: 400000 },
  ];
  const selected = chooseSouvenirs([candidate("at the stop", "history", to.lon)], waitingLegs, ["history"], constantRandom);
  assert.equal(selected[0].discovery.kind, "waiting");
  assert.equal(selected[0].discovery.stopName, "East");
});

test("souvenir preferences reject unknown, empty, duplicate and contradictory selections", () => {
  assert.ok(validSouvenirPreferences(["history", "nature"]));
  assert.ok(validSouvenirPreferences(["food"]));
  assert.ok(validSouvenirPreferences(["surprise"]));
  for (const bad of [[], null, "history", ["made-up"], ["__proto__"], ["history", "history"], ["history", "surprise"]]) {
    assert.equal(validSouvenirPreferences(bad), false);
  }
});

test("event themes use publisher categories or conservative keyword matching", () => {
  assert.equal(eventTheme({ name: "Christmas market", venue: "Marienplatz" }), "together");
  assert.equal(eventTheme({ name: "Flohmarkt", venue: "Town" }), "together");
  assert.equal(eventTheme({ name: "Repair Café", venue: "Town" }), "together");
  assert.equal(eventTheme({ name: "Ehrenamt kennenlernen", venue: "Town" }), "together");
  assert.equal(eventTheme({ name: "Streetfood Festival", venue: "Town" }), "food");
  assert.equal(eventTheme({ name: "A walk", venue: "Town", category: "nature" }), "nature");
});

test("food selection stays separate from activities and retired themes remain compatible", () => {
  const candidates = [candidate("café", "food"), candidate("restaurant", "food"), candidate("market event", "together"), candidate("park", "nature")];
  assert.deepEqual(chooseSouvenirs(candidates, legs, ["food"], constantRandom).map((s) => s.category), ["food", "food"]);
  assert.ok(validSouvenirPreferences(["green", "community"]));
  assert.deepEqual(chooseSouvenirs(candidates, legs, ["community"], constantRandom).map((s) => s.category), ["together"]);
});
