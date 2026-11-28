import { useEffect, useRef, useState } from "react";
import Icon from "../components/Icon.jsx";
import RouteSheet from "../components/RouteSheet.jsx";
import MessagePeek from "../components/MessagePeek.jsx";
import { MODE_BY_ID } from "../constants.js";
import { clockTime, untilText } from "../utils/format.js";
import { statusText } from "../utils/trip.js";
import { shownAt } from "../utils/chat.js";
import { addFriend, answerFriendRequest, withdrawFriendRequest, removeFriend } from "../api/friendApi.js";

const dayFormat = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "Europe/Berlin" });

// One bubble. Tapping it opens a small preview of its trip right underneath.
function Bubble({ message, state, onOpen }) {
  const mine = message.direction === "out";
  const mode = MODE_BY_ID[message.mode];
  const found = state.finds.filter((f) => f.collected).length;
  const classes = ["bubble", mine ? "bubble--out" : "bubble--in"];
  if (!state.arrived) classes.push("bubble--travelling");
  return (
    <div className={mine ? "bubble-row bubble-row--out" : "bubble-row"}>
      <button type="button" className={classes.join(" ")} onClick={() => onOpen(message.id)}>
        <span className="bubble__text">{message.body ?? "Opening…"}</span>
        <span className="bubble__meta">
          <Icon name={mode?.icon} size={13} />
          {state.arrived ? (
            <span>
              {message.originName} → {message.destName} · arrived {clockTime(message.arrivesAt)}
              {state.delayMin > 0 && ` · ${state.delayMin} min late`}
            </span>
          ) : (
            <span>
              {statusText(state)} · {untilText(state.realRemainingMs)}
              {state.delayMin > 0 && ` · +${state.delayMin} min`}
            </span>
          )}
          {state.finds.length > 0 && (
            <span className="bubble__stars">
              <Icon name="star" size={12} filled /> {found}/{state.finds.length} souvenirs
            </span>
          )}
        </span>
      </button>
    </div>
  );
}

// Every message exchanged with one person, as chat bubbles.
export default function ChatPage({ chat, friend, name, contactId, requestStatus, friendsLoaded, friendsError, onRefreshFriends, onBack, onOpen, onSent, onProfile }) {
  const [text, setText] = useState("");
  const [friendBusy, setFriendBusy] = useState(false);
  const [friendError, setFriendError] = useState("");
  const [friendNote, setFriendNote] = useState("");
  const contact = friend;
  // The text being sent while its route is chosen; null when the sheet is closed.
  const [sending, setSending] = useState(null);
  // The message whose trip preview is open, if any.
  const [peekId, setPeekId] = useState(null);
  const end = useRef(null);
  const entries = chat?.entries ?? [];

  // Stay at the newest message, like any chat.
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [entries.length]);

  const submit = (e) => {
    e.preventDefault();
    if (text.trim() && contact) setSending(text.trim());
  };

  const retryFriends = async () => {
    setFriendBusy(true);
    try {
      await onRefreshFriends();
    } finally {
      setFriendBusy(false);
    }
  };

  const addContact = async () => {
    setFriendBusy(true);
    setFriendError("");
    try {
      const data = await addFriend(name);
      setFriendNote(data.status === "friends" ? `You and ${data.user.username} are friends.` : "Friend request sent. You can send this message once they accept.");
      await onRefreshFriends();
    } catch (err) {
      setFriendError(err.message);
    } finally {
      setFriendBusy(false);
    }
  };

  const changeFriendship = async (action) => {
    setFriendBusy(true);
    setFriendError("");
    setFriendNote("");
    try {
      if (action === "remove") {
        await removeFriend(contactId);
        setSending(null);
        setFriendNote("Friend removed. Your existing messages are kept.");
      } else if (action === "withdraw") {
        await withdrawFriendRequest(contactId);
        setFriendNote("Friend request cancelled.");
      } else {
        await answerFriendRequest(contactId, action === "accept");
        setFriendNote(action === "accept" ? "Friend request accepted." : "Friend request declined.");
      }
      await onRefreshFriends();
    } catch (err) {
      setFriendError(err.message);
    } finally {
      setFriendBusy(false);
    }
  };

  let lastDay = "";
  return (
    <main className="page page--chat">
      <header className="topbar topbar--chat">
        <button type="button" className="back" onClick={onBack}>‹ Back</button>
        <span className="avatar avatar--small">{name.slice(0, 1).toUpperCase()}</span>
        <span className="topbar__title"><strong>{name}</strong></span>
        {contact && <button type="button" className="link" disabled={friendBusy} onClick={() => changeFriendship("remove")}>Remove friend</button>}
      </header>

      <section className="chat">
        {!contact && (
          <div className="chat__contact" role="status">
            {friendsError ? (
              <><p>Could not check your friends. Your draft is safe.</p><p className="error">{friendsError}</p><button type="button" className="link" disabled={friendBusy} onClick={retryFriends}>{friendBusy ? "Checking…" : "Try again"}</button></>
            ) : !friendsLoaded ? (
              <p>Checking your friends… You can write your message below.</p>
            ) : requestStatus === "incoming" ? (
              <><p>{name} wants to be your friend.</p><div className="friend-request__actions"><button type="button" className="link" disabled={friendBusy} onClick={() => changeFriendship("accept")}>Accept</button><button type="button" className="link" disabled={friendBusy} onClick={() => changeFriendship("decline")}>Decline</button></div></>
            ) : requestStatus === "outgoing" ? (
              <><p>Waiting for {name} to accept your friend request. Your draft is safe.</p><button type="button" className="link" disabled={friendBusy} onClick={() => changeFriendship("withdraw")}>Cancel request</button></>
            ) : name ? (
              <><p>Become friends with {name} to send your reply.</p><button type="button" className="button" disabled={friendBusy} onClick={addContact}>{friendBusy ? "Sending request…" : `Send ${name} a friend request`}</button></>
            ) : <p>This chat does not exist.</p>}
          </div>
        )}
        {friendError && <p className="error" role="alert">{friendError}</p>}
        {friendNote && <p className="hint" role="status">{friendNote}</p>}
        {contact && entries.length === 0 && <p className="empty">No messages with {name} yet. Write the first one below.</p>}
        {entries.map(({ message, state }) => {
          const day = dayFormat.format(new Date(shownAt(message)));
          const showDay = day !== lastDay;
          lastDay = day;
          return (
            <div key={message.id}>
              {showDay && <p className="chat__day">{day}</p>}
              <Bubble
                message={message}
                state={state}
                onOpen={(id) => setPeekId((open) => (open === id ? null : id))}
              />
              {peekId === message.id && <MessagePeek entry={{ message, state }} onOpen={onOpen} />}
            </div>
          );
        })}
        <div ref={end} />
      </section>

      <form className="chatbar" onSubmit={submit}>
        <input
          className="chatbar__input"
          value={text}
          maxLength={1000}
          onChange={(e) => setText(e.target.value)}
          placeholder="Message"
          aria-label="Message"
        />
        <button type="submit" className="chatbar__send" aria-label="Choose how it travels" disabled={!contact || !text.trim()}>
          <Icon name="send" size={20} />
        </button>
      </form>

      {sending && contact && (
        <RouteSheet
          friend={contact}
          body={sending}
          onClose={() => setSending(null)}
          onProfile={onProfile}
          onSent={(message) => {
            setSending(null);
            setText("");
            onSent(message);
          }}
        />
      )}
    </main>
  );
}
