import { useCallback, useEffect, useMemo, useState } from "react";
import MapView from "./MapView.jsx";
import RouteOptions from "./RouteOptions.jsx";
import { sendMessage, fetchOptions, fetchMeta } from "../api/messageApi.js";
import { useAuth } from "../context/AuthContext.jsx";

// Slides up inside a chat once a message is written: pick the route it takes
// to the other person, then send it.
export default function RouteSheet({ friend, body, onSent, onClose, onProfile }) {
  const { user } = useAuth();
  const [options, setOptions] = useState(null);
  const [optionId, setOptionId] = useState(null);
  const [note, setNote] = useState("Looking for routes…");
  const [demo, setDemo] = useState(false);
  const [pickUp, setPickUp] = useState(true);
  const [demoSeconds, setDemoSeconds] = useState(15);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const hasTicket = user.hasTicket;
  const myPlace = user.location?.name ?? null;

  useEffect(() => {
    fetchMeta()
      .then((meta) => setDemoSeconds(meta.demoSeconds))
      .catch(() => {});
  }, []);

  // The routes on offer between the two people right now.
  const loadOptions = useCallback(async () => {
    setOptions(null);
    setOptionId(null);
    setNote("Looking for routes…");
    try {
      const data = await fetchOptions(friend.id);
      setOptions(data.options);
      // Start with the fastest route this user may take.
      const allowed = data.options.filter((o) => hasTicket || !o.needsTicket);
      const best = allowed.reduce((a, b) => (b.arrivesAt < a.arrivesAt ? b : a), allowed[0]);
      setOptionId(best?.id ?? null);
      setNote("");
    } catch (err) {
      setNote(err.message);
    }
  }, [friend.id, hasTicket, myPlace]);

  useEffect(() => {
    loadOptions();
  }, [loadOptions]);

  const selected = options?.find((o) => o.id === optionId) || null;
  const preview = useMemo(
    () => (selected ? [{ id: selected.id, legs: selected.legs, pin: false }] : []),
    [selected]
  );

  const send = async () => {
    if (!selected) return;
    setBusy(true);
    setError("");
    try {
      const data = await sendMessage({ optionId: selected.id, body, demo, pickUp });
      onSent(data.message);
    } catch (err) {
      setError(err.message);
      setBusy(false);
      // An offer only lasts a few minutes; get a fresh list.
      if (err.status === 400) loadOptions();
    }
  };

  return (
    <div className="sheet-wrap" role="dialog" aria-label="Choose a route">
      <button type="button" className="sheet-wrap__shade" aria-label="Back to the chat" onClick={onClose} />
      <div className="routesheet">
        <div className="routesheet__head">
          <h2 className="routesheet__title">How should it travel to {friend.username}?</h2>
          <button type="button" className="link" onClick={onClose}>Cancel</button>
        </div>
        <p className="routesheet__quote">{body}</p>

        {note && (
          <p className="hint">
            {note}{" "}
            {!myPlace && <button type="button" className="link" onClick={onProfile}>Set where you are</button>}
          </p>
        )}
        {selected && (
          <div className="map-wrap map-wrap--preview">
            <MapView items={preview} selectedId={selected.id} fitKey={selected.id} />
          </div>
        )}
        {options && (
          <RouteOptions
            options={options}
            selectedId={optionId}
            onSelect={setOptionId}
            hasTicket={hasTicket}
            onNeedTicket={onProfile}
          />
        )}
        {options?.some((o) => o.recorded && o.needsTicket) && (
          <p className="hint">Live timetable is unavailable; public transport shows a recorded trip.</p>
        )}

        <label className="check">
          <input type="checkbox" checked={pickUp} onChange={(e) => setPickUp(e.target.checked)} />
          <span>
            <strong>Pick something up on the way</strong>
            <small>The message brings along one or two things happening in Munich today near its route.</small>
          </span>
        </label>
        <label className="check">
          <input type="checkbox" checked={demo} onChange={(e) => setDemo(e.target.checked)} />
          <span>
            <strong>Demo mode</strong>
            <small>The whole trip takes about {demoSeconds} seconds, and you can make it late by hand.</small>
          </span>
        </label>

        {error && <p className="error">{error}</p>}
        <button className="button" type="button" onClick={send} disabled={busy || !selected}>
          {busy ? "Sending…" : "Send it on its way"}
        </button>
      </div>
    </div>
  );
}
