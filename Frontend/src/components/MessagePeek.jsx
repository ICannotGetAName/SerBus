import { useMemo } from "react";
import MapView from "./MapView.jsx";
import IconButton from "./IconButton.jsx";
import SouvenirCollection from "./SouvenirCollection.jsx";
import { statusText } from "../utils/trip.js";

// A small preview of one message's trip. It opens right under the bubble in
// the chat and pushes the messages below it down.
export default function MessagePeek({ entry, onOpen }) {
  const { message, state } = entry;
  const items = useMemo(
    () => [{ id: message.id, legs: message.legs, lat: state.lat, lon: state.lon, kind: state.kind, version: message.reroutes, status: state.status, finds: state.finds }],
    [message, state]
  );

  return (
    <div className={message.direction === "out" ? "peek peek--out" : "peek"}>
      <div className="map-wrap map-wrap--preview">
        <MapView items={items} selectedId={message.id} fitKey={`${message.id}.${message.reroutes}`} />
      </div>
      <div className="peek__text">
        <p className="peek__status">{statusText(state)}</p>
        <SouvenirCollection finds={state.finds} enabled={message.souvenirCategories?.length > 0} arrived={state.arrived} />
      </div>
      <span className="peek__open">
        <IconButton icon="expand" label="Open the whole trip" tone="solid" size={18} onClick={() => onOpen(message.id)} />
      </span>
    </div>
  );
}
