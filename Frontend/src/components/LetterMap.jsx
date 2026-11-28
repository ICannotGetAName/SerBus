import MapView from "./MapView.jsx";

// The same live geometry powers the chat thumbnail and the expanded letter.
export default function LetterMap({ entry, thumbnail = false }) {
  const { message, state } = entry;
  const item = {
    id: message.id,
    legs: message.legs,
    lat: state.lat,
    lon: state.lon,
    kind: state.kind,
    status: state.status,
    version: message.reroutes,
  };
  return (
    <MapView items={[item]} selectedId={message.id} fitKey={`${message.id}.${message.reroutes}`}
      interactive={false} endpoints={!thumbnail} ariaLabel="Letter route" />
  );
}
