import IconButton from "../components/IconButton.jsx";
import { useEffect, useRef, useState } from "react";
import Icon from "../components/Icon.jsx";
import RouteSheet from "../components/RouteSheet.jsx";
import MessagePeek from "../components/MessagePeek.jsx";
import BubbleCard from "../components/BubbleCard.jsx";
import { shownAt, isUnread } from "../utils/chat.js";
import { markRead } from "../api/messageApi.js";

const dayFormat = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "Europe/Berlin" });

// Every message exchanged with one person, each as a card.
export default function ChatPage({ chat, friend, name, onBack, onOpen, onSent, onProfile, onRead, coming = 0 }) {
  const [text, setText] = useState("");
  // The text being sent while its route is chosen; null when the sheet is closed.
  const [sending, setSending] = useState(null);
  // The message whose trip preview is open, if any.
  const [peekId, setPeekId] = useState(null);
  const end = useRef(null);
  const entries = chat?.entries ?? [];

  // Stay at the newest message, like any chat.
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [entries.length, coming]);

  // Opening the chat reads what has arrived in it; so does a message
  // arriving while the chat is open.
  const otherId = chat?.user.id ?? friend?.id ?? null;
  const unread = entries.filter(isUnread).length;
  useEffect(() => {
    if (unread === 0 || otherId == null) return;
    markRead(otherId)
      .then(() => onRead?.())
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unread, otherId]);

  const submit = (e) => {
    e.preventDefault();
    if (text.trim() && friend) setSending(text.trim());
  };

  let lastDay = "";
  return (
    <main className="page page--chat">
      <header className="topbar topbar--chat">
        <IconButton icon="back" label="Back" size={26} onClick={onBack} />
        <span className="avatar avatar--small">{name.slice(0, 1).toUpperCase()}</span>
        <span className="topbar__title"><strong>{name}</strong></span>
      </header>

      <section className="chat">
        {!friend && <p className="empty">{name ? "Not friends" : "Not found"}</p>}
        {entries.map(({ message, state }) => {
          const day = dayFormat.format(new Date(shownAt(message)));
          const showDay = day !== lastDay;
          lastDay = day;
          return (
            <div key={message.id}>
              {showDay && <p className="chat__day">{day}</p>}
              <BubbleCard
                message={message}
                state={state}
                onPeek={(id) => setPeekId((open) => (open === id ? null : id))}
                onOpen={onOpen}
              />
              {peekId === message.id && <MessagePeek entry={{ message, state }} onOpen={onOpen} />}
            </div>
          );
        })}
        {/* Something from them is on its way: no text, route or time until it arrives. */}
        {coming > 0 && (
          <div className="v2row">
            <span className="v2coming" role="status" aria-label={`${name} has a message on its way to you`} title="On its way to you">
              <i /><i /><i />
            </span>
          </div>
        )}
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
          disabled={!friend}
        />
        <button type="submit" className="chatbar__send" aria-label="Choose how it travels" disabled={!friend || !text.trim()}>
          <Icon name="send" size={20} />
        </button>
      </form>

      {sending && (
        <RouteSheet
          friend={friend}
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
