import { test } from "node:test";
import assert from "node:assert/strict";
import { SPORTS_VENUE_SOURCES, matchSportsVenue, sportsVenueFromPage, fetchSportsVenues } from "../src/services/sportsVenues.js";

const poi = (name, extra = {}) => ({ name, type: "POI", place: "München", latitude: 48.14, longitude: 11.57, ...extra });
const page = (name) => `<meta name="description" content="Official venue information"><meta property="og:image" content="https://example.org/venue.jpg"><h1>${name}</h1>`;

test("the actual sports venue wins over its ticket office, stop or restaurant", () => {
  const source = SPORTS_VENUE_SOURCES[0];
  const stadium = poi("Städtisches Stadion an der Grünwalder Straße");
  assert.deepEqual(matchSportsVenue(source, [poi("Kasse Grünwalder Stadion"), stadium]), stadium);
  assert.equal(matchSportsVenue(source, [poi("Grünwalder Stadion", { type: "STATION" })]), null);
  assert.equal(matchSportsVenue(source, [poi("Grünwalder Stadion", { place: "Another city" })]), null);
});

test("sports venues remain permanent places in existing themes, with official content and photos", () => {
  for (const source of SPORTS_VENUE_SOURCES) {
    const result = sportsVenueFromPage(page(source.names[0]), source, poi(source.names[0]), 0);
    assert.equal(result.kind, "place");
    assert.ok(["history", "together"].includes(result.category));
    assert.equal(result.description, "Official venue information");
    assert.equal(result.url, source.page);
    assert.equal(result.photo.sourceUrl, source.page);
    assert.equal(result.date, undefined);
    assert.equal(result.season, undefined);
    assert.match(result.coordinateSource, /MVG/);
  }
  assert.throws(() => sportsVenueFromPage(page("An unrelated venue"), SPORTS_VENUE_SOURCES[0], poi("Grünwalder Stadion")), /title/);
  const stadium = sportsVenueFromPage('<meta property="og:title" content="München plant Ausbau des Grünwalder Stadions"><h1>Städtisches Stadion an der Grünwalder Straße</h1>', SPORTS_VENUE_SOURCES[0], poi("Städtisches Stadion an der Grünwalder Straße"));
  assert.equal(stadium.name, "Grünwalder Stadion");
  assert.equal(stadium.officialName, "Städtisches Stadion an der Grünwalder Straße");
});

test("refreshing sports sources keeps an earlier record when one official page fails", async () => {
  const saved = { id: "venue-gruenwalder-stadion", name: "Saved stadium", photo: { url: "https://example.org/saved.jpg" } };
  const records = await fetchSportsVenues([saved], {
    fetchPage: async (url) => {
      const source = SPORTS_VENUE_SOURCES.find((s) => s.page === url);
      if (source.key === "gruenwalder-stadion") throw new Error("Temporarily unavailable");
      return page(source.names[0]);
    },
    searchLocations: async (name) => [poi(name)],
  });
  assert.equal(records.length, 3);
  assert.deepEqual(records[0], saved);
  assert.ok(records.slice(1).every((s) => s.kind === "place" && s.photo));
});
