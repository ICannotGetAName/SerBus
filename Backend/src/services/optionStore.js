// Trips that were offered to a user and can still be chosen. Kept in memory:
// an offer is only good for a few minutes anyway.
import { randomUUID } from "node:crypto";
import config from "../config.js";

const offers = new Map();

function prune(now) {
  for (const [id, offer] of offers) {
    if (now - offer.offeredAt > config.OPTION_TTL_MS) offers.delete(id);
  }
}

// offer: { userId, recipientId, mode, legs, recorded, target }
export function keepOption(offer, now) {
  prune(now);
  const id = randomUUID();
  offers.set(id, { ...offer, offeredAt: now });
  return id;
}

export function takeOption(id, userId, now) {
  prune(now);
  const offer = offers.get(id);
  return offer && offer.userId === userId ? offer : null;
}
