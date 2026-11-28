import { useMemo } from "react";
import MapView from "../components/MapView.jsx";

// Every message of mine that is on its way, on one map. Tap one to follow it.
export default function MapPage({ live, loaded, onOpen }) {
  const onTheWay = useMemo(() => live.filter((l) => !l.state.arrived), [live]);
  const items = useMemo(
    () =>
      onTheWay.map(({ message, state }) => ({
        id: message.id,
        legs: message.legs,
        lat: state.lat,
        lon: state.lon,
        kind: state.kind, version: message.reroutes,
        status: state.status,
      })),
    [onTheWay]
  );
  const fitKey = onTheWay.map((l) => `${l.message.id}.${l.message.reroutes}`).sort().join(",");

  return (
    <main className="page page--map">
      <section className="map-wrap map-wrap--full">
        <MapView items={items} onSelect={onOpen} fitKey={fitKey} />
        {loaded && onTheWay.length === 0 && <div className="map-empty">Nothing on the way</div>}
      </section>
    </main>
  );
}
