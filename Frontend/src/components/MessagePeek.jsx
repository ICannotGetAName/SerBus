import { useMemo } from "react";
import MapView from "./MapView.jsx";
import IconButton from "./IconButton.jsx";
import { statusText } from "../utils/trip.js";

// A small preview of one message's trip. It opens right under the bubble in
// the chat and pushes the messages below it down.
export default function MessagePeek({ entry, onOpen }) {
  const { message, state } = entry;
  const items = useMemo(
    () => [{ id: message.id, legs: message.legs, lat: state.lat, lon: state.lon, kind: state.kind, version: message.reroutes, status: state.status, finds: state.finds }],
    [message, state]
  );
  const found = state.finds.filter((f) => f.collected);

  return (
    <div className={message.direction === "out" ? "peek peek--out" : "peek"}>
      <div className="map-wrap map-wrap--preview">
        <MapView items={items} selectedId={message.id} fitKey={`${message.id}.${message.reroutes}`} />
      </div>
      <div className="peek__text">
        <p className="peek__status">{statusText(state)}</p>
        {found.length > 0 && (
          <ul className="peek__finds">
            {found.map((find, i) => (
              <li key={i}>{find.name}</li>
            ))}
          </ul>
        )}
      </div>
      <span className="peek__open">
        <IconButton icon="expand" label="Open the whole trip" tone="solid" size={18} onClick={() => onOpen(message.id)} />
      </span>
    </div>
  );
}
