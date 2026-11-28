// SQLite storage. All SQL lives in the models; this module only opens the
// database and creates the tables.
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import config from "./config.js";

if (config.DB_PATH !== ":memory:") {
  fs.mkdirSync(path.dirname(config.DB_PATH), { recursive: true });
}

const db = new DatabaseSync(config.DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE COLLATE NOCASE,
    has_ticket INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sender_id INTEGER NOT NULL REFERENCES users(id),
    recipient_id INTEGER NOT NULL REFERENCES users(id),
    body TEXT NOT NULL,
    mode TEXT NOT NULL,
    origin_name TEXT NOT NULL,
    dest_name TEXT NOT NULL,
    legs TEXT NOT NULL,
    clock TEXT NOT NULL,
    demo INTEGER NOT NULL DEFAULT 0,
    recorded INTEGER NOT NULL DEFAULT 0,
    reply_to INTEGER,
    last_live_check INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
  );
  -- A friendship is stored once in each direction.
  CREATE TABLE IF NOT EXISTS friendships (
    user_id INTEGER NOT NULL REFERENCES users(id),
    friend_id INTEGER NOT NULL REFERENCES users(id),
    created_at INTEGER NOT NULL,
    PRIMARY KEY (user_id, friend_id)
  );
  -- Someone asked to be friends and has not been answered yet.
  CREATE TABLE IF NOT EXISTS friend_requests (
    from_id INTEGER NOT NULL REFERENCES users(id),
    to_id INTEGER NOT NULL REFERENCES users(id),
    created_at INTEGER NOT NULL,
    PRIMARY KEY (from_id, to_id)
  );
`);

// Columns added after the first version; ignored when they already exist.
try {
  db.exec("ALTER TABLE messages ADD COLUMN finds TEXT NOT NULL DEFAULT '[]'");
} catch {
  // The column is already there.
}

// A message follows its recipient: `target` is the place it is heading for
// right now (JSON), `reroutes` how often it has changed course.
for (const column of ["target TEXT", "reroutes INTEGER NOT NULL DEFAULT 0"]) {
  try {
    db.exec(`ALTER TABLE messages ADD COLUMN ${column}`);
  } catch {
    // The column is already there.
  }
}

// When the recipient first opened the chat with an arrived message in it.
try {
  db.exec("ALTER TABLE messages ADD COLUMN read_at INTEGER");
} catch {
  // The column is already there.
}

// Where a user is: `gps` is the last position their device shared, `home` the
// address they chose to use instead. Both are JSON, or NULL.
for (const column of ["gps", "home"]) {
  try {
    db.exec(`ALTER TABLE users ADD COLUMN ${column} TEXT`);
  } catch {
    // The column is already there.
  }
}

// Friends see each other on the map, unless someone switches that off.
try {
  db.exec("ALTER TABLE users ADD COLUMN on_map INTEGER NOT NULL DEFAULT 1");
} catch {
  // The column is already there.
}

// Old messages keep their original event souvenirs and have no preferences.
if (!db.prepare("PRAGMA table_info(messages)").all().some((column) => column.name === "souvenir_categories")) {
  db.exec("ALTER TABLE messages ADD COLUMN souvenir_categories TEXT NOT NULL DEFAULT '[]'");
}

export default db;
