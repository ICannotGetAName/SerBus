import db from "../db.js";

const Friendship = {
  // Friends are mutual: both people are friends of each other.
  add(userId, friendId) {
    const insert = db.prepare(
      "INSERT OR IGNORE INTO friendships (user_id, friend_id, created_at) VALUES (?, ?, ?)"
    );
    const now = Date.now();
    insert.run(userId, friendId, now);
    insert.run(friendId, userId, now);
  },
  remove(userId, friendId) {
    db.prepare(
      "DELETE FROM friendships WHERE (user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)"
    ).run(userId, friendId, friendId, userId);
  },
  exists(userId, friendId) {
    return Boolean(
      db.prepare("SELECT 1 FROM friendships WHERE user_id = ? AND friend_id = ?").get(userId, friendId)
    );
  },
  idsOf(userId) {
    return db
      .prepare("SELECT friend_id FROM friendships WHERE user_id = ?")
      .all(userId)
      .map((row) => row.friend_id);
  },
  // A request from one person to another, waiting for an answer.
  request(fromId, toId) {
    db.prepare("INSERT OR IGNORE INTO friend_requests (from_id, to_id, created_at) VALUES (?, ?, ?)").run(
      fromId,
      toId,
      Date.now()
    );
  },
  hasRequest(fromId, toId) {
    return Boolean(db.prepare("SELECT 1 FROM friend_requests WHERE from_id = ? AND to_id = ?").get(fromId, toId));
  },
  removeRequest(fromId, toId) {
    db.prepare("DELETE FROM friend_requests WHERE from_id = ? AND to_id = ?").run(fromId, toId);
  },
  requestsTo(userId) {
    return db.prepare("SELECT from_id FROM friend_requests WHERE to_id = ?").all(userId).map((r) => r.from_id);
  },
  requestsFrom(userId) {
    return db.prepare("SELECT to_id FROM friend_requests WHERE from_id = ?").all(userId).map((r) => r.to_id);
  },
  deleteAll() {
    db.exec("DELETE FROM friendships; DELETE FROM friend_requests");
  },
};

export default Friendship;
