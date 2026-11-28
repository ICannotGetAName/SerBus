// Read event/venue HTML only; save image links, never image files.
import fs from "node:fs";
import config from "./config.js";
import { officialPagePhoto } from "./services/placePhotos.js";

const documents = [
  { path: config.EVENTS_FILE, key: "events" },
  { path: config.SOUVENIRS_FILE, key: "souvenirs" },
].map((document) => ({ ...document, data: JSON.parse(fs.readFileSync(document.path, "utf8")) }));
const refresh = process.argv.includes("--refresh");
const now = new Date().toISOString();
const jobs = new Map();
const save = () => {
  for (const doc of documents) fs.writeFileSync(doc.path, JSON.stringify(doc.data, null, 1) + "\n");
};
for (const doc of documents) for (const item of doc.data[doc.key] || []) {
  // Dataset landing pages are shared by hundreds of streets/markets; their
  // logos and generic covers are not images of those individual places.
  if (!/^https?:\/\//i.test(item.url || "") || new URL(item.url).hostname === "opendata.muenchen.de") continue;
  if (item.photo && !refresh) continue;
  if (!refresh && item.pagePhotoCheckedAt && Date.now() - Date.parse(item.pagePhotoCheckedAt) < 7 * 86400000) continue;
  if (!jobs.has(item.url)) jobs.set(item.url, []);
  jobs.get(item.url).push(item);
}

async function main() {
  const queue = [...jobs];
  let completed = 0;
  let found = 0;
  let failures = 0;
  const limitedHosts = new Set();
  async function worker() {
    while (queue.length) {
      const [url, items] = queue.shift();
      if (limitedHosts.has(new URL(url).hostname)) continue;
      try {
        const res = await fetch(url, { signal: AbortSignal.timeout(12000), headers: { "User-Agent": config.HTTP_USER_AGENT } });
        if (!res.ok) {
          if (res.status === 429 || res.status === 503) limitedHosts.add(new URL(url).hostname);
          throw new Error(`HTTP ${res.status}`);
        }
        if (!/text\/html|application\/xhtml/i.test(res.headers.get("content-type") || "")) throw new Error("Not an HTML page");
        const photo = officialPagePhoto(await res.text(), res.url);
        for (const item of items) {
          if (photo) { item.photo = photo; found++; }
          item.pagePhotoCheckedAt = now;
        }
      } catch (error) {
        failures++;
        console.error(`${url}: ${error.message}; existing data kept`);
      }
      completed++;
      save();
      if (completed % 10 === 0) console.log(`${completed}/${jobs.size} pages checked; ${found} records gained photos`);
    }
  }
  await Promise.all([worker(), worker(), worker()]);
  for (const doc of documents) console.log(`${doc.key}: ${(doc.data[doc.key] || []).filter((s) => s.photo).length}/${doc.data[doc.key].length} with photo URLs`);
  console.log(`${found} records gained publisher images; ${failures} page requests failed. No image files downloaded.`);
}
main().catch((error) => { console.error(error.message); process.exitCode = 1; });
