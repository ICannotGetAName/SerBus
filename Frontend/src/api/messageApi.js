import { request } from "./apiClient.js";

export const fetchMessages = () => request("/messages");
export const fetchMessage = (id) => request(`/messages/${id}`);
// The routes a message to this person could take right now.
export const fetchOptions = (recipientId) => request(`/messages/options?recipientId=${recipientId}`);
// payload: { optionId, body, demo, pickUp, souvenirCategories, replyTo }
export const sendMessage = (payload) => request("/messages", { method: "POST", body: payload });
export const delayMessage = (id, minutes) =>
  request(`/messages/${id}/delay`, { method: "POST", body: minutes ? { minutes } : {} });
// Marks every arrived message from this person as read by me.
export const markRead = (senderId) => request("/messages/read", { method: "POST", body: { senderId } });
export const fetchMeta = () => request("/meta");
