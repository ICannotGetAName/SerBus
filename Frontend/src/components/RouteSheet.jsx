import { useEffect, useRef, useState } from "react";
import MapView from "./MapView.jsx";
import Icon from "./Icon.jsx";
import RouteOptions from "./RouteOptions.jsx";
import SouvenirPicker from "./SouvenirPicker.jsx";
import { sendMessage, fetchOptions } from "../api/messageApi.js";
import { useAuth } from "../context/AuthContext.jsx";
import "../styles/route-sheet.css";

export default function RouteSheet({ friend, body, onSent, onClose, onProfile }) {
  const { user } = useAuth();
  const [options, setOptions] = useState(null);
  const [optionId, setOptionId] = useState(null);
  const [revision, setRevision] = useState(0);
  const [demo, setDemo] = useState(false);
  const [pickUp, setPickUp] = useState(true);
  const [categories, setCategories] = useState(["surprise"]);
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState("");
  const [busy, setBusy] = useState(false);
  const dialog = useRef(null);
  const submitting = useRef(false);
  const { hasTicket } = user;

  // A native modal keeps tab and Escape in the sheet. Match its top-layer
  // bounds to the actual phone glass on desktop and to the screen on mobile.
  useEffect(() => {
    const modal = dialog.current;
    const phone = modal.closest(".handset") || modal.closest(".phone");
    const syncBounds = () => {
      if (!phone) return;
      const bounds = phone.getBoundingClientRect();
      Object.assign(modal.style, {
        top: `${bounds.top}px`, left: `${bounds.left}px`,
        width: `${bounds.width}px`, height: `${bounds.height}px`,
        borderRadius: getComputedStyle(phone).borderRadius,
      });
    };
    syncBounds();
    modal.showModal();
    const observer = new ResizeObserver(syncBounds);
    if (phone) observer.observe(phone);
    window.addEventListener("resize", syncBounds);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", syncBounds);
      modal.close();
    };
  }, []);

  useEffect(() => {
    let current = true;
    setOptions(null);
    setOptionId(null);
    setLoadError("");
    fetchOptions(friend.id).then(({ options: offered }) => {
      if (!current) return;
      const allowed = offered.filter((o) => hasTicket || !o.needsTicket);
      const best = allowed.reduce((a, b) => (!a || b.arrivesAt < a.arrivesAt) ? b : a, null);
      setOptions(offered);
      setOptionId(best?.id ?? null);
    }).catch((err) => { if (current) setLoadError(err.message); });
    return () => { current = false; };
  }, [friend.id, hasTicket, revision]);

  const selected = options?.find((option) => option.id === optionId);
  const send = async () => {
    if (submitting.current || !selected) return;
    submitting.current = true;
    setBusy(true);
    setError("");
    try {
      const { message } = await sendMessage({ optionId, body, demo, pickUp, souvenirCategories: categories });
      onSent(message);
    } catch (err) {
      setError(err.message);
      if (err.status === 400) setRevision((attempt) => attempt + 1);
      submitting.current = false;
      setBusy(false);
    }
  };

  return (
    <dialog ref={dialog} className="ride-dialog" aria-label="Choose a route"
      onClick={(e) => { if (e.target === dialog.current && !busy) onClose(); }}
      onCancel={(e) => { e.preventDefault(); if (!busy) onClose(); }}>
      <div className="ride-sheet">
        <span className="ride-handle" aria-hidden="true" />
        <header className="ride-head">
          <button type="button" className="ride-close" aria-label="Cancel" onClick={onClose} disabled={busy}><Icon name="x" size={17} /></button>
          <p className="ride-quote">{body}</p>
        </header>
        <div className="ride-scroll">
          {!options && !loadError && <p className="ride-unavailable" role="status">Finding routes…</p>}
          {loadError && <div className="ride-unavailable" role="alert"><p>{loadError}</p>
            <button type="button" onClick={() => setRevision((value) => value + 1)}>Try again</button>{" · "}
            <button type="button" onClick={onProfile}>Delivery settings</button></div>}
          {selected && <figure className="ride-preview">
            <div className="ride-map-field"><MapView items={[{ id: optionId, legs: selected.legs, pin: false }]} selectedId={optionId} fitKey={optionId} /></div>
            <figcaption><b>A</b>{selected.legs[0].from.name}<span>→</span><b>B</b>{selected.legs.at(-1).to.name}</figcaption>
          </figure>}
          {options && <>
            {!options.length && <p className="ride-unavailable" role="status">No routes available.</p>}
            <RouteOptions options={options} selectedId={optionId} onSelect={setOptionId} hasTicket={hasTicket} disabled={busy} />
            {options.some((o) => o.needsTicket) && !hasTicket && <button type="button" className="ride-profile" onClick={onProfile} disabled={busy}>Manage Deutschlandticket</button>}
            <SouvenirPicker enabled={pickUp} onEnabledChange={setPickUp} value={categories} onChange={setCategories} disabled={busy} />
            <label className="ride-demo"><input type="checkbox" checked={demo} onChange={(e) => setDemo(e.target.checked)} disabled={busy} />Demo mode</label>
          </>}
          {error && <p className="error" role="alert">{error}</p>}
        </div>
        <footer className="ride-send">
          <button className="action" type="button" onClick={send} disabled={busy || !selected}><Icon name="mail" size={17} />{busy ? "Sending…" : `Send to ${friend.username}`}</button>
        </footer>
      </div>
    </dialog>
  );
}
