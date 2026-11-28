// Groups messages into one conversation per contact, like a chat app.

export function otherUser(message) {
  return message.direction === "in" ? message.sender : message.recipient;
}

// When a message shows up for me: my own when I sent it, others on arrival.
export function shownAt(message) {
  return message.direction === "in" ? message.arrivesAt : message.createdAt;
}

// live: [{ message, state }]. Returns conversations, most recent first:
// [{ user, entries (oldest first), last, onTheWay }]
export function conversations(live) {
  const byUser = new Map();
  for (const entry of live) {
    const user = otherUser(entry.message);
    if (!byUser.has(user.id)) byUser.set(user.id, { user, entries: [] });
    byUser.get(user.id).entries.push(entry);
  }
  const result = [...byUser.values()].map((chat) => {
    chat.entries.sort((a, b) => shownAt(a.message) - shownAt(b.message));
    return {
      ...chat,
      last: chat.entries[chat.entries.length - 1],
      onTheWay: chat.entries.filter((e) => !e.state.arrived).length,
    };
  });
  return result.sort((a, b) => shownAt(b.last.message) - shownAt(a.last.message));
}
