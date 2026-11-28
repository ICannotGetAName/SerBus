import { test } from "node:test";
import assert from "node:assert/strict";
import { tourismPhoto, matchingArticle, commonsPhoto, officialPagePhoto } from "../src/services/placePhotos.js";

test("tourism photos keep the image's own attribution and licence", () => {
  const photo = tourismPhoto({ "image-contentUrl": "https://example.org/park.jpg", "image-license": "https://creativecommons.org/publicdomain/zero/1.0/", "image-author-givenName": "München", "image-author-familyName": "Tourismus" });
  assert.equal(photo.author, "München Tourismus");
  assert.equal(photo.license, "CC0 1.0");
  assert.equal(tourismPhoto({ "image-contentUrl": "https://example.org/park.jpg" }), null);
});

test("photo matching rejects a same-name place in another city and ambiguous articles", () => {
  const place = { name: "Hofgarten", lat: 48.142, lon: 11.58 };
  const page = { title: "Hofgarten (München)", pageimage: "Hofgarten_Muenchen.jpg", coordinates: [{ lat: 48.142, lon: 11.58, globe: "earth" }] };
  assert.equal(matchingArticle(place, page), true);
  assert.equal(matchingArticle(place, { ...page, coordinates: [{ lat: 50, lon: 10, globe: "earth" }] }), false);
  assert.equal(matchingArticle(place, { ...page, title: "Englischer Garten" }), false);
  assert.equal(matchingArticle(place, { ...page, pageprops: { disambiguation: "" } }), false);
  assert.equal(matchingArticle(place, { ...page, pageimage: "Wappen.svg" }), false);
  assert.equal(matchingArticle(place, { ...page, pageimage: "Karte_Hofgarten_Muenchen.png" }), false);
  assert.equal(matchingArticle(place, { ...page, coordinates: [] }), false);
});

test("Commons credits are plain text and unlicensed images are skipped", () => {
  const page = { imageinfo: [{ mime: "image/jpeg", thumburl: "https://upload.wikimedia.org/photo.jpg", descriptionurl: "https://commons.wikimedia.org/wiki/File:Photo.jpg", extmetadata: { Artist: { value: '<a href="/">A &amp; B</a>' }, LicenseShortName: { value: "CC BY-SA 4.0" }, LicenseUrl: { value: "https://creativecommons.org/licenses/by-sa/4.0/" } } }] };
  const photo = commonsPhoto(page);
  assert.equal(photo.author, "A & B");
  assert.equal(photo.license, "CC BY-SA 4.0");
  assert.equal(commonsPhoto({ imageinfo: [{ ...page.imageinfo[0], extmetadata: {} }] }), null);
  assert.equal(commonsPhoto({ imageinfo: [{ ...page.imageinfo[0], mime: "image/svg+xml" }] }), null);
});

test("official pages use the event image and its actual small rendition, keeping the credit", () => {
  const html = '<meta property="og:image" content="https://www.muenchen.de/styles/facebook/event.jpg?h=1&amp;x=2"><main><img src="/logo.svg" width="300" height="200"><img src="/styles/small/event.jpg.webp" width="320" height="213"><div class="m-media-image__credits">City / Photographer</div></main>';
  const photo = officialPagePhoto(html, "https://www.muenchen.de/events/art");
  assert.equal(photo.url, "https://www.muenchen.de/styles/small/event.jpg.webp");
  assert.equal(photo.sourceUrl, "https://www.muenchen.de/events/art");
  assert.equal(photo.author, "City / Photographer");
  assert.equal(photo.license, "Publisher image · see source");
});

test("official homepage images resolve relative URLs and skip logos and unsafe links", () => {
  const url = "https://example.org/event/";
  assert.equal(officialPagePhoto('<img src="logo.png" width="300" height="200"><img src="poster.jpg" width="900" height="400">', url).url, "https://example.org/event/poster.jpg");
  assert.equal(officialPagePhoto('<meta property="og:image" content="javascript:alert(1)"><img src="logo.png" width="300" height="200">', url), null);
  assert.equal(officialPagePhoto('<img src="icon.png" width="20" height="20">', url), null);
});
