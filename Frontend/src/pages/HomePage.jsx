import { useMemo } from "react";
import MapView from "../components/MapView.jsx";
import { clockTime } from "../utils/format.js";
import { statusText } from "../utils/trip.js";
import { conversations, shownAt } from "../utils/chat.js";

// Map of my messages that are on their way, with one row per chat underneath.
export default function HomePage({ user, onProfile, live, loaded, error, onOpen, onOpenChat, onCompose }) {
  const onTheWay = useMemo(() => live.filter((l) => !l.state.arrived), [live]);
  const chats = useMemo(() => conversations(live), [live]);
  const items = useMemo(
    () =>
      onTheWay.map(({ message, state }) => ({
        id: message.id,
        legs: message.legs,
        lat: state.lat,
        lon: state.lon,
        kind: state.kind,
        status: state.status,
      })),
    [onTheWay]
  );
  const fitKey = onTheWay.map((l) => l.message.id).sort().join(",");

  return (
    <main className="page page--home">
      <section className="map-wrap">
        <MapView items={items} onSelect={onOpen} fitKey={fitKey} />
        {loaded && onTheWay.length === 0 && (
          <div className="map-empty">Nothing on the way right now</div>
        )}
      </section>

      <section className="list">
        {error && <p className="error">{error}</p>}
        {!user.location && (
          <button type="button" className="notice" onClick={onProfile}>
            <strong>Set where you are</strong>
            <span>Allow GPS or choose a preferred address, so messages can travel to and from you.</span>
          </button>
        )}
        {loaded && chats.length === 0 && (
          <div className="empty">
            <p>No messages yet.</p>
            <button type="button" className="button" onClick={onCompose}>Send your first message</button>
          </div>
        )}
        {chats.length > 0 && <h2 className="list__title">Chats</h2>}
        {chats.map(({ user, last, onTheWay: travelling }) => (
          <button key={user.id} type="button" className="chatrow" onClick={() => onOpenChat(user.id)}>
            <span className="avatar">{user.username.slice(0, 1).toUpperCase()}</span>
            <span className="chatrow__main">
              <strong>{user.username}</strong>
              <span className="chatrow__preview">
                {last.message.direction === "out" && "You: "}
                {last.state.arrived ? last.message.body ?? "New message" : `${last.message.body} · ${statusText(last.state)}`}
              </span>
            </span>
            <span className="chatrow__side">
              <span className="chatrow__time">{clockTime(shownAt(last.message))}</span>
              {travelling > 0 && <span className="chatrow__badge">{travelling} on the way</span>}
            </span>
          </button>
        ))}
      </section>
    </main>
  );
}
