import { test } from "node:test";
import assert from "node:assert/strict";
import { extractEventDetails, enrichEvents } from "../src/services/eventDetails.js";

const url = "https://www.muenchen.de/veranstaltungen/kinder/workshop";
const article = (intro, body = "", head = "", title = "Workshop") => `${head}<main><h1>${title}</h1><p itemprop="description">${intro}</p><div class="m-content"><p>${body}</p></div></main>`;

test("extracts a children's craft activity, age, free admission and required booking with source pointers", () => {
  const html = article("Das Angebot ist kostenlos. Wer dabei sein will, muss sich vorher anmelden.", "Kinder von 6 bis 12 Jahren basteln eigene Weihnachtsgeschenke.");
  const details = extractEventDetails(html, url, 0);
  assert.equal(details.description, "Christmas craft workshop where children make their own gifts.");
  assert.deepEqual(details.facts, { audience: "6–12 years", admission: "Free", registration: "Advance registration required" });
  for (const field of ["description", "audience", "admission", "registration"]) {
    assert.equal(details.factSources[field].url, url);
    assert.ok(details.factSources[field].selector);
  }
});

test("uses JSON-LD facts when the visible page has no facts", () => {
  const html = article("An exhibition.", "", `<script type="application/ld+json">${JSON.stringify({ "@graph": [{ "@type": "Event", typicalAgeRange: "6-12", offers: { price: "0", priceCurrency: "EUR" } }] })}</script>`);
  assert.equal(extractEventDetails(html, url).facts.admission, "Free");
  assert.equal(extractEventDetails(html, url).facts.audience, "6–12 years");
});

test("unknown facts stay unknown and a blank price does not mean free", () => {
  const html = article("An exhibition.", "", '<script type="application/ld+json">{"@type":"Event","offers":{"price":" "}}</script>');
  assert.deepEqual(extractEventDetails(html, url).facts, { audience: null, admission: null, registration: null });
  assert.equal(extractEventDetails(article("Alle Infos zum Event"), url).description, null);
});

test("does not turn a free add-on workshop into free admission for the entire market", () => {
  const html = article("Ein Weihnachtsmarkt mit einer kostenlosen Himmelswerkstatt.", "Kinder basteln in der Himmelswerkstatt Weihnachtsgeschenke.", "", "Christkindlmarkt");
  const result = extractEventDetails(html, url);
  assert.equal(result.facts.admission, null);
  assert.notEqual(result.description, "Christmas craft workshop where children make their own gifts.");
});

test("preserves ordinal dates in descriptions and handles contradictory booking text conservatively", () => {
  const description = "Ausstellung ab 18. November 2026 im Museum.";
  const result = extractEventDetails(article("Anmeldung erforderlich. Keine Anmeldung notwendig.", "", `<meta name="description" content="${description}">`), url);
  assert.equal(result.description, description);
  assert.equal(result.facts.registration, null);
});

test("enriches a URL once, preserves dates and coordinates, and retains verified details on fetch failure", async () => {
  let calls = 0;
  const event = { url, date: "2026-11-28", lat: 48.137, lon: 11.576 };
  const enriched = await enrichEvents([event, { ...event, startTime: "16:30" }], { fetchPage: async () => { calls++; return article("Eintritt frei."); } });
  assert.equal(calls, 1);
  assert.equal(enriched[0].facts.admission, "Free");
  assert.equal(enriched[0].lat, event.lat);
  assert.equal(enriched[0].date, event.date);
  const failed = await enrichEvents(enriched, { fetchPage: async () => { throw new Error("unavailable"); } });
  assert.equal(failed[0].facts.admission, "Free");
  assert.equal(failed[0].detailsFetchFailed, true);
});
