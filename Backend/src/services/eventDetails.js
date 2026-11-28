// Extract only information present on the official event page. Missing facts
// remain null. This runs during snapshot refresh, never during message sending.
import config from "../config.js";
import { officialPagePhoto } from "./placePhotos.js";

function plain(html = "") {
  return String(html)
    .replace(/<script\b[\s\S]*?<\/script>|<style\b[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;|&#160;/g, " ").replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&#x([a-f\d]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/\s+/g, " ").trim();
}

function attributes(tag) {
  return Object.fromEntries([...tag.matchAll(/([\w:-]+)\s*=\s*(["'])(.*?)\2/gs)].map((m) => [m[1].toLowerCase(), m[3]]));
}

function schemaEvent(html) {
  const events = [];
  function visit(node) {
    if (Array.isArray(node)) return node.forEach(visit);
    if (!node || typeof node !== "object") return;
    if ([node["@type"]].flat().some((type) => typeof type === "string" && /Event$/.test(type))) events.push(node);
    if (node["@graph"]) visit(node["@graph"]);
    if (node.mainEntity) visit(node.mainEntity);
  }
  for (const script of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if (attributes(script[1]).type !== "application/ld+json") continue;
    try { visit(JSON.parse(script[2])); } catch { /* Ignore invalid publisher JSON. */ }
  }
  return events[0] || {};
}

function shortDescription(text) {
  const value = plain(text);
  if (!value || /^(?:alle|weitere|hier (?:findet|gibt))\s*(?:infos|informationen)|^(?:alles zum|mehr (?:infos|informationen)|find out more)/i.test(value)) return null;
  const words = value.split(/\s+/);
  return words.length <= 24 ? value : `${words.slice(0, 24).join(" ")}…`;
}

const numberWords = { sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10, elf: 11, zwölf: 12, zwoelf: 12, dreizehn: 13, vierzehn: 14, fünfzehn: 15, sechzehn: 16, siebzehn: 17, achtzehn: 18 };
const ageNumber = (value) => numberWords[value?.toLowerCase()] ?? Number(value);

export function extractEventDetails(html, sourceUrl, now = Date.now()) {
  const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1] || html;
  const schema = schemaEvent(main);
  // The JSON-LD block is sometimes in <head>, outside the visible article.
  const structured = Object.keys(schema).length ? schema : schemaEvent(html);
  const intro = main.match(/<p\b[^>]*itemprop=["']description["'][^>]*>([\s\S]*?)<\/p>/i)?.[1] || "";
  const paragraphs = [...main.matchAll(/<div\b[^>]*class=["'][^"']*\bm-content\b[^"']*["'][^>]*>([\s\S]*?)<\/div>/gi)]
    .flatMap((m) => [...m[1].matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)].map((p) => plain(p[1]))).slice(0, 4);
  const article = plain([intro, paragraphs[0] || ""].join(" "));
  const headline = plain(main.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1] || structured.name || "");
  const meta = [...html.matchAll(/<meta\b[^>]*>/gi)].map((m) => attributes(m[0]));
  const descriptionOptions = [
    [meta.find((m) => m.name === "description")?.content, 'meta[name="description"]'],
    [structured.description, 'script[type="application/ld+json"] Event.description'],
    [intro, '[itemprop="description"]'],
    [paragraphs[0], ".m-content p"],
  ];
  let description = null;
  const factSources = {};
  for (const [text, selector] of descriptionOptions) {
    if (plain(text || "") === headline || plain(text || "") === plain(structured.name || "")) continue;
    description = shortDescription(text || "");
    if (description) { factSources.description = { url: sourceUrl, selector }; break; }
  }
  // A narrow factual template works for Christmas craft workshops without an
  // LLM. Both the activity and its subject must appear in the article itself.
  if (/bastel|werkstatt|workshop|craft/i.test(headline) && /bastel|craft/i.test(article) && /weihnachtsgeschenk|christmas gifts/i.test(article)) {
    description = "Christmas craft workshop where children make their own gifts.";
    factSources.description = { url: sourceUrl, selector: '[itemprop="description"], .m-content p', method: "craft-activity-rule" };
  }

  const facts = { audience: null, admission: null, registration: null };
  const age = article.match(/(?:kinder|children|schulkinder|aged|alter)[^.!?]{0,35}?(\d{1,2}|sechs|sieben|acht|neun|zehn|elf|zwölf|zwoelf)\s*(?:bis|–|-|to|und)\s*(\d{1,2}|zwölf|zwoelf|dreizehn|vierzehn|fünfzehn|sechzehn|siebzehn|achtzehn)\s*(?:jahren?|years?)/i);
  const schemaAge = typeof structured.typicalAgeRange === "string" && /^(\d{1,2})\s*[-–]\s*(\d{1,2})$/.exec(structured.typicalAgeRange);
  const range = age || schemaAge;
  if (range && ageNumber(range[1]) <= ageNumber(range[2])) {
    facts.audience = `${ageNumber(range[1])}–${ageNumber(range[2])} years`;
    factSources.audience = { url: sourceUrl, selector: age ? '[itemprop="description"], .m-content p' : "Event.typicalAgeRange" };
  }

  const offers = [structured.offers || []].flat();
  const prices = offers.map((offer) => offer?.price ?? offer?.priceSpecification?.price)
    .filter((price) => (typeof price === "number" && Number.isFinite(price)) || (typeof price === "string" && /^\d+(?:[.,]\d+)?$/.test(price.trim())));
  const explicitFree = structured.isAccessibleForFree === true || (prices.length > 0 && prices.every((price) => Number(price) === 0));
  const sentences = article.split(/[.!?]/);
  const visibleFree = sentences.some((sentence) => /\b(?:eintritt|teilnahme|angebot)\s+(?:ist\s+)?(?:kostenlos|kostenfrei|frei)\b|\bfree admission\b/i.test(sentence) && !/nicht\s+(?:kostenlos|kostenfrei)|kein(?:en)?\s+freien?\s+eintritt/i.test(sentence));
  if (structured.isAccessibleForFree !== false && (explicitFree || visibleFree)) {
    facts.admission = "Free";
    factSources.admission = { url: sourceUrl, selector: explicitFree ? "Event.isAccessibleForFree / Event.offers" : '[itemprop="description"], .m-content p' };
  }
  const notRequired = /(?:keine|ohne)\s+anmeldung|anmeldung\s+(?:ist\s+)?nicht\s+(?:erforderlich|nötig|notwendig)|no registration (?:required|needed)/i.test(article);
  const required = /anmeldung\s+(?:ist\s+)?(?:erforderlich|notwendig|nötig)|(?:vorher|vorab)\s+anmelden|muss[^.!?]{0,35}anmelden|nur\s+mit\s+anmeldung|registration (?:is )?required|advance booking required/i.test(article);
  if (required !== notRequired) {
    facts.registration = required ? "Advance registration required" : "No registration required";
    factSources.registration = { url: sourceUrl, selector: '[itemprop="description"], .m-content p' };
  }
  const photo = officialPagePhoto(html, sourceUrl);
  return { description, facts, factSources, ...(photo ? { photo } : {}), detailsFetchedAt: new Date(now).toISOString(), extractionMethod: "official-page-rules" };
}

export async function enrichEvents(events, { fetchPage, now = Date.now() } = {}) {
  const getPage = fetchPage || (async (url) => {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" || !["www.muenchen.de", "muenchen.de"].includes(parsed.hostname)) throw new Error("Not an official event URL");
    const response = await fetch(url, { headers: { "User-Agent": config.HTTP_USER_AGENT }, signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error(`Event detail HTTP ${response.status}`);
    return response.text();
  });
  const cache = new Map();
  const results = [];
  for (const event of events) {
    if (!cache.has(event.url)) {
      try { cache.set(event.url, extractEventDetails(await getPage(event.url), event.url, now)); }
      catch { cache.set(event.url, null); }
    }
    const details = cache.get(event.url);
    // Retain previously verified details when a publisher is temporarily down.
    results.push(details ? { ...event, ...details, detailsFetchFailed: false } : { ...event, detailsFetchFailed: true });
  }
  return results;
}
