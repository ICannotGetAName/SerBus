import { useMemo } from "react";
import { clockTime } from "../utils/format.js";
import { conversations, shownAt } from "../utils/chat.js";

// One chat per friend.
export default function HomePage({ user, friends, live, loaded, error, onOpenChat, onProfile, onFriends }) {
  // Chats with messages first, newest on top; then friends not written to yet.
  const rows = useMemo(() => {
    const chats = conversations(live);
    const chatting = new Set(chats.map((c) => c.user.id));
    const quiet = friends.filter((f) => !chatting.has(f.id)).map((f) => ({ user: f, last: null, onTheWay: 0 }));
    return [...chats, ...quiet];
  }, [live, friends]);

  return (
    <main className="page page--home">
      <header className="topbar">
        <span className="topbar__title"><strong>Chats</strong></span>
      </header>
      <section className="list">
        {error && <p className="error">{error}</p>}
        {!user.location && (
          <button type="button" className="notice" onClick={onProfile}>
            <strong>Set where you are</strong>
          </button>
        )}

        {loaded && rows.length === 0 && (
          <div className="empty">
            <button type="button" className="button" onClick={onFriends}>Add a friend</button>
          </div>
        )}
        {rows.map(({ user: other, last, onTheWay: travelling }) => (
          <button key={other.id} type="button" className="chatrow" onClick={() => onOpenChat(other.id)}>
            <span className="avatar">{other.username.slice(0, 1).toUpperCase()}</span>
            <span className="chatrow__main">
              <strong>{other.username}</strong>
              <span className="chatrow__preview">
                {last ? last.message.body ?? "" : ""}
              </span>
            </span>
            {last && (
              <span className="chatrow__side">
                <span className="chatrow__time">{clockTime(shownAt(last.message))}</span>
                {travelling > 0 && <span className="chatrow__badge" title={`${travelling} on the way`}>{travelling}</span>}
              </span>
            )}
          </button>
        ))}

      </section>
    </main>
  );
}
