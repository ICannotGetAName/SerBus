import User from "../models/User.js";
import Friendship from "../models/Friendship.js";

// What one user gets to know about another: not where they are, only whether
// a message could reach them.
function publicUser(user) {
  return { id: user.id, username: user.username, hasLocation: Boolean(user.location) };
}

export function listFriends(req, res) {
  const friends = Friendship.idsOf(req.user.id)
    .map((id) => User.findById(id))
    .filter(Boolean)
    .sort((a, b) => a.username.localeCompare(b.username));
  res.json({ friends: friends.map(publicUser) });
}

// Adds a friend by exact username. There is no request to accept: both
// people are friends straight away.
export function addFriend(req, res) {
  const username = String(req.body?.username ?? "").trim();
  if (!username) return res.status(400).json({ message: "Enter a username" });
  const friend = User.findByUsername(username);
  if (!friend) return res.status(404).json({ message: `Nobody here is called ${username}` });
  if (friend.id === req.user.id) return res.status(400).json({ message: "That is you" });
  const already = Friendship.exists(req.user.id, friend.id);
  Friendship.add(req.user.id, friend.id);
  res.status(already ? 200 : 201).json({ friend: publicUser(friend), already });
}
