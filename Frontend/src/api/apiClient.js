import config from "../config.js";

const STORAGE_KEY = "serbus.user";

export function storedUser() {
  try {
    let saved = sessionStorage.getItem(STORAGE_KEY);
    if (saved === null) {
      // A fresh tab starts with the last login. After that this tab owns its identity.
      saved = localStorage.getItem(STORAGE_KEY) ?? "null";
      sessionStorage.setItem(STORAGE_KEY, saved);
    }
    return JSON.parse(saved);
  } catch {
    return null;
  }
}

export function storeUser(user, rememberLogin = false) {
  const previousId = storedUser()?.id;
  const serialized = JSON.stringify(user);
  sessionStorage.setItem(STORAGE_KEY, serialized);
  let rememberedId;
  try {
    rememberedId = JSON.parse(localStorage.getItem(STORAGE_KEY))?.id;
  } catch { /* The next explicit login replaces an invalid saved account. */ }
  if (rememberLogin || (previousId != null && previousId === rememberedId)) {
    if (user) localStorage.setItem(STORAGE_KEY, serialized);
    else localStorage.removeItem(STORAGE_KEY);
  }
}

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

// Sends a request to the backend as the logged-in user and returns the JSON body.
export async function request(path, { method = "GET", body } = {}) {
  const user = storedUser();
  let res;
  try {
    res = await fetch(config.API_BASE_URL + path, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(user ? { "X-User-Id": String(user.id) } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError("Cannot reach the server. Is the backend running?", 0);
  }
  let data = null;
  try {
    data = await res.json();
  } catch {
    // A missing or non-JSON body is handled below through the status code.
  }
  if (!res.ok) {
    throw new ApiError(data?.message || `Request failed (${res.status})`, res.status);
  }
  return data;
}
