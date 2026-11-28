import Icon from "../components/Icon.jsx";
import { useMemo, useState } from "react";
import MapView from "../components/MapView.jsx";
import Journey from "../components/Journey.jsx";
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
        ? [{ id: message.id, legs: message.legs, lat: state.lat, lon: state.lon, kind: state.kind, status: state.status, finds: state.finds }]
        : [],
    [message, state]
  );

  if (!entry) {
    return (
      <main className="page">
        <header className="topbar">
          <button type="button" className="back" onClick={onBack}>‹ Back</button>
        </header>
        <p className="empty">{loaded ? "This message does not exist (any more)." : "Loading…"}</p>
      </main>
    );
  }

  const incoming = message.direction === "in";
  const other = incoming ? message.sender.username : message.recipient.username;
  const mode = MODE_BY_ID[message.mode];
  const canDelay = message.demo && !state.arrived && message.legs.some((leg) => leg.transit);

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
        <button type="button" className="back" onClick={onBack}>‹ Back</button>
        <span className="topbar__title">
          {incoming ? "From " : "To "}<strong>{other}</strong>
        </span>
        <Icon className="topbar__mode" name={mode?.icon} size={22} />
      </header>

      <section className="map-wrap map-wrap--tall">
        <MapView items={items} selectedId={message.id} fitKey={String(message.id)} />
      </section>

      <section className="sheet">
        <div className={state.arrived ? "status status--arrived" : state.status === "held" ? "status status--held" : "status"}>
          <p className="status__line">{statusText(state)}</p>
          {state.arrived ? (
            <p className="status__sub">Arrived at {clockTime(state.eta)}</p>
          ) : (
            <p className="status__sub">
              Arrives {clockTime(state.eta)} · {untilText(state.realRemainingMs)}
              {message.demo && " (demo speed)"}
            </p>
          )}
          {state.delayMin > 0 && (
            <p className="late late--big">
              {state.delayMin} min late · was due {clockTime(state.plannedEta)}
            </p>
          )}
          <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(state.progress * 100)}>
            <div className="progress__bar" style={{ width: `${state.progress * 100}%` }} />
          </div>
          <p className="route">{message.originName} → {message.destName}</p>
        </div>

        {state.arrived ? (
          <div className="letter letter--open">
            <p className="letter__label">{incoming ? `${other} wrote` : "You wrote"}</p>
            <p className="letter__body">{message.body ?? "Opening…"}</p>
          </div>
        ) : incoming ? (
          <div className="letter letter--locked">
            <p className="letter__lock"><Icon name="lock" size={30} /></p>
            <p className="letter__label">You can read this when it reaches {message.destName}.</p>
          </div>
        ) : (
          <div className="letter">
            <p className="letter__label">You wrote · a surprise for {other} until it arrives</p>
            <p className="letter__body">{message.body}</p>
          </div>
        )}

        {canDelay && (
          <div className="demo-box">
            <p className="demo-box__label">Demo controls</p>
            <button type="button" className="button button--late" onClick={makeLate} disabled={busy}>
              {busy ? "Delaying…" : "Make it 5 min late"}
            </button>
          </div>
        )}
        {error && <p className="error">{error}</p>}

        {state.arrived && incoming && (
          <button type="button" className="button" onClick={() => onReply(message)}>
            Reply to {other}
          </button>
        )}

        {state.finds.length > 0 && (
          <div className="finds">
            <p className="finds__title">Picked up on the way</p>
            {state.finds.map((find, i) =>
              find.collected ? (
                <a key={i} className="find" href={find.url} target="_blank" rel="noreferrer">
                  <Icon className="find__icon find__icon--found" name="star" size={22} filled />
                  <span className="find__text">
                    <strong>{find.name}</strong>
                    <span>
                      {find.venue}
                      {find.startTime && ` · today ${find.startTime}${find.endTime ? `–${find.endTime}` : ""}`}
                    </span>
                  </span>
                  <span className="find__go" aria-hidden="true">›</span>
                </a>
              ) : (
                <div key={i} className="find find--hidden">
                  <Icon className="find__icon" name="question" size={22} />
                  <span className="find__text">
                    <strong>Something is happening up ahead</strong>
                    <span>Revealed when the message passes it</span>
                  </span>
                </div>
              )
            )}
            <p className="hint">Events from muenchen.de</p>
          </div>
        )}

        <Journey legs={message.legs} activeIndex={state.legIndex} arrived={state.arrived} />
        {message.recorded && (
          <p className="hint">This trip replays recorded or simplified data because live data was unavailable.</p>
        )}
      </section>
    </main>
  );
}
