import { useMemo } from "react";
import MapView from "../components/MapView.jsx";
import Icon from "../components/Icon.jsx";
import { MODE_BY_ID } from "../constants.js";
import { clockTime, untilText } from "../utils/format.js";
import { statusText } from "../utils/trip.js";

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

  // The message that arrives soonest gets a card floating over the map.
  const next = onTheWay.reduce((a, b) => (!a || b.state.realRemainingMs < a.state.realRemainingMs ? b : a), null);
  const fitKey = onTheWay.map((l) => `${l.message.id}.${l.message.reroutes}`).sort().join(",");

  return (
    <main className="page page--map">
      <section className="map-wrap map-wrap--full">
        <MapView items={items} onSelect={onOpen} fitKey={fitKey} people={people} onPerson={onOpenChat} />
        {loaded && onTheWay.length === 0 && people.length === 0 && <div className="map-empty">Nothing on the way</div>}
        {next && (
          <button type="button" className="v2float" onClick={() => onOpen(next.message.id)}>
            <span className="v2float__head">
              <span className="v2float__icon"><Icon name={MODE_BY_ID[next.message.mode]?.icon} size={18} /></span>
              <span className="v2float__who">
                <strong>To {next.message.recipient.username}</strong>
                <small>{next.message.originName} → {next.message.destName}</small>
              </span>
              {next.state.delayMin > 0 ? (
                <span className="v2pill v2pill--pink">+{next.state.delayMin} min</span>
              ) : (
                <span className="v2pill v2pill--green">On schedule</span>
              )}
            </span>
            <span className="v2bar">
              <span
                className={next.state.delayMin > 0 ? "v2bar__fill v2bar__fill--late" : "v2bar__fill"}
                style={{ width: `${next.state.progress * 100}%` }}
              />
            </span>
            <span className="v2float__foot">
              {statusText(next.state)} · {clockTime(next.state.eta)} · {untilText(next.state.realRemainingMs)}
            </span>
          </button>
        )}
      </section>
    </main>
  );
}
