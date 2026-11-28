import { request } from "./apiClient.js";

// friends: [{ id, username, hasLocation }]
export const fetchFriends = () => request("/friends");
// Adds a friend by exact username; both people become friends straight away.
export const addFriend = (username) => request("/friends", { method: "POST", body: { username } });
