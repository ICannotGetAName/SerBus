import { useCallback, useEffect, useMemo, useState } from "react";
import MapView from "../components/MapView.jsx";
import RouteOptions from "../components/RouteOptions.jsx";
import { fetchUsers } from "../api/userApi.js";
import { sendMessage, fetchOptions, fetchMeta } from "../api/messageApi.js";
import { useAuth } from "../context/AuthContext.jsx";

const MAX_LENGTH = 1000;

// Write a message, choose who gets it, and pick the route it takes to them.
export default function ComposePage({ draft, onSent, onNeedTicket }) {
  const { user } = useAuth();
  const [users, setUsers] = useState([]);
  const [recipientId, setRecipientId] = useState(draft?.recipientId ? String(draft.recipientId) : "");
  const [body, setBody] = useState(draft?.body ?? "");
  const [options, setOptions] = useState(null);
  const [optionId, setOptionId] = useState(null);
  const [routeNote, setRouteNote] = useState("");
  const [demo, setDemo] = useState(false);
  const [pickUp, setPickUp] = useState(true);
  const [demoSeconds, setDemoSeconds] = useState(15);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetchUsers()
      .then((data) => setUsers(data.users))
      .catch((err) => setError(err.message));
    fetchMeta()
      .then((meta) => setDemoSeconds(meta.demoSeconds))
      .catch(() => {});
  }, []);

  const others = users.filter((u) => u.id !== user.id);
  const recipient = users.find((u) => String(u.id) === recipientId) || null;
  const hasTicket = user.hasTicket;
  const myPlace = user.location?.name ?? null;

  // The routes on offer between the two people right now.
  const loadOptions = useCallback(async () => {
    setOptions(null);
    setOptionId(null);
    setRouteNote("");
    if (!recipientId) return;
    setRouteNote("Looking for routes…");
    try {
      const data = await fetchOptions(recipientId);
      setOptions(data.options);
      // Start with the fastest route this user may take.
      const allowed = data.options.filter((o) => hasTicket || !o.needsTicket);
      const best = allowed.reduce((a, b) => (b.arrivesAt < a.arrivesAt ? b : a), allowed[0]);
      setOptionId(best?.id ?? null);
      setRouteNote("");
    } catch (err) {
      setRouteNote(err.message);
    }
  }, [recipientId, hasTicket, myPlace]);

  useEffect(() => {
    loadOptions();
  }, [loadOptions]);

  const selected = options?.find((o) => o.id === optionId) || null;
  const preview = useMemo(
    () => (selected ? [{ id: selected.id, legs: selected.legs, pin: false }] : []),
    [selected]
  );

  const missing = !recipientId
    ? "Choose who to send it to"
    : !body.trim()
      ? "Write a message"
      : !selected
        ? routeNote || "Choose a route"
        : "";

  const submit = async (e) => {
    e.preventDefault();
    if (missing) {
      setError(missing);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const data = await sendMessage({
        optionId: selected.id,
        body: body.trim(),
        demo,
        pickUp,
        replyTo: draft?.replyTo ?? null,
      });
      onSent(data.message);
    } catch (err) {
      setError(err.message);
      setBusy(false);
      // An offer only lasts a few minutes; get a fresh list.
      if (err.status === 400) loadOptions();
    }
  };

  return (
    <main className="page page--form">
      <header className="topbar">
        <span className="topbar__title"><strong>{draft?.replyTo ? "Reply" : "New message"}</strong></span>
      </header>
      <form className="form" onSubmit={submit}>
        <div className="field">
          <label className="field__label" htmlFor="recipient">To</label>
          <select id="recipient" className="input" value={recipientId} onChange={(e) => setRecipientId(e.target.value)}>
            <option value="">Choose a contact</option>
            {others.map((u) => (
              <option key={u.id} value={u.id}>{u.username}</option>
            ))}
          </select>
          {others.length === 0 && <p className="hint">Nobody else has signed up yet.</p>}
        </div>

        <div className="field">
          <label className="field__label" htmlFor="body">Message</label>
          <textarea
            id="body"
            className="input input--area"
            rows={3}
            maxLength={MAX_LENGTH}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Something worth the wait"
          />
          <p className="hint hint--right">{body.length} / {MAX_LENGTH}</p>
        </div>

        <div className="field">
          <span className="field__label field__label--row">
            <span>
              Route{recipient && myPlace ? `: ${myPlace} to wherever ${recipient.username} is` : ""}
            </span>
            {options && <button type="button" className="link" onClick={loadOptions}>Refresh</button>}
          </span>
          {!recipient && <p className="hint">Choose a contact to see the routes your message can take.</p>}
          {routeNote && (
            <p className="hint">
              {routeNote}{" "}
              {!myPlace && <button type="button" className="link" onClick={onNeedTicket}>Set where you are</button>}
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
              onNeedTicket={onNeedTicket}
            />
          )}
          {options?.some((o) => o.recorded && o.needsTicket) && (
            <p className="hint">Live timetable is unavailable; public transport shows a recorded trip.</p>
          )}
        </div>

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
        <button className="button" type="submit" disabled={busy}>
          {busy ? "Sending…" : "Send it on its way"}
        </button>
      </form>
    </main>
  );
}
