import config from "../config.js";

// GET a JSON document from an external service, with a timeout.
export async function getJson(url) {
  if (config.OFFLINE) throw new Error("offline mode");
  const res = await fetch(url, {
    headers: { "User-Agent": config.HTTP_USER_AGENT, Accept: "application/json" },
    signal: AbortSignal.timeout(config.HTTP_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`${res.status} from ${new URL(url).host}`);
  return res.json();
}
