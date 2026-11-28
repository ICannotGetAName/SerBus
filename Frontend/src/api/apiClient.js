import config from "../config.js";

const STORAGE_KEY = "postbahn.user";

export function storedUser() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY));
  } catch {
    return null;
  }
}

export function storeUser(user) {
  if (user) localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
  else localStorage.removeItem(STORAGE_KEY);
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
