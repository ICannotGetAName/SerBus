import { useMemo, useState } from "react";
import Icon from "../components/Icon.jsx";
import { untilText } from "../utils/format.js";
import { conversations } from "../utils/chat.js";

// The lines a message rides on, or how it travels otherwise.
function rideLabel(entry) {
  return entry.state.arrived ? "" : entry.state.label;
}

// The chat list, laid out like the sample design: a header with a "+" to
// start a chat, then one card per friend with what their latest message is doing.
export default function HomePage({ user, friends, live, incoming = {}, loaded, error, onOpenChat, onProfile, onFriends }) {
  const [picking, setPicking] = useState(false);

  // Chats with messages first, newest on top; then friends not written to yet.
  const rows = useMemo(() => {
    const chats = conversations(live);
    const chatting = new Set(chats.map((c) => c.user.id));
    const quiet = friends.filter((f) => !chatting.has(f.id)).map((f) => ({ user: f, entries: [], last: null, onTheWay: 0, unread: 0 }));
    return [...chats, ...quiet];
  }, [live, friends]);

  return (
    <main className="page chats">
      <div className="chats__head">
        <div>
          <h2 className="chats__title">Chats</h2>
          <p className="chats__sub">Tap a friend to view history or send a transit note</p>
        </div>
        <button
          type="button"
          className="chats__plus"
          title="New transit message"
          aria-label="New transit message"
          aria-expanded={picking}
          onClick={() => setPicking((open) => !open)}
        >
          <Icon name="plus" size={20} />
        </button>
      </div>

      {picking && (
        <section className="picker">
          <div className="picker__head">
            <span className="picker__title">Start new transit chat</span>
            <button type="button" className="picker__close" aria-label="Close" onClick={() => setPicking(false)}>
              <Icon name="x" size={16} />
            </button>
          </div>
          {friends.length === 0 ? (
            <button type="button" className="me-switch-user" onClick={onFriends}>Add a friend first</button>
          ) : (
            <div className="picker__grid">
              {friends.map((friend) => (
                <button key={friend.id} type="button" className="picker__friend" onClick={() => onOpenChat(friend.id)}>
                  <span className="picker__face">{friend.username.slice(0, 1).toUpperCase()}</span>
                  <span>{friend.username}</span>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {error && <p className="error">{error}</p>}
      {!user.location && (
        <button type="button" className="notice" onClick={onProfile}>
          <strong>Set where you are</strong>
        </button>
      )}
      {loaded && rows.length === 0 && (
        <button type="button" className="me-switch-user" onClick={onFriends}>Add a friend</button>
      )}

      <div className="chats__rows">
        {rows.map(({ user: other, entries, last, onTheWay, unread }) => {
          const delivered = entries.length - onTheWay;
          return (
            <button key={other.id} type="button" className="contact" onClick={() => onOpenChat(other.id)}>
              <span className="contact__face">
                {other.username.slice(0, 1).toUpperCase()}
                {/* Red only for messages waiting to be read, never for my own on the way. */}
                {unread > 0 && <span className="contact__count" title={`${unread} unread`}>{unread}</span>}
              </span>
              <span className="contact__main">
                <span className="contact__top">
                  <span className="contact__name">{other.username}</span>
                  {incoming[other.id] > 0 && unread === 0 ? (
                    <span className="v2pill v2pill--blue v2pill--coming" title="A message is on its way to you">
                      <i /> On its way
                    </span>
                  ) : last &&
                    (unread > 0 ? (
                      <span className="v2pill v2pill--pink">{unread} new</span>
                    ) : last.state.arrived ? (
                      <span className="v2pill v2pill--green"><Icon name="check" size={10} /> Delivered</span>
                    ) : last.state.delayMin > 0 ? (
                      <span className="v2pill v2pill--pink">Delayed +{last.state.delayMin}m</span>
                    ) : (
                      <span className="v2pill v2pill--blue">In Transit</span>
                    ))}
                </span>
                <span className="contact__preview">
                  {!last ? (
                    <span className="contact__none">No transit messages yet — tap to send</span>
                  ) : last.state.arrived ? (
                    <span>
                      {last.message.direction === "out" ? "You: " : ""}&ldquo;{last.message.body ?? ""}&rdquo;
                    </span>
                  ) : (
                    <span className="contact__riding">
                      <Icon name="lock" size={11} /> Locked note riding {rideLabel(last)} ({untilText(last.state.realRemainingMs).replace("in ", "")} left)
                    </span>
                  )}
                </span>
                <span className="contact__stats">{delivered} delivered · {onTheWay} on the way</span>
              </span>
              <Icon className="contact__go" name="chevron" size={16} />
            </button>
          );
        })}
      </div>
    </main>
  );
}
