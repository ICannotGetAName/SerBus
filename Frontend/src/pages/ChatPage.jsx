import { useEffect, useRef, useState } from "react";
import Icon from "../components/Icon.jsx";
import { MODE_BY_ID } from "../constants.js";
import { clockTime, untilText } from "../utils/format.js";
import { statusText } from "../utils/trip.js";
import { shownAt } from "../utils/chat.js";

const dayFormat = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "Europe/Berlin" });

// One bubble. Tapping it opens the trip on the map.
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
              <Icon name="star" size={12} filled /> {found}/{state.finds.length}
            </span>
          )}
        </span>
      </button>
    </div>
  );
}

// Every message exchanged with one person, as chat bubbles.
export default function ChatPage({ chat, name, onBack, onOpen, onWrite }) {
  const [text, setText] = useState("");
  const end = useRef(null);
  const entries = chat?.entries ?? [];

  // Stay at the newest message, like any chat.
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [entries.length]);

  const submit = (e) => {
    e.preventDefault();
    onWrite(text.trim());
  };

  let lastDay = "";
  return (
    <main className="page page--chat">
      <header className="topbar topbar--chat">
        <button type="button" className="back" onClick={onBack}>‹ Back</button>
        <span className="avatar avatar--small">{name.slice(0, 1).toUpperCase()}</span>
        <span className="topbar__title"><strong>{name}</strong></span>
      </header>

      <section className="chat">
        {entries.length === 0 && <p className="empty">No messages with {name} yet. Send the first one.</p>}
        {entries.map(({ message, state }) => {
          const day = dayFormat.format(new Date(shownAt(message)));
          const showDay = day !== lastDay;
          lastDay = day;
          return (
            <div key={message.id}>
              {showDay && <p className="chat__day">{day}</p>}
              <Bubble message={message} state={state} onOpen={onOpen} />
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
        <button type="submit" className="chatbar__send" aria-label="Choose how it travels">
          <Icon name="send" size={20} />
        </button>
      </form>
    </main>
  );
}
