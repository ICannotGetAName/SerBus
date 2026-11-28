// Turning the city's open data into souvenirs: pure functions, no network.
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseCsv, poiSouvenir, parseHours, marketSouvenir, christmasSouvenir, streetSouvenir, availableAt } from "../src/services/cityData.js";

const at = (iso) => Date.parse(iso);
const feature = (id, properties, coordinates = [11.5755, 48.1372]) => ({ id, geometry: { type: "Point", coordinates }, properties });

test("a CSV with quoted commas, quotes and line breaks is read row by row", () => {
  const rows = parseCsv('﻿name,description\r\nA,"one, two"\nB,"said ""hi""\nand left"\n');
  assert.deepEqual(rows, [{ name: "A", description: "one, two" }, { name: "B", description: 'said "hi"\nand left' }]);
  assert.deepEqual(parseCsv(""), []);
});

test("points of interest are sorted into themes, and unusable ones are left out", () => {
  const row = (extra) => ({ "@id": "abc", name: "Alter Hof", description: "Residenz der Wittelsbacher.", url: "https://example.org/hof", bayernCloudType: "Burgen & Schlösser", "geo-latitude": "48.138", "geo-longitude": "11.578", ...extra });
  const hof = poiSouvenir(row({}));
  assert.equal(hof.id, "poi-abc");
  assert.equal(hof.category, "history");
  assert.equal(hof.lat, 48.138);
  assert.equal(hof.url, "https://example.org/hof");
  assert.equal(poiSouvenir(row({ bayernCloudType: "Natur" })).category, "nature");
  assert.equal(poiSouvenir(row({ bayernCloudType: "Ausstellung & Führungen::Kunst" })).category, "history");
  assert.equal(poiSouvenir(row({ bayernCloudType: "Kulinarik" })).category, "food");
  // Not a theme of ours, no position, a day trip, closed, out of date, or seasonal.
  assert.equal(poiSouvenir(row({ bayernCloudType: "Sport" })), null);
  assert.equal(poiSouvenir(row({ "geo-latitude": "" })), null);
  assert.equal(poiSouvenir(row({ name: "Salzburg", "geo-latitude": "47.8", "geo-longitude": "13.04" })), null);
  assert.equal(poiSouvenir(row({ description: "Aktuell geschlossen // Ein Künstlerhaus." })), null);
  assert.equal(poiSouvenir(row({ name: "Landesgartenschau 2024" }), 2026), null);
  assert.equal(poiSouvenir(row({ name: "Christkindlmarkt am Marienplatz", bayernCloudType: "Märkte" })), null);
  // A link that is not a web address falls back to the dataset's page.
  assert.match(poiSouvenir(row({ url: "www.example.org" })).url, /^https:\/\/opendata\.muenchen\.de\//);
});

test("Allianz Arena imports from the tourism CSV as a permanent cultural landmark", () => {
  const arena = poiSouvenir({ "@id": "arena-record", name: "Allianz Arena", description: "Official tourism description", bayernCloudType: "Sport", "geo-latitude": "48.2187997", "geo-longitude": "11.6247072", url: "https://allianz-arena.com/", "image-contentUrl": "https://example.org/arena.jpg", "image-license": "https://creativecommons.org/publicdomain/zero/1.0/" });
  assert.equal(arena.category, "history");
  assert.equal(arena.kind, "place");
  assert.equal(arena.id, "poi-arena-record");
  assert.equal(arena.photo.url, "https://example.org/arena.jpg");
  assert.equal(arena.date, undefined);
  assert.equal(arena.season, undefined);
});

test("opening hours are read from the city's wording", () => {
  assert.deepEqual(parseHours("Freitag, 10:00 - 18:00"), [{ day: 5, from: "10:00", to: "18:00" }]);
  assert.deepEqual(parseHours("Mittwoch 14:00 – 18:00"), [{ day: 3, from: "14:00", to: "18:00" }]);
  assert.deepEqual(parseHours("Mittwoch, 13:00 - 18:00 und Samstag, 7:00 - 13:00"), [
    { day: 3, from: "13:00", to: "18:00" },
    { day: 6, from: "07:00", to: "13:00" },
  ]);
  assert.deepEqual(parseHours("(der neue Wochenmarkt wird ca. 09/2025 - 04/2026 eröffnet!)"), []);
});

test("markets keep their hours; wholesale and not-yet-open ones are left out", () => {
  const riem = marketSouvenir(feature("maerkte.656", { rubrik: "Wochenmarkt", inhalt: "Wochenmarkt Messestadt Riem, Öffnungszeiten: Freitag, 10:00 - 18:00", adresse: "Willy-Brandt-Platz", link: "https://example.org/markets" }, [11.69, 48.13]));
  assert.equal(riem.name, "Wochenmarkt Messestadt Riem");
  assert.equal(riem.category, "food");
  assert.equal(riem.description, "Weekly market · Fridays 10:00–18:00 · Willy-Brandt-Platz");
  assert.deepEqual([riem.lat, riem.lon], [48.13, 11.69]);
  const viktualien = marketSouvenir(feature("maerkte.1", { rubrik: "Ständiger Markt", inhalt: "Viktualienmarkt", adresse: "Viktualienmarkt (Stadtzentrum)" }));
  assert.equal(viktualien.hours, undefined);
  assert.equal(viktualien.description, "Permanent market · Viktualienmarkt (Stadtzentrum)");
  assert.equal(marketSouvenir(feature("maerkte.2", { rubrik: "Großmarkt", inhalt: "Großmarkthalle" })), null);
  assert.equal(marketSouvenir(feature("maerkte.3", { rubrik: "Wochenmarkt", inhalt: "Wochenmarkt Freiham, Öffnungszeiten: (wird eröffnet!)" })), null);

  // Friday 28 November 2026, Munich time (UTC+1).
  assert.equal(availableAt(riem, at("2026-11-27T11:00:00+01:00")), true);
  assert.equal(availableAt(riem, at("2026-11-27T18:00:00+01:00")), false);
  assert.equal(availableAt(riem, at("2026-11-28T11:00:00+01:00")), false);
  assert.equal(availableAt(viktualien, at("2026-11-28T03:00:00+01:00")), true);
});

test("Christmas markets are in season only between their dates", () => {
  const market = christmasSouvenir(feature("x.7", { marktname: "Munich Christkindlmarkt", beschreibung: "Traditional market with stalls and mulled wine.", date: "November 20 to December 24, 2026", adress: "Marienplatz", stadtbezirk: "Altstadt-Lehel", website: "https://example.org/x", startdate: "2026-11-20", enddate: "2026-12-24" }));
  assert.equal(market.category, "food");
  assert.deepEqual(market.season, { from: "2026-11-20", to: "2026-12-24" });
  assert.equal(availableAt(market, at("2026-11-19T12:00:00+01:00")), false);
  assert.equal(availableAt(market, at("2026-11-20T00:30:00+01:00")), true);
  assert.equal(availableAt(market, at("2026-12-24T23:00:00+01:00")), true);
  assert.equal(availableAt(market, at("2026-12-25T09:00:00+01:00")), false);
  const rink = christmasSouvenir(feature("x.1", { marktname: "Eiszauber", beschreibung: "Mobile ice rink with a changing program.", startdate: "2026-11-13", enddate: "2027-01-10" }));
  assert.equal(rink.category, "together");
  assert.equal(christmasSouvenir(feature("x.2", { marktname: "" })), null);
});

test("a street is kept only when the city explains its name", () => {
  const long = "Willy Brandt, geb. 18.12.1913 in Lübeck, gest. 08.10.1992 in Unkel, Politiker. " + "Er war Bundeskanzler der Bundesrepublik. ".repeat(12);
  const street = streetSouvenir(feature("s.9", { strassenname: "Willy-Brandt-Platz", namenserlaeuterung: long, sb_name: "Trudering-Riem", jahr: 1996 }));
  assert.equal(street.category, "history");
  assert.equal(street.kind, "story");
  assert.equal(street.namedIn, 1996);
  assert.ok(street.description.length <= 322 && street.description.endsWith("."), street.description);
  assert.equal(streetSouvenir(feature("s.1", { strassenname: "Weinstraße", namenserlaeuterung: null, jahr: 1100 })), null);
});
