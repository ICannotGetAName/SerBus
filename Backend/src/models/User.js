import db from "../db.js";

function toUser(row) {
  if (!row) return null;
  const gps = row.gps ? JSON.parse(row.gps) : null;
  const home = row.home ? JSON.parse(row.home) : null;
  return {
    id: row.id,
    username: row.username,
    hasTicket: row.has_ticket === 1,
    gps,
    home,
    // Messages start and arrive here: the shared position, else the chosen address.
    location: gps ?? home,
    // Whether friends may see that location as a pin on their map.
    onMap: row.on_map !== 0,
  };
}

const User = {
  findById(id) {
    return toUser(db.prepare("SELECT * FROM users WHERE id = ?").get(id));
  },
  findByUsername(username) {
    return toUser(db.prepare("SELECT * FROM users WHERE username = ?").get(username));
  },
  create(username, hasTicket = false, home = null) {
    const result = db
      .prepare("INSERT INTO users (username, has_ticket, home, created_at) VALUES (?, ?, ?, ?)")
      .run(username, hasTicket ? 1 : 0, home ? JSON.stringify(home) : null, Date.now());
    return User.findById(Number(result.lastInsertRowid));
  },
  all() {
    return db.prepare("SELECT * FROM users ORDER BY username").all().map(toUser);
  },
  setTicket(id, hasTicket) {
    db.prepare("UPDATE users SET has_ticket = ? WHERE id = ?").run(hasTicket ? 1 : 0, id);
  },
  setOnMap(id, onMap) {
    db.prepare("UPDATE users SET on_map = ? WHERE id = ?").run(onMap ? 1 : 0, id);
  },
  setGps(id, gps) {
    db.prepare("UPDATE users SET gps = ? WHERE id = ?").run(gps ? JSON.stringify(gps) : null, id);
  },
  setHome(id, home) {
    db.prepare("UPDATE users SET home = ? WHERE id = ?").run(home ? JSON.stringify(home) : null, id);
  },
  deleteAll() {
    // Also restart the id counter, so a re-seed gives the same ids again.
    db.exec("DELETE FROM users; DELETE FROM sqlite_sequence WHERE name = 'users'");
  },
};

export default User;
