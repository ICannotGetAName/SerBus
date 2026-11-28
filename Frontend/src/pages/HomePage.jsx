import { useMemo, useState } from "react";
import { addFriend, answerFriendRequest, withdrawFriendRequest } from "../api/friendApi.js";
import { clockTime } from "../utils/format.js";
import { statusText } from "../utils/trip.js";
import { conversations, shownAt } from "../utils/chat.js";

// One chat per friend, and a field to add more friends.
export default function HomePage({ user, friends, incomingRequests, outgoingRequests, live, loaded, error, friendsError, onRefreshFriends, onOpenChat, onProfile, onFriendsChanged }) {
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  // Chats with messages first, newest on top; then friends not written to yet.
  const rows = useMemo(() => {
    const chats = conversations(live);
    const chatting = new Set(chats.map((c) => c.user.id));
    const quiet = friends.filter((f) => !chatting.has(f.id)).map((f) => ({ user: f, last: null, onTheWay: 0 }));
    return [...chats, ...quiet];
  }, [live, friends]);

  const add = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    setNote("");
    try {
      const data = await addFriend(name.trim());
      setName("");
      setNote(data.status === "friends" ? `You and ${data.user.username} are friends.` : `Friend request sent to ${data.user.username}.`);
      await onFriendsChanged();
    } catch (err) {
      setNote(err.message);
    } finally {
      setBusy(false);
    }
  };

  const answer = async (person, accept) => {
    setBusy(true);
    setNote("");
    try {
      await answerFriendRequest(person.id, accept);
      setNote(accept ? `You and ${person.username} are now friends.` : `Request from ${person.username} declined.`);
      await onFriendsChanged();
    } catch (err) {
      setNote(err.message);
    } finally {
      setBusy(false);
    }
  };

  const withdraw = async (person) => {
    setBusy(true);
    setNote("");
    try {
      await withdrawFriendRequest(person.id);
      setNote(`Request to ${person.username} cancelled.`);
      await onFriendsChanged();
    } catch (err) {
      setNote(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="page page--home">
      <header className="topbar">
        <span className="topbar__title"><strong>Chats</strong></span>
      </header>
      <section className="list">
        {error && <p className="error">{error}</p>}
        {friendsError && <p className="error" role="status">Could not load friends. <button type="button" className="link" onClick={onRefreshFriends}>Try again</button></p>}
        {!user.location && (
          <button type="button" className="notice" onClick={onProfile}>
            <strong>Set where you are</strong>
            <span>Allow GPS or choose a preferred address, so messages can travel to and from you.</span>
          </button>
        )}

        {loaded && rows.length === 0 && (
          <p className="hint">No friends yet. Send a request by username below. Once accepted, you can write to each other.</p>
        )}
        {incomingRequests.length > 0 && (
          <section className="friend-requests" aria-label="Friend requests">
            <h2 className="list__title">Friend requests</h2>
            {incomingRequests.map((person) => (
              <div className="friend-request" key={person.id}>
                <strong>{person.username}</strong>
                <div className="friend-request__actions">
                  <button type="button" className="link" disabled={busy} onClick={() => answer(person, true)}>Accept</button>
                  <button type="button" className="link" disabled={busy} onClick={() => answer(person, false)}>Decline</button>
                </div>
              </div>
            ))}
          </section>
        )}
        {rows.map(({ user: other, last, onTheWay: travelling }) => (
          <button key={other.id} type="button" className="chatrow" onClick={() => onOpenChat(other.id)}>
            <span className="avatar">{other.username.slice(0, 1).toUpperCase()}</span>
            <span className="chatrow__main">
              <strong>{other.username}</strong>
              <span className="chatrow__preview">
                {!last
                  ? "No messages yet"
                  : (last.message.direction === "out" ? "You: " : "") +
                    (last.state.arrived ? last.message.body ?? "New message" : `${last.message.body} · ${statusText(last.state)}`)}
              </span>
            </span>
            {last && (
              <span className="chatrow__side">
                <span className="chatrow__time">{clockTime(shownAt(last.message))}</span>
                {travelling > 0 && <span className="chatrow__badge">{travelling} on the way</span>}
              </span>
            )}
          </button>
        ))}

        {outgoingRequests.length > 0 && (
          <section className="friend-requests" aria-label="Sent requests">
            <h2 className="list__title">Waiting for an answer</h2>
            {outgoingRequests.map((person) => (
              <div className="friend-request" key={person.id}>
                <strong>{person.username}</strong>
                <button type="button" className="link" disabled={busy} onClick={() => withdraw(person)}>Cancel request</button>
              </div>
            ))}
          </section>
        )}

        <form className="addfriend" onSubmit={add}>
          <label className="field__label" htmlFor="friend-name">Add a friend</label>
          <div className="addfriend__row">
            <input
              id="friend-name"
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Their username"
              autoCapitalize="none"
              autoComplete="off"
            />
            <button type="submit" className="button addfriend__button" disabled={busy || !name.trim()}>Request</button>
          </div>
          <p className="hint">Your friend needs to accept before messages can travel between you.</p>
          {note && <p className="hint" role="status">{note}</p>}
        </form>
      </section>
    </main>
  );
}
