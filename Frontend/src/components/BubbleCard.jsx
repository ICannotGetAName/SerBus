import Icon from "./Icon.jsx";
import { MODE_BY_ID } from "../constants.js";
import { clockTime, untilText } from "../utils/format.js";

// What a message rode on, in a few words: its lines, or how it travelled.
function rideLabel(message) {
  const lines = message.legs.filter((leg) => leg.transit).map((leg) => leg.label);
  return lines.length > 0 ? [...new Set(lines)].join(" › ") : MODE_BY_ID[message.mode]?.label ?? "";
}

// One message in a chat, as a card with its route, a progress bar
// and status pills. Tapping the card opens the small trip preview under it;
// "Track on map" goes to the full trip.
export default function BubbleCard({ message, state, onPeek, onOpen }) {
  const mine = message.direction === "out";
  const late = state.delayMin > 0;
  const found = state.finds.filter((f) => f.collected).length;
  const ride = rideLabel(message);

  return (
    <div className={mine ? "v2row v2row--out" : "v2row"}>
      <div
        className={state.arrived ? "v2msg" : late ? "v2msg v2msg--late" : "v2msg v2msg--riding"}
        role="button"
        tabIndex={0}
        onClick={() => onPeek(message.id)}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onPeek(message.id)}
      >
        <div className="v2msg__head">
          <strong>{state.arrived ? `${mine ? "You" : message.sender.username} · ${ride}` : `Sent via ${ride}`}</strong>
          <span className="v2msg__pills">
            {late && <span className="v2pill v2pill--pink">+{state.delayMin} min</span>}
            {state.arrived ? (
              <span className="v2pill v2pill--green">Delivered</span>
            ) : (
              !late && <span className="v2pill v2pill--blue">{untilText(state.realRemainingMs)}</span>
            )}
          </span>
        </div>
        <div className="v2msg__route">
          {message.originName} → {message.destName}
          {state.arrived && ` · ${clockTime(message.arrivesAt)}`}
        </div>

        {!state.arrived && (
          <div className="v2bar">
            <div className={late ? "v2bar__fill v2bar__fill--late" : "v2bar__fill"} style={{ width: `${state.progress * 100}%` }} />
          </div>
        )}

        <p className="v2msg__text">{message.body ?? ""}</p>

        {!state.arrived && (
          <div className="v2lock">
            <Icon name="lock" size={16} />
            <span>
              <strong>Hidden until arrival</strong>
              <small>Arrives {clockTime(state.eta)}</small>
            </span>
            <button
              type="button"
              className="v2btn"
              onClick={(e) => {
                e.stopPropagation();
                onOpen(message.id);
              }}
            >
              Track on map
            </button>
          </div>
        )}

        {found > 0 && (
          <span className="v2pill v2pill--amber">
            <Icon name="star" size={11} filled /> {found} {found === 1 ? "souvenir" : "souvenirs"}
          </span>
        )}
      </div>
    </div>
  );
}
