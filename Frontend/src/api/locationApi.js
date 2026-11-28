import { request } from "./apiClient.js";

export const searchLocations = (query) => request(`/locations?query=${encodeURIComponent(query)}`);
