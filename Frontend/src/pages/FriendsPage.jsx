import { useState } from "react";
import IconButton from "../components/IconButton.jsx";
import { requestFriend, answerRequest, withdrawRequest, removeFriend } from "../api/friendApi.js";

// Everything about friends in one place: requests to answer, asking someone
// new, and the list of friends with a way to remove them.
export default function FriendsPage({ friends, requests, onChanged, onOpenChat }) {
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  // The friend whose "Remove" was tapped once and is waiting to be confirmed.
  const [removing, setRemoving] = useState(null);

  const run = async (action, done) => {
    setBusy(true);
    setNote("");
    try {
      const data = await action();
      if (done) setNote(done(data));
      await onChanged();
    } catch (err) {
      setNote(err.message);
    } finally {
      setBusy(false);
    }
  };

  const ask = (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    run(
      () => requestFriend(name.trim()),
      (data) => {
        setName("");
        return data.status === "friends" ? "" : "Request sent";
      }
    );
  };

  return (
    <main className="page chats">
      <div className="chats__head">
        <div>
          <h2 className="chats__title">Friends</h2>
          <p className="chats__sub">Add friends by username; they see your messages once they accept</p>
        </div>
        <span className="v2pill v2pill--blue">{friends.length} {friends.length === 1 ? "friend" : "friends"}</span>
      </div>
      <section className="chats__rows">
        {requests.incoming.map((person) => (
          <div key={person.id} className="request">
            <span className="avatar">{person.username.slice(0, 1).toUpperCase()}</span>
            <span className="request__text">
              <strong>{person.username}</strong>
              <span>wants to be your friend</span>
            </span>
            <span className="request__actions">
              <IconButton icon="check" label={`Accept ${person.username}`} tone="solid" disabled={busy} onClick={() => run(() => answerRequest(person.id, true))} />
              <IconButton icon="x" label={`Decline ${person.username}`} disabled={busy} onClick={() => run(() => answerRequest(person.id, false))} />
            </span>
          </div>
        ))}

        <form className="addfriend" onSubmit={ask}>
          <div className="addfriend__row">
            <input
              id="friend-name"
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Add a friend by username"
              aria-label="Add a friend by username"
              autoCapitalize="none"
              autoComplete="off"
            />
            <IconButton type="submit" icon="userplus" label="Send a friend request" tone="solid" disabled={busy || !name.trim()} />
          </div>
          {note && <p className="hint">{note}</p>}
        </form>

        {requests.outgoing.map((person) => (
          <div key={person.id} className="friendrow">
            <span className="avatar avatar--quiet">{person.username.slice(0, 1).toUpperCase()}</span>
            <span className="friendrow__name">
              {person.username}
              <small>Waiting for an answer</small>
            </span>
            <IconButton icon="undo" label={`Withdraw the request to ${person.username}`} tone="quiet" disabled={busy} onClick={() => run(() => withdrawRequest(person.id))} />
          </div>
        ))}

        {friends.map((friend) => (
          <div key={friend.id} className="friendrow">
            <button type="button" className="friendrow__open" onClick={() => onOpenChat(friend.id)}>
              <span className="avatar">{friend.username.slice(0, 1).toUpperCase()}</span>
              <span className="friendrow__name">
                {friend.username}
                <small>{friend.location ? friend.location.name : friend.hasLocation ? "On the map: hidden" : "No location yet"}</small>
              </span>
            </button>
            {removing === friend.id ? (
              <span className="friendrow__confirm">
                <IconButton
                  icon="trash"
                  label={`Yes, remove ${friend.username}`}
                  tone="danger"
                  disabled={busy}
                  onClick={() => run(() => removeFriend(friend.id)).then(() => setRemoving(null))}
                />
                <IconButton icon="x" label={`Keep ${friend.username}`} onClick={() => setRemoving(null)} />
              </span>
            ) : (
              <IconButton icon="trash" label={`Remove ${friend.username}`} tone="quiet" onClick={() => setRemoving(friend.id)} />
            )}
          </div>
        ))}
      </section>
    </main>
  );
}
