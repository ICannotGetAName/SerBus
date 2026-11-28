import db from "../db.js";

const Friendship = {
  // Friends are mutual: adding someone makes both people friends of each other.
  add(userId, friendId) {
    const insert = db.prepare(
      "INSERT OR IGNORE INTO friendships (user_id, friend_id, created_at) VALUES (?, ?, ?)"
    );
    const now = Date.now();
    insert.run(userId, friendId, now);
    insert.run(friendId, userId, now);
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
  deleteAll() {
    db.exec("DELETE FROM friendships");
  },
};

export default Friendship;
