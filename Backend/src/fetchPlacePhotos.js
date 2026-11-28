// Finds real place photos and saves URL/credit metadata in the city snapshot.
// Re-running reuses results for 30 days. --refresh checks them again.
import fs from "node:fs";
import { setTimeout as pause } from "node:timers/promises";
import config from "./config.js";
import { SOURCES, parseCsv } from "./services/cityData.js";
import { tourismPhoto, matchingArticle, commonsPhoto } from "./services/placePhotos.js";

const snapshot = JSON.parse(fs.readFileSync(config.SOUVENIRS_FILE, "utf8"));
const now = new Date().toISOString();
const refresh = process.argv.includes("--refresh");
const pending = snapshot.souvenirs.filter((place) => refresh || !place.photoCheckedAt || Date.now() - Date.parse(place.photoCheckedAt) > 30 * 86400000);
const save = () => fs.writeFileSync(config.SOUVENIRS_FILE, JSON.stringify(snapshot, null, 1) + "\n");
async function get(url, text = false) {
  const response = await fetch(url, { signal: AbortSignal.timeout(20000), headers: { "User-Agent": "SerbusHackathon/1.0 (Munich place-photo metadata)" } });
  if (!response.ok) {
    const error = new Error(`HTTP ${response.status}: ${new URL(url).hostname}`);
    error.status = response.status;
    throw error;
  }
  const data = text ? await response.text() : await response.json();
  if (data.error) throw new Error(data.error.info || data.error.code);
  return data;
}
const wiki = async (host, params) => {
  await pause(2000);
  return get(`https://${host}/w/api.php?${new URLSearchParams({ action: "query", format: "json", formatversion: "2", maxlag: "5", ...params })}`);
};
const titlesFor = (place) => [`${place.name} (München)`, place.name].map((name) => name.replace(/[|\n\r]/g, " ").slice(0, 200));

async function main() {
  if (!pending.length) { console.log("Photo metadata is already cached; use --refresh to check again."); return; }
  // The official CSV already contains photographs for some tourist sights.
  try {
    const entry = await get(SOURCES.poi.api);
    const csv = entry.result.resources.find((r) => String(r.format).toUpperCase() === "CSV");
    if (!csv) throw new Error("No tourism CSV resource");
    const photos = new Map(parseCsv(await get(csv.url, true)).map((row) => [`poi-${row["@id"]}`, tourismPhoto(row)]));
    for (const place of pending) if (photos.get(place.id)) {
      place.photo = photos.get(place.id);
      place.photoCheckedAt = now;
    }
    console.log(`Official tourism photos: ${pending.filter((s) => s.photoCheckedAt === now).length}`);
    save();
  } catch (error) { console.error(`Tourism photos unavailable: ${error.message}`); }

  const remaining = pending.filter((place) => place.photoCheckedAt !== now);
  for (let i = 0; i < remaining.length; i += 20) {
    const batch = remaining.slice(i, i + 20);
    try {
      const data = await wiki("de.wikipedia.org", { titles: [...new Set(batch.flatMap(titlesFor))].join("|"), redirects: "1", prop: "pageimages|coordinates|pageprops", piprop: "name", pilicense: "free", ppprop: "disambiguation", colimit: "max" });
      const matches = batch.map((place) => ({ place, page: (data.query?.pages || []).find((page) => matchingArticle(place, page)) }));
      const files = [...new Set(matches.filter((m) => m.page).map((m) => `File:${m.page.pageimage}`))];
      const photos = new Map();
      // Credits can be expensive: query only five files at a time.
      for (let f = 0; f < files.length; f += 5) {
        const info = await wiki("commons.wikimedia.org", { titles: files.slice(f, f + 5).join("|"), prop: "imageinfo", iiprop: "url|mime|extmetadata", iiurlwidth: "160", iiextmetadatafilter: "Artist|Credit|LicenseShortName|LicenseUrl" });
        for (const page of info.query?.pages || []) photos.set(page.title.replace(/^File:/, "").replace(/_/g, " "), commonsPhoto(page));
      }
      for (const { place, page } of matches) {
        const photo = page && photos.get(page.pageimage.replace(/_/g, " "));
        if (photo) place.photo = { ...photo, matchedPlace: page.title };
        place.photoCheckedAt = now;
      }
      save();
      console.log(`Checked ${Math.min(i + 20, remaining.length)}/${remaining.length}; ${snapshot.souvenirs.filter((s) => s.photo).length} photo links saved`);
    } catch (error) {
      console.error(`Batch ${i / 20 + 1}: ${error.message}; existing photos kept`);
      if (error.status === 429 || error.status === 503 || /lag|limit/i.test(error.message)) {
        console.error("Stopped to respect the source's rate limit; rerun later to continue from cached results.");
        break;
      }
    }
  }
  console.log(`Done: ${snapshot.souvenirs.filter((s) => s.photo).length}/${snapshot.souvenirs.length} places have photo URLs. No image files downloaded.`);
}

main().catch((error) => { console.error(error.message); process.exitCode = 1; });
