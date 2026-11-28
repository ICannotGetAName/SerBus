import { request } from "./apiClient.js";

export const fetchMe = () => request("/users/me");
// patch: any of { hasTicket, gps: { lat, lon } | null, home: place | null }
export const updateMe = (patch) => request("/users/me", { method: "PATCH", body: patch });
// Carbon the signed-in person's delivered letters saved against driving.
export const fetchEco = () => request("/users/me/eco");
