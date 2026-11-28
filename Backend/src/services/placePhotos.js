// Photo metadata only. Image bytes are loaded by the browser, never downloaded
// into the project. A Commons match needs both a place name and nearby coordinates.
import { haversineM } from "../../../shared/tripEngine.js";

const webUrl = (value) => /^https?:\/\//i.test(value || "");
const plain = (value) => String(value || "").replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, " ").trim();
const placeName = (value) => String(value).toLowerCase().replace(/\b(münchen|munich|der|die|das)\b/g, "").normalize("NFKD").replace(/ß/g, "ss").replace(/[^a-z0-9]/g, "");

function attributes(tag) {
  return Object.fromEntries([...tag.matchAll(/([\w:-]+)\s*=\s*(["'])(.*?)\2/gs)].map((m) => [m[1].toLowerCase(), m[3].replace(/&amp;/g, "&")]));
}

// The image published for this exact page: event poster, sharing image or
// article hero. Skip logos, tiny decorative assets and unrelated card images.
export function officialPagePhoto(html, sourceUrl) {
  const absolute = (value) => {
    try { const url = new URL(value, sourceUrl); return webUrl(url.href) ? url.href : null; } catch { return null; }
  };
  const usable = (value) => value && !/(?:logo|placeholder|default[-_]?image|sprite|favicon|\.svg(?:\?|$))/i.test(value);
  const meta = [...html.matchAll(/<meta\b[^>]*>/gi)].map((m) => attributes(m[0]));
  const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1] || html;
  const images = [...main.matchAll(/<img\b[^>]*>/gi)].map((m) => attributes(m[0]));
  const shared = meta.find((m) => ["og:image", "og:image:url", "twitter:image"].includes(m.property || m.name) && usable(m.content))?.content;
  let url = shared ? absolute(shared) : null;
  // Use the publisher's actual small rendition of that same image, if present.
  if (shared && url) {
    const file = new URL(url).pathname.split("/").at(-1).replace(/\.webp$/, "");
    const small = images.find((image) => image.src && new URL(absolute(image.src) || sourceUrl).pathname.split("/").at(-1).replace(/\.webp$/, "") === file);
    if (small) url = absolute(small.src);
  } else {
    const hero = images.find((image) => usable(image.src) && !/logo|icon|avatar/i.test(image.alt || "") && Number(image.width) >= 200 && Number(image.height) >= 100);
    url = hero ? absolute(hero.src) : null;
  }
  if (!url) return null;
  const credit = main.match(/<div\b[^>]*class=["'][^"']*\bm-media-image__credits\b[^"']*["'][^>]*>([\s\S]*?)<\/div>/i)?.[1] ||
    main.match(/<figcaption\b[^>]*>([\s\S]*?)<\/figcaption>/i)?.[1] || "";
  return {
    url,
    sourceUrl,
    source: new URL(sourceUrl).hostname,
    ...(plain(credit) ? { author: plain(credit).slice(0, 600) } : {}),
    // A sharing image is not automatically CC0. Keep the publisher's page
    // as the source of rights and credit information.
    license: "Publisher image · see source",
  };
}

export function tourismPhoto(row) {
  if (!webUrl(row["image-contentUrl"]) || !webUrl(row["image-license"])) return null;
  return {
    url: row["image-contentUrl"],
    sourceUrl: "https://opendata.muenchen.de/dataset/touristische-points-of-interests-poi-muenchen",
    source: "München Tourismus",
    author: plain(`${row["image-author-givenName"] || ""} ${row["image-author-familyName"] || ""}`),
    license: row["image-license"].includes("/zero/") ? "CC0 1.0" : row["image-license"],
    licenseUrl: row["image-license"],
  };
}

export function matchingArticle(place, page) {
  if (page.missing || page.pageprops?.disambiguation !== undefined || !page.pageimage || !/\.(jpe?g|png|webp)$/i.test(page.pageimage)) return false;
  if (/(?:^|[\s_.-])(logo|wappen|karte|map|plan|coat.of.arms)(?:[\s_.-]|$)/i.test(page.pageimage)) return false;
  const expected = placeName(place.name);
  const actual = placeName(page.title);
  if (expected.length < 4 || !(actual.includes(expected) || expected.includes(actual) && actual.length >= 6)) return false;
  return page.coordinates?.some((point) => point.globe === "earth" && Number.isFinite(point.lat) && Number.isFinite(point.lon) &&
    haversineM([place.lat, place.lon], [point.lat, point.lon]) <= 1500) || false;
}

export function commonsPhoto(page) {
  const info = page.imageinfo?.[0];
  const meta = info?.extmetadata || {};
  if (!info || !/^image\/(jpeg|png|webp)$/.test(info.mime) || !webUrl(info.thumburl) || !webUrl(info.descriptionurl)) return null;
  const license = plain(meta.LicenseShortName?.value);
  const licenseUrl = meta.LicenseUrl?.value;
  if (!license || !(webUrl(licenseUrl) || /public domain|^CC0/i.test(license))) return null;
  return {
    url: info.thumburl,
    sourceUrl: info.descriptionurl,
    source: "Wikimedia Commons",
    author: plain(meta.Artist?.value || meta.Credit?.value),
    license,
    ...(webUrl(licenseUrl) ? { licenseUrl } : {}),
  };
}
