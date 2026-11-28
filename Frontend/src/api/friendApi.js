import { request } from "./apiClient.js";

// { friends: [{ id, username, hasLocation }], incoming: [{ id, username }], outgoing: [...] }
// incoming: people who asked me; outgoing: people I asked and who have not answered.
export const fetchFriends = () => request("/friends");
// Asks someone to be friends, by exact username. -> { status: "requested" | "friends", user }
export const requestFriend = (username) => request("/friends", { method: "POST", body: { username } });
// Accepts or declines a request from that user.
export const answerRequest = (userId, accept) =>
  request(`/friends/requests/${userId}`, { method: "POST", body: { accept } });
// Takes back a request I sent.
export const withdrawRequest = (userId) => request(`/friends/requests/${userId}`, { method: "DELETE" });
// Ends a friendship, for both people.
export const removeFriend = (userId) => request(`/friends/${userId}`, { method: "DELETE" });
