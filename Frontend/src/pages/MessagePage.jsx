import IconButton from "../components/IconButton.jsx";
import Icon from "../components/Icon.jsx";
import Avatar from "../components/Avatar.jsx";
import { useMemo, useState } from "react";
import MapView from "../components/MapView.jsx";
import Journey from "../components/Journey.jsx";
import SouvenirCollection from "../components/SouvenirCollection.jsx";
import { delayMessage } from "../api/messageApi.js";
import { MODE_BY_ID } from "../constants.js";
import { clockTime, untilText } from "../utils/format.js";
import { statusText } from "../utils/trip.js";

// One message: where it is on the map, when it arrives, and its text once it has arrived.
export default function MessagePage({ entry, loaded, onBack, onReply, onChanged }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const message = entry?.message;
  const state = entry?.state;
  const items = useMemo(
    () =>
      message
        ? [{ id: message.id, legs: message.legs, lat: state.lat, lon: state.lon, kind: state.kind, version: message.reroutes, status: state.status, finds: state.finds }]
        : [],
    [message, state]
  );

  if (!entry) {
    return (
      <main className="page">
        <header className="topbar">
          <IconButton icon="back" label="Back" size={26} onClick={onBack} />
        </header>
        <p className="empty">{loaded ? "Not found" : "…"}</p>
      </main>
    );
  }

  const incoming = message.direction === "in";
  const other = incoming ? message.sender.username : message.recipient.username;
  const mode = MODE_BY_ID[message.mode];
  const canDelay = message.demo && !state.arrived && message.legs.slice(state.legIndex).some((leg) => leg.transit);

  const makeLate = async () => {
    setBusy(true);
    setError("");
    try {
      await delayMessage(message.id);
      await onChanged();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="page page--message">
      <header className="topbar">
        <IconButton icon="back" label="Back" size={26} onClick={onBack} />
        <div className="journey-addressee"><Avatar name={other} /><strong>{other}</strong></div>
        <Icon className="topbar__mode" name={mode?.icon} size={22} />
      </header>

      <section className="map-wrap map-wrap--tall">
        <MapView items={items} selectedId={message.id} fitKey={`${message.id}.${message.reroutes}`} />
      </section>

      <section className="sheet">
        <div className={state.arrived ? "status status--arrived" : state.status === "held" ? "status status--held" : "status"}>
          <p className="status__line">{statusText(state)}</p>
          {state.arrived ? (
            <p className="status__sub">{clockTime(message.arrivesAt)}</p>
          ) : (
            <p className="status__sub">
              ETA {clockTime(message.arrivesAt)} · {untilText(state.realRemainingMs)}
            </p>
          )}
          {state.delayMin > 0 && (
            <p className="late late--big">
              +{state.delayMin} min
            </p>
          )}
          <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(state.progress * 100)}>
            <div className="progress__bar" style={{ width: `${state.progress * 100}%` }} />
          </div>
          <p className="route">{message.originName} → {message.destName}</p>
          {message.reroutes > 0 && (
            <p className="chase">Rerouted{message.reroutes > 1 ? ` ${message.reroutes}×` : ""}</p>
          )}
        </div>

        {state.arrived ? (
          <div className="letter letter--open">
            <p className="letter__body">{message.body ?? "Opening…"}</p>
          </div>
        ) : incoming ? (
          <div className="letter letter--locked">
            <p className="letter__lock"><Icon name="lock" size={30} /></p>
          </div>
        ) : (
          <div className="letter">
            <p className="letter__body">{message.body}</p>
          </div>
        )}

        {canDelay && (
          <div className="demo-box">
            <button type="button" className="button button--late" onClick={makeLate} disabled={busy}>
              {busy ? "…" : "+5 min late"}
            </button>
          </div>
        )}
        {error && <p className="error">{error}</p>}

        {state.arrived && incoming && (
          <button type="button" className="button" onClick={() => onReply(message)}>
            Reply
          </button>
        )}

        <SouvenirCollection finds={state.finds} enabled={message.souvenirCategories?.length > 0} />

        <Journey legs={message.legs} activeIndex={state.legIndex} arrived={state.arrived} />
        {message.recorded && (
          <p className="hint">{message.legs.some((leg) => leg.transit) ? "Recorded timetable" : "Approximate route"}</p>
        )}
      </section>
    </main>
  );
}
