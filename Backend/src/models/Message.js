import db from "../db.js";

function toMessage(row) {
  if (!row) return null;
  return {
    id: row.id,
    senderId: row.sender_id,
    recipientId: row.recipient_id,
    body: row.body,
    mode: row.mode,
    originName: row.origin_name,
    destName: row.dest_name,
    legs: JSON.parse(row.legs),
    clock: JSON.parse(row.clock),
    finds: JSON.parse(row.finds),
    souvenirCategories: JSON.parse(row.souvenir_categories),
    demo: row.demo === 1,
    recorded: row.recorded === 1,
    replyTo: row.reply_to,
    lastLiveCheck: row.last_live_check,
    createdAt: row.created_at,
  };
}

const Message = {
  findById(id) {
    return toMessage(db.prepare("SELECT * FROM messages WHERE id = ?").get(id));
  },
  create(m) {
    const result = db
      .prepare(
        `INSERT INTO messages
          (sender_id, recipient_id, body, mode, origin_name, dest_name, legs, clock,
           demo, recorded, reply_to, created_at, finds, souvenir_categories)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        m.senderId,
        m.recipientId,
        m.body,
        m.mode,
        m.originName,
        m.destName,
        JSON.stringify(m.legs),
        JSON.stringify(m.clock),
        m.demo ? 1 : 0,
        m.recorded ? 1 : 0,
        m.replyTo ?? null,
        m.createdAt ?? Date.now(),
        JSON.stringify(m.finds ?? []),
        JSON.stringify(m.souvenirCategories ?? [])
      );
    return Message.findById(Number(result.lastInsertRowid));
  },
  // Every message the user sent or received, newest first.
  forUser(userId) {
    return db
      .prepare(
        "SELECT * FROM messages WHERE sender_id = ? OR recipient_id = ? ORDER BY created_at DESC, id DESC"
      )
      .all(userId, userId)
      .map(toMessage);
  },
  updateLegs(id, legs) {
    db.prepare("UPDATE messages SET legs = ? WHERE id = ?").run(JSON.stringify(legs), id);
  },
  touchLiveCheck(id, when) {
    db.prepare("UPDATE messages SET last_live_check = ? WHERE id = ?").run(when, id);
  },
  deleteAll() {
    // Also restart the id counter, so a re-seed gives the same ids again.
    db.exec("DELETE FROM messages; DELETE FROM sqlite_sequence WHERE name = 'messages'");
  },
};

export default Message;
