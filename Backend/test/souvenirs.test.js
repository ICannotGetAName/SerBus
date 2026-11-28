import { test } from "node:test";
import assert from "node:assert/strict";
import { chooseSouvenirs, eventTheme } from "../src/services/souvenirService.js";
import { fixedSpeedLeg } from "../../shared/tripEngine.js";
import { validSouvenirPreferences } from "../../shared/souvenirs.js";

const from = { name: "West", lat: 48.14, lon: 11.56 };
const to = { name: "East", lat: 48.14, lon: 11.59 };
const legs = [fixedSpeedLeg({ kind: "WALK", from, to, startMs: 1000 })];
const candidate = (id, category, lon = 11.575) => ({ id, category, name: id, venue: id, lat: 48.14, lon, url: "https://www.muenchen.de/" });
const constantRandom = () => 0.5;

test("souvenirs respect requested themes, distance and the two-item limit", () => {
  const candidates = [candidate("history", "history"), candidate("park", "nature"), candidate("other park", "nature"), { ...candidate("far park", "nature"), lat: 49 }];
  const selected = chooseSouvenirs(candidates, legs, ["nature"], constantRandom);
  assert.equal(selected.length, 2);
  assert.ok(selected.every((s) => s.category === "nature" && s.id !== "far park"));
  assert.deepEqual(chooseSouvenirs(candidates, legs, ["food"], constantRandom), []);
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
