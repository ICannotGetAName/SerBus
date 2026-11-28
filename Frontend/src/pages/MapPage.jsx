import { useEffect, useMemo, useRef, useState } from "react";
import { delayMessage } from "../api/messageApi.js";
import Avatar from "../components/Avatar.jsx";
import Icon from "../components/Icon.jsx";
import MapView from "../components/MapView.jsx";
import { filterNames, findKey, findTheme, webLink } from "../components/mapMarkers.js";
import { MODE_BY_ID } from "../constants.js";
import { clockTime } from "../utils/format.js";
import { statusText } from "../utils/trip.js";
import { SOUVENIR_THEME_BY_ID } from "@shared/souvenirs.js";

function MapDialog({ children, onClose }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    const handset = dialog.closest(".handset") || dialog.parentElement;
    function position() {
      const bounds = handset.getBoundingClientRect();
      dialog.style.left = `${bounds.left + 12}px`;
      dialog.style.width = `${bounds.width - 24}px`;
      dialog.style.bottom = `${Math.max(0, window.innerHeight - bounds.bottom) + 18}px`;
      dialog.style.maxHeight = `${Math.max(100, bounds.height - 85)}px`;
    }
    position();
    dialog.showModal();
    const observer = new ResizeObserver(position);
    observer.observe(handset);
    return () => { observer.disconnect(); dialog.close(); };
  }, []);
  return (
    <dialog className="atlas-popup" ref={ref} aria-labelledby="atlas-title"
      onCancel={event => { event.preventDefault(); onClose(); }}
      onClick={event => {
        if (event.target !== ref.current) return;
        const box = ref.current.getBoundingClientRect();
        if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) onClose();
      }}>
      <button type="button" className="atlas-dismiss" onClick={onClose} aria-label="Close popup"><Icon name="x" size={18} /></button>
      {children}
    </dialog>
  );
}

function PlaceCard({ place }) {
  const theme = findTheme(place);
  const [failed, setFailed] = useState(false);
  const photo = place.photo;
  const credit = [photo?.author, photo?.license, photo?.source].filter(Boolean).join(" · ");
  return (
    <article className="atlas-place-card">
      {!failed && webLink(photo?.url) && webLink(photo?.sourceUrl) && (
        <a className="atlas-place-photo" href={photo.sourceUrl} target="_blank" rel="noopener noreferrer" title={credit || "Photo source"}>
          <img src={photo.url} alt={place.name} onError={() => setFailed(true)} referrerPolicy="no-referrer" />
          <small>{credit || "Photo source"}</small>
        </a>
      )}
      <div className="atlas-card-content">
        <div className="atlas-place-type">
          <span data-category={theme.id}><Icon name={theme.icon} size={14} />{filterNames[theme.id]}</span>
          {webLink(place.url) && <a href={place.url} target="_blank" rel="noopener noreferrer" aria-label={`Open website for ${place.name}`} title="Visit website">↗</a>}
        </div>
        <h2 id="atlas-title">{place.name}</h2>
        <p className="atlas-caption">{[place.venue !== place.name && place.venue, place.type].filter(Boolean).join(" · ")}</p>
        {place.description && <p className="atlas-description">{place.description}</p>}
      </div>
    </article>
  );
}

function LetterCard({ entry, onChanged }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { message, state } = entry;
  const delay = async () => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await delayMessage(message.id);
      await onChanged?.();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };
  const canDelay = message.demo && !state.arrived && message.legs.slice(state.legIndex).some(leg => leg.transit);
  return (
    <article className="atlas-card-content">
      <header className="atlas-letter-heading">
        <Icon name="mail" size={30} />
        <div><h2 id="atlas-title">Letter to <i>{message.recipient.username}</i></h2>
          <p className="atlas-caption">From {message.sender.username} · {state.arrived ? "Delivered" : "In transit"}</p></div>
      </header>
      <p className="atlas-letter-body" dir="auto">{message.body}</p>
      <p className="atlas-caption">{statusText(state)} · {clockTime(message.arrivesAt)}</p>
      {state.delayMin > 0 && <p className="atlas-caption">+{state.delayMin} min delay</p>}
      {message.recorded && <p className="atlas-caption">{MODE_BY_ID[message.mode]?.ticket ? "Recorded timetable" : "Simplified route"}</p>}
      {canDelay && <button type="button" className="atlas-action" onClick={delay} disabled={busy}>{busy ? "Updating…" : "Make it 5 min late"}</button>}
      {error && <p className="atlas-caption" role="alert">{error}</p>}
    </article>
  );
}

export default function MapPage({ user, friends, live, loaded, error, initialId, onOpenChat, onProfile, onChanged, onWrite }) {
  const [activeId, setActiveId] = useState(initialId);
  const [filters, setFilters] = useState([]);
  const [popup, setPopup] = useState(null);
  useEffect(() => { setActiveId(initialId); }, [initialId]);
  const close = () => setPopup(null);

  // The API only releases incoming routes on delivery. The atlas tracks
  // outgoing envelopes; received keepsakes remain accessible inside Chat.
  const ongoing = useMemo(() => live.filter(({ message, state }) => message.direction === "out" && !state.arrived), [live]);
  const selected = ongoing.find(({ message }) => String(message.id) === String(activeId)) || ongoing[0];
  const selectedId = selected?.message.id;
  const items = useMemo(() => ongoing.map(({ message, state }) => ({
    id: message.id, legs: message.legs, lat: state.lat, lon: state.lon, status: state.status, version: message.reroutes,
    label: `To ${message.recipient.username}`,
    finds: message.id === selectedId ? message.finds.filter(f => f.collected && (!filters.length || filters.includes(findTheme(f).id))) : [],
  })), [ongoing, selectedId, filters]);
  const people = useMemo(() => {
    const pins = friends.filter(friend => friend.location).map(friend => ({
      id: friend.id, ...friend.location, name: friend.username, station: friend.location.name,
    }));
    if (user.location) pins.push({
      id: user.id, ...user.location, name: user.username, station: user.location.name, me: true,
    });
    return pins;
  }, [friends, user]);

  const dialogPerson = popup?.kind === "person" && people.find(p => p.id === popup.id);
  const dialogEntry = popup && live.find(({ message }) => message.id === popup.id && message.direction === "out");
  const dialogPlace = popup?.kind === "place" && dialogEntry?.message.finds.find(f => f.collected && findKey(f) === popup.key);
  const showDialog = popup?.kind === "list" || dialogPerson || dialogPlace || (popup?.kind === "letter" && dialogEntry);
  const select = id => { setActiveId(id); close(); };
  const toggleFilter = id => {
    setFilters(old => id === "all" ? [] : old.includes(id) ? old.filter(f => f !== id) : [...old, id]);
  };

  return (
    <main className="page atlas-page" aria-label="Munich map" data-filter={filters.length ? "selected" : "all"}>
      <MapView items={items} selectedId={selectedId} fitKey={`${selectedId ?? ""}.${selected?.message.reroutes ?? ""}`}
        full people={people} onPerson={id => setPopup({ kind: "person", id })}
        onSelect={select} onLetter={id => { setActiveId(id); setPopup({ kind: "letter", id }); }}
        onFind={key => setPopup({ kind: "place", id: selectedId, key })} />
      <header className="atlas-toolbar">
        <span className="atlas-city"><Icon name="pin" size={15} />Munich</span>
        <button type="button" className="atlas-letters" aria-label={`Journeys, ${ongoing.length} in transit`} onClick={() => setPopup({ kind: "list" })}>
          <Icon name="mail" size={20} />{ongoing.length > 0 && <b>{ongoing.length}</b>}
        </button>
        {selected && <div className="atlas-filters" role="group" aria-label="Filter discoveries">
          {["all", ...Object.keys(filterNames)].map(id =>
            <button key={id} type="button" aria-pressed={id === "all" ? !filters.length : filters.includes(id)} onClick={() => toggleFilter(id)}>
              {id !== "all" && <Icon name={SOUVENIR_THEME_BY_ID[id].icon} size={14} />}
              {id === "all" ? "All" : filterNames[id]}
            </button>)}
        </div>}
      </header>
      {!ongoing.length && (loaded || error) && <div className="atlas-empty-card" role="status">
        <b>{error || "No letters in transit"}</b>
        {!error && onWrite && <button type="button" onClick={onWrite}>Write a message <Icon name="send" size={13} /></button>}
      </div>}
      {showDialog && <MapDialog onClose={close}>
        {popup.kind === "list" && <section className="atlas-card-content">
          <h2 id="atlas-title">In transit</h2>
          {!ongoing.length && <p className="atlas-caption">No letters in transit.</p>}
          {ongoing.map(({ message }) => (
            <button type="button" key={message.id} className="atlas-choice" aria-pressed={message.id === selectedId} onClick={() => select(message.id)}>
              <Avatar name={message.recipient.username} />
              <span><strong>To {message.recipient.username}</strong><small>{message.legs.filter(leg => leg.transit).map(leg => leg.label).join(" → ") || MODE_BY_ID[message.mode]?.label} · ETA {clockTime(message.arrivesAt)}</small></span>
              {message.id === selectedId && <Icon name="check" size={18} />}
            </button>
          ))}
        </section>}
        {popup.kind === "letter" && <LetterCard key={popup.id} entry={dialogEntry} onChanged={onChanged} />}
        {popup.kind === "place" && <PlaceCard key={popup.key} place={dialogPlace} />}
        {popup.kind === "person" && <section className="atlas-card-content">
          <header className="atlas-letter-heading"><Avatar name={dialogPerson.name} /><div><h2 id="atlas-title">{dialogPerson.name}</h2>
            <p className="atlas-caption">{dialogPerson.me ? "You" : "Friend"}</p></div></header>
          <p className="atlas-station"><Icon name="pin" size={17} /> {dialogPerson.station}</p>
          <button type="button" className="atlas-action" onClick={() => dialogPerson.me ? onProfile?.() : onOpenChat(dialogPerson.id)}>{dialogPerson.me ? "Open my profile" : `Chat with ${dialogPerson.name}`}</button>
        </section>}
      </MapDialog>}
    </main>
  );
}
