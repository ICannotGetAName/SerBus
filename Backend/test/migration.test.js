import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("opening an existing database preserves users, messages and old event finds", async () => {
  process.env.DB_PATH = join(mkdtempSync(join(tmpdir(), "serbus-migration-")), "old.db");
  const previous = new DatabaseSync(process.env.DB_PATH);
  previous.exec(`
    CREATE TABLE users (id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT NOT NULL UNIQUE COLLATE NOCASE,
      has_ticket INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL, gps TEXT, home TEXT);
    CREATE TABLE messages (id INTEGER PRIMARY KEY AUTOINCREMENT, sender_id INTEGER NOT NULL, recipient_id INTEGER NOT NULL,
      body TEXT NOT NULL, mode TEXT NOT NULL, origin_name TEXT NOT NULL, dest_name TEXT NOT NULL, legs TEXT NOT NULL,
      clock TEXT NOT NULL, demo INTEGER NOT NULL DEFAULT 0, recorded INTEGER NOT NULL DEFAULT 0, reply_to INTEGER,
      last_live_check INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL, finds TEXT NOT NULL DEFAULT '[]');
    INSERT INTO users (username, created_at) VALUES ('old_anna', 1), ('old_ben', 1);
    INSERT INTO messages (sender_id, recipient_id, body, mode, origin_name, dest_name, legs, clock, created_at, finds)
      VALUES (1, 2, 'An old hello', 'WALK', 'A', 'B', '[]', '{"r0":0,"v0":0,"scale":1}', 1,
        '[{"name":"An old event","venue":"Marienplatz","startTime":"10:00"}]');
  `);
  previous.close();
  const { default: Message } = await import("../src/models/Message.js");
  const { default: User } = await import("../src/models/User.js");
  const { default: db } = await import("../src/db.js");
  try {
    const old = Message.findById(1);
    assert.equal(old.body, "An old hello");
    assert.deepEqual(old.souvenirCategories, []);
    assert.equal(old.target, null);
    assert.equal(old.reroutes, 0);
    assert.ok(db.prepare("SELECT name FROM sqlite_master WHERE name = 'friend_requests'").get());
    assert.deepEqual(old.finds, [{ name: "An old event", venue: "Marienplatz", startTime: "10:00" }]);
    assert.equal(User.findById(1).username, "old_anna");
    assert.equal(User.findById(2).username, "old_ben");
  } finally {
    db.close();
  }
});
