import { request } from "./apiClient.js";

export const fetchMe = () => request("/users/me");
// patch: any of { hasTicket, gps: { lat, lon } | null, home: place | null }
export const updateMe = (patch) => request("/users/me", { method: "PATCH", body: patch });
