import Avatar from "../components/Avatar.jsx";
import Icon from "../components/Icon.jsx";
import LetterMap from "../components/LetterMap.jsx";
import { clockTime } from "../utils/format.js";
import { conversations, shownAt } from "../utils/chat.js";
import { kindStyle } from "../constants.js";
import "../styles/chat-home.css";

function TransitStrip({ entries, onTrack }) {
  const newest = entries.reduce((best, entry) => !best || entry.message.createdAt > best.message.createdAt ? entry : best, null);
  if (!newest) return null;
  const { message, state } = newest;
  const ride = message.legs.find((leg) => leg.transit) ?? message.legs[0];
  return (
    <section className="hf-transit-strip" aria-label="Latest outgoing letter">
      <button className="hf-transit-copy" type="button" onClick={() => onTrack(message.id)}
        aria-label={`Track your letter to ${message.recipient.username}`}>
        <strong>Your letter to {message.recipient.username} <span>is on its way</span></strong>
        <span className="hf-transit-meta">
          <span className="hf-transit-mode"><Icon name={kindStyle(ride.kind).icon} size={14} />{ride.label}</span>
          <span className="hf-transit-eta">ETA <b>{clockTime(message.arrivesAt)}</b></span>
          {state.delayMin > 0 && <small>+{state.delayMin} min</small>}
          {entries.length > 1 && <span>+{entries.length - 1} more</span>}
        </span>
      </button>
      <div className="hf-transit-map"><LetterMap entry={newest} thumbnail /></div>
    </section>
  );
}

export default function HomePage({ user, friends, live, incoming = {}, loaded, error, onOpenChat, onCompose, onTrack, onProfile, onFriends }) {
  const rows = conversations(live);
  const known = new Set(rows.map((row) => row.user.id));
  // A first incoming letter has a sender/count only; it has no message record yet.
  for (const friend of friends) {
    if (incoming[friend.id] && !known.has(friend.id)) rows.unshift({ user: friend, last: null, unread: 0 });
  }
  const travelling = live.filter(({ message, state }) => message.direction === "out" && !state.arrived);
  return (
    <main className="page hf-home hf-chat">
      <header className="hf-page-title">
        <h2>Chat</h2>
        <button type="button" className="hf-write" onClick={onCompose}><Icon name="write" size={16} />Write a message</button>
      </header>
      {!user.location && <button type="button" className="hf-notice" onClick={onProfile}>Set your delivery location <Icon name="chevron" size={15} /></button>}
      {error && <p className="error" role="alert">{error}</p>}
      <TransitStrip entries={travelling} onTrack={onTrack} />
      <section className="hf-chat-list" aria-label="Conversations">
        {rows.map(({ user: other, last, unread }) => {
          const waiting = incoming[other.id] > 0;
          const riding = last && !last.state.arrived;
          return (
            <button key={other.id} className="hf-contact" type="button" onClick={() => onOpenChat(other.id)}>
              <Avatar name={other.username} />
              <span className="hf-chat-copy">
                <b>{other.username}</b>
                <small>{waiting ? "•••" : (last?.message.direction === "out" ? "You: " : "") + (last?.message.body ?? "")}</small>
              </span>
              <span className="hf-chat-time">
                {unread > 0 && <b className="hf-unread" aria-label={`${unread} unread`}>{unread}</b>}
                {waiting || riding ? <><i /> In transit</> : last && clockTime(shownAt(last.message))}
              </span>
            </button>
          );
        })}
        {loaded && !rows.length && <p className="hf-chat-empty">{friends.length ? "Write a message to start a conversation." : <button className="hf-notice" onClick={onFriends}>Add your first friend <Icon name="chevron" size={15} /></button>}</p>}
      </section>
    </main>
  );
}
