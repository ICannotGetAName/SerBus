import { useMemo } from "react";
import MapView from "../components/MapView.jsx";

// One map with my friends as avatar pins and every message of mine that is
// on its way. Tap a friend to chat, a message to follow it.
export default function MapPage({ user, friends, live, loaded, onOpen, onOpenChat }) {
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
  // Friends who share where they are, and me, as avatar pins.
  const people = useMemo(() => {
    const pins = friends
      .filter((f) => f.location)
      .map((f) => ({ id: f.id, name: f.username, lat: f.location.lat, lon: f.location.lon }));
    if (user.location) pins.push({ id: "me", name: user.username, lat: user.location.lat, lon: user.location.lon, me: true });
    return pins;
  }, [friends, user]);

  const fitKey = onTheWay.map((l) => `${l.message.id}.${l.message.reroutes}`).sort().join(",");

  return (
    <main className="page page--map">
      <section className="map-wrap map-wrap--full">
        <MapView items={items} onSelect={onOpen} fitKey={fitKey} people={people} onPerson={onOpenChat} />
        {loaded && onTheWay.length === 0 && people.length === 0 && <div className="map-empty">Nothing on the way</div>}
      </section>
    </main>
  );
}
