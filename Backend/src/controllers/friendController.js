import User from "../models/User.js";
import Friendship from "../models/Friendship.js";

// What a friend gets to know: whether a message could reach this person
// (`hasLocation`), and where they are, for the map, unless they switched that
// off. Only accepted friends get this; requests carry a name and nothing else.
function publicUser(user) {
  const place = user.onMap && user.location;
  return {
    id: user.id,
    username: user.username,
    hasLocation: Boolean(user.location),
    location: place ? { name: place.name, lat: place.lat, lon: place.lon } : null,
  };
}

function people(ids) {
  return ids
    .map((id) => User.findById(id))
    .filter(Boolean)
    .sort((a, b) => a.username.localeCompare(b.username));
}

// Friends, requests waiting for my answer, and requests I am waiting on.
export function listFriends(req, res) {
  res.json({
    friends: people(Friendship.idsOf(req.user.id)).map(publicUser),
    incoming: people(Friendship.requestsTo(req.user.id)).map((u) => ({ id: u.id, username: u.username })),
    outgoing: people(Friendship.requestsFrom(req.user.id)).map((u) => ({ id: u.id, username: u.username })),
  });
}

// Asks someone, by exact username, to be friends. They have to accept: a
// friend's messages travel to wherever you are. If they already asked me,
// this accepts their request.
export function requestFriend(req, res) {
  const username = String(req.body?.username ?? "").trim();
  if (!username) return res.status(400).json({ message: "Enter a username" });
  const other = User.findByUsername(username);
  if (!other) return res.status(404).json({ message: `Nobody here is called ${username}` });
  if (other.id === req.user.id) return res.status(400).json({ message: "That is you" });
  const who = { id: other.id, username: other.username };
  if (Friendship.exists(req.user.id, other.id)) return res.json({ status: "friends", user: who });
  if (Friendship.hasRequest(other.id, req.user.id)) {
    Friendship.removeRequest(other.id, req.user.id);
    Friendship.add(req.user.id, other.id);
    return res.status(201).json({ status: "friends", user: who });
  }
  const again = Friendship.hasRequest(req.user.id, other.id);
  Friendship.request(req.user.id, other.id);
  res.status(again ? 200 : 201).json({ status: "requested", user: who });
}

// Answers a request: { accept: true } makes the two friends, false drops it.
export function answerRequest(req, res) {
  const fromId = Number(req.params.userId);
  if (typeof req.body?.accept !== "boolean") {
    return res.status(400).json({ message: "accept must be true or false" });
  }
  if (!Friendship.hasRequest(fromId, req.user.id)) {
    return res.status(404).json({ message: "There is no such request" });
  }
  Friendship.removeRequest(fromId, req.user.id);
  if (req.body.accept) Friendship.add(req.user.id, fromId);
  res.json({ status: req.body.accept ? "friends" : "declined" });
}

// Ends a friendship, for both people. Messages already sent stay as they are.
export function removeFriend(req, res) {
  const otherId = Number(req.params.userId);
  if (!Friendship.exists(req.user.id, otherId)) {
    return res.status(404).json({ message: "You are not friends" });
  }
  Friendship.remove(req.user.id, otherId);
  res.json({ status: "removed" });
}

// Takes back a request I sent that has not been answered yet.
export function withdrawRequest(req, res) {
  const toId = Number(req.params.userId);
  if (!Friendship.hasRequest(req.user.id, toId)) {
    return res.status(404).json({ message: "There is no such request" });
  }
  Friendship.removeRequest(req.user.id, toId);
  res.json({ status: "withdrawn" });
}
