import { useState } from "react";
import Avatar from "../components/Avatar.jsx";
import Icon from "../components/Icon.jsx";
import RouteSheet from "../components/RouteSheet.jsx";
import "../styles/compose.css";

export default function ComposePage({ friends, onBack, onFriends, onProfile, onSent }) {
  const [recipientId, setRecipientId] = useState(null);
  const [body, setBody] = useState("");
  const [choosing, setChoosing] = useState(false);
  const friend = friends.find((item) => item.id === recipientId);
  const text = body.trim();
  return (
    <main className="page compose-page">
      <button type="button" className="compose-back" onClick={onBack}><Icon name="back" size={16} />Back</button>
      <h2>Write a <i>message</i></h2>
      <fieldset className="compose-recipients">
        <legend>To</legend>
        <div className="compose-people">
          {friends.map((person) => (
            <label key={person.id} className="compose-person">
              <input type="radio" name="recipient" value={person.id} checked={recipientId === person.id} onChange={() => setRecipientId(person.id)} />
              <span className="compose-face"><Avatar name={person.username} /><span className="compose-check" aria-hidden="true">✓</span></span>
              <span className="compose-name">{person.username}</span>
            </label>
          ))}
          {!friends.length && <button className="compose-back" type="button" onClick={onFriends}>Add a friend</button>}
        </div>
      </fieldset>
      <div className="compose-paper">
        <div className="compose-paper-head">
          <label htmlFor="draftText">Message</label><span className="compose-postage" aria-hidden="true"><Icon name="mail" size={20} /></span>
        </div>
        <textarea id="draftText" maxLength={1000} rows={4} placeholder="Start your letter…" value={body} onChange={(e) => setBody(e.target.value)} />
        <div className="compose-paper-foot">
          <span className="compose-address"><Icon name="pin" size={14} />{friend && `To ${friend.username}${friend.location ? ` · ${friend.location.name}` : ""}`}</span>
          <small>{body.length} / 1000</small>
        </div>
      </div>
      <button type="button" className="compose-next action" onClick={() => setChoosing(true)} disabled={!friend || !text}>Choose a route <Icon name="chevron" size={16} /></button>
      {choosing && friend && <RouteSheet friend={friend} body={text} onClose={() => setChoosing(false)} onProfile={onProfile} onSent={onSent} />}
    </main>
  );
}
