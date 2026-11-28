import Avatar from "./Avatar.jsx";
import Icon from "./Icon.jsx";
import MessagePeek from "./MessagePeek.jsx";
import { clockTime } from "../utils/format.js";

export default function BubbleCard({ message, state, open, onPeek, onOpen }) {
  const mine = message.direction === "out";
  const region = `letter-journey-${message.id}`;
  return (
    <article className={`conversation-message ${mine ? "outgoing" : "incoming"}`} aria-label={`Message from ${message.sender.username}`}>
      <div className={`conversation-letter${open ? " is-open" : ""}`}>
        <button type="button" className="conversation-bubble" onClick={onPeek} aria-expanded={open} aria-controls={region}>
          <span className="conversation-body">{message.body}</span>
          <span className="conversation-disclosure" aria-label={open ? "Hide journey" : "Show journey"}><Icon name="map" size={15} /></span>
        </button>
        {open && <div id={region} className="conversation-journey"><MessagePeek entry={{ message, state }} onOpen={onOpen} /></div>}
      </div>
      <div className="conversation-receipt">
        {!mine && <Avatar name={message.sender.username} />}
        {!state.arrived && <progress className="conversation-progress" value={state.progress} max={1} aria-label="Letter delivery progress" />}
        <span>{state.arrived ? "Delivered · " : "In transit · ETA "}{clockTime(message.arrivesAt)}</span>
      </div>
    </article>
  );
}
