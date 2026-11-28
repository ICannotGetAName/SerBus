import { request } from "./apiClient.js";

export const login = (username) => request("/auth/login", { method: "POST", body: { username } });
