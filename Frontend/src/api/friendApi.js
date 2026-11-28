import { request } from "./apiClient.js";

// Accepted friends, incoming requests and outgoing requests.
export const fetchFriends = () => request("/friends");
// Request friendship by username; a request in the opposite direction is accepted.
export const addFriend = (username) => request("/friends", { method: "POST", body: { username } });
export const answerFriendRequest = (userId, accept) => request(`/friends/requests/${userId}`, { method: "POST", body: { accept } });
export const withdrawFriendRequest = (userId) => request(`/friends/requests/${userId}`, { method: "DELETE" });
export const removeFriend = (userId) => request(`/friends/${userId}`, { method: "DELETE" });
