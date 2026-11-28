import { Fragment, useEffect, useRef, useState } from "react";
import Avatar from "../components/Avatar.jsx";
import Icon from "../components/Icon.jsx";
import RouteSheet from "../components/RouteSheet.jsx";
import BubbleCard from "../components/BubbleCard.jsx";
import { shownAt, isUnread } from "../utils/chat.js";
import { markRead } from "../api/messageApi.js";
import "../styles/conversation.css";

const dayFormat = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "Europe/Berlin" });

export default function ChatPage({ chat, friend, name, onBack, onOpen, onSent, onProfile, onRead, coming = 0 }) {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [peekId, setPeekId] = useState(null);
  const end = useRef(null);
  const entries = chat?.entries ?? [];
  const latestId = entries.at(-1)?.message.id;
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [latestId, coming]);

  const otherId = chat?.user.id ?? friend?.id;
  const unread = entries.filter(isUnread).length;
  useEffect(() => {
    if (unread > 0 && otherId != null) markRead(otherId).then(() => onRead?.()).catch(() => {});
  }, [unread, otherId, onRead]);

  let lastDay = "";
  return (
    <main className="page conversation-page" aria-label={`Chat with ${name}`}>
      <header className="conversation-header">
        <button type="button" className="conversation-back" aria-label="Back" onClick={onBack}><Icon name="back" size={20} /></button>
        <div className="conversation-person"><Avatar name={name} /><h2>{name || "Conversation"}</h2></div>
      </header>
      <section className="conversation-log" aria-label="Messages">
        {!entries.length && !coming && <p className="conversation-empty">{friend ? `Send your first letter to ${name}.` : "This friend is unavailable."}</p>}
        {entries.map(({ message, state }) => {
          const day = dayFormat.format(new Date(shownAt(message)));
          const showDay = day !== lastDay;
          lastDay = day;
          return (
            <Fragment key={message.id}>
              {showDay && <p className="conversation-day">{day}</p>}
              <BubbleCard message={message} state={state} open={peekId === message.id}
                onPeek={() => setPeekId((id) => id === message.id ? null : message.id)} onOpen={onOpen} />
            </Fragment>
          );
        })}
        {coming > 0 && <article className="conversation-message incoming" aria-label={`Incoming letter from ${name}`}>
          <div className="conversation-pending" aria-hidden="true">
            <svg viewBox="0 0 34 20" width="34" height="20">
              <path d="M12 5.500 16 1.500l4 4M11 1.500h10" fill="none" stroke="#3d4a5c" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
              <rect x="1" y="5.500" width="32" height="11" rx="3.500" fill="#2459b3" />
              <path d="M4 8h5.500v4H4Zm7.500 0H17v4h-5.500Zm7.500 0h5.500v4H19Zm7.500 0H30q1 0 1 1v3h-4.500Z" fill="#eaf2fb" />
              <rect x="1" y="13.300" width="32" height="1.200" fill="#f4e7cd" />
              <circle cx="8.500" cy="17.300" r="2" fill="#1b2f4d" /><circle cx="25.500" cy="17.300" r="2" fill="#1b2f4d" />
            </svg>
          </div>
          <div className="conversation-receipt"><Avatar name={name} /><span>In transit</span></div>
        </article>}
        <div ref={end} />
      </section>
      <form className="conversation-composer" onSubmit={(e) => { e.preventDefault(); if (friend && text.trim()) setSending(true); }}>
        <input aria-label={`Message ${name}`} autoComplete="off" value={text} maxLength={1000} onChange={(e) => setText(e.target.value)}
          placeholder={friend ? `Message ${name}…` : "Add this friend to send a letter"} disabled={!friend} />
        <button className="conversation-plane" type="submit" aria-label="Choose delivery route" disabled={!friend || !text.trim()}><Icon name="send" size={20} /></button>
      </form>
      {sending && friend && <RouteSheet friend={friend} body={text.trim()} onClose={() => setSending(false)} onProfile={onProfile}
        onSent={(message) => { setSending(false); setText(""); onSent(message); }} />}
    </main>
  );
}
