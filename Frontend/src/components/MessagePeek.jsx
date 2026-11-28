import { useMemo } from "react";
import MapView from "./MapView.jsx";
import { clockTime, untilText } from "../utils/format.js";
import { statusText } from "../utils/trip.js";

// A small preview of one message's trip. It opens right under the bubble in
// the chat and pushes the messages below it down.
export default function MessagePeek({ entry, onOpen }) {
  const { message, state } = entry;
  const items = useMemo(
    () => [{ id: message.id, legs: message.legs, lat: state.lat, lon: state.lon, kind: state.kind, status: state.status, finds: state.finds }],
    [message, state]
  );
  const found = state.finds.filter((f) => f.collected);

  return (
    <div className={message.direction === "out" ? "peek peek--out" : "peek"}>
      <div className="map-wrap map-wrap--preview">
        <MapView items={items} selectedId={message.id} fitKey={String(message.id)} />
      </div>
      <div className="peek__text">
        <p className="peek__status">{statusText(state)}</p>
        <p className="peek__sub">
          {state.arrived ? `Arrived at ${clockTime(message.arrivesAt)}` : `Arrives ${clockTime(state.eta)} · ${untilText(state.realRemainingMs)}`}
          {state.delayMin > 0 && <span className="late">{state.delayMin} min late</span>}
        </p>
        {found.length > 0 && (
          <ul className="peek__finds">
            {found.map((find, i) => (
              <li key={i}>{find.name}</li>
            ))}
          </ul>
        )}
        <button type="button" className="link" onClick={() => onOpen(message.id)}>Open the trip</button>
      </div>
    </div>
  );
}
