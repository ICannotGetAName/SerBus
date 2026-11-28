import { useState } from "react";
import Avatar from "../components/Avatar.jsx";
import Icon from "../components/Icon.jsx";
import { requestFriend, answerRequest, withdrawRequest, removeFriend } from "../api/friendApi.js";
import "../styles/accounts.css";

export default function FriendsPage({ friends, requests, onChanged, onOpenChat }) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState(null);

  async function run(action) {
    setBusy(true);
    setNote("");
    try {
      await action();
      await onChanged();
    } catch (err) {
      setNote(err.message);
    } finally {
      setBusy(false);
    }
  }

  function ask(event) {
    event.preventDefault();
    if (!name.trim() || busy) return;
    run(async () => {
      const { user, status } = await requestFriend(name.trim());
      setNote(status === "friends" ? `You and ${user.username} are friends.` : `Request sent to ${user.username}.`);
      setName("");
      setAdding(false);
    });
  }

  function toggleAdd(next) {
    setNote("");
    setRemoving(null);
    setAdding(next);
  }

  return (
    <main className="page account-page account-friends">
      {adding ? (
        <>
          <button className="friends-back" type="button" onClick={() => toggleAdd(false)}><Icon name="back" size={16} /> Friends</button>
          <header className="account-heading"><h2>Add a friend</h2></header>
          <form className="friend-invite-form" onSubmit={ask}>
            <label htmlFor="friend-name">Username</label>
            <div className="friend-invite-input">
              <input type="text" id="friend-name" autoFocus autoCapitalize="none" autoComplete="off"
                placeholder="Exact username" value={name} onChange={(event) => setName(event.target.value)} />
              <button type="submit" className="friend-action" disabled={busy || !name.trim()}>Send request</button>
            </div>
          </form>
        </>
      ) : (
        <>
          <header className="account-heading">
            <h2>Friends</h2>
            <button className="friends-add-action" type="button" onClick={() => toggleAdd(true)}>
              <Icon name="plus" size={14} /> Add friend
            </button>
          </header>
          {requests.incoming.length > 0 && (
            <section aria-label="Friend requests" className="friend-group">
              <h3>Requests</h3>
              {requests.incoming.map((person) => (
                <div className="account-friend-row" key={person.id}>
                  <Avatar name={person.username} />
                  <strong>{person.username}</strong>
                  <div className="friend-actions">
                    <button type="button" className="friend-action" disabled={busy} aria-label={`Accept ${person.username}`}
                      onClick={() => run(() => answerRequest(person.id, true))}>Accept</button>
                    <button type="button" className="friend-icon-action" disabled={busy} aria-label={`Decline ${person.username}`}
                      onClick={() => run(() => answerRequest(person.id, false))}><Icon name="x" size={16} /></button>
                  </div>
                </div>
              ))}
            </section>
          )}
          {requests.outgoing.length > 0 && (
            <section aria-label="Sent requests" className="friend-group">
              <h3>Sent requests</h3>
              {requests.outgoing.map((person) => (
                <div className="account-friend-row" key={person.id}>
                  <Avatar name={person.username} />
                  <strong>{person.username}</strong>
                  <button type="button" className="friend-action" disabled={busy} aria-label={`Withdraw request to ${person.username}`}
                    onClick={() => run(() => withdrawRequest(person.id))}>Withdraw</button>
                </div>
              ))}
            </section>
          )}
          <section className="friend-group" aria-label="Friends">
            {(requests.outgoing.length > 0 || requests.incoming.length > 0) && friends.length > 0 && <h3>Your friends</h3>}
            {friends.map((person) => (
              <div className="account-friend-row" key={person.id}>
                <button type="button" className="friend-contact" aria-label={`Message ${person.username}`} onClick={() => onOpenChat(person.id)}>
                  <Avatar name={person.username} />
                  <strong>{person.username}</strong>
                  <span className="friend-open-chat"><Icon name="mail" size={16} /></span>
                </button>
                {removing === person.id ? (
                  <div className="friend-actions">
                    <button type="button" className="friend-action friend-remove" disabled={busy}
                      aria-label={`Confirm removing ${person.username}`} onClick={() => run(async () => { await removeFriend(person.id); setRemoving(null); })}>Remove</button>
                    <button type="button" className="friend-icon-action" aria-label="Cancel removal" onClick={() => setRemoving(null)}><Icon name="x" size={16} /></button>
                  </div>
                ) : (
                  <button type="button" className="friend-icon-action friend-manage" aria-label={`Remove ${person.username}`}
                    title="Manage friendship" onClick={() => setRemoving(person.id)}>⋯</button>
                )}
              </div>
            ))}
            {friends.length === 0 && <p className="account-empty">Add your first friend to send them a letter.</p>}
          </section>
        </>
      )}
      {note && <p className="friend-notice" role="status">{note}</p>}
    </main>
  );
}
