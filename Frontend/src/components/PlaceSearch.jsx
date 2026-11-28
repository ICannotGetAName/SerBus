import { useEffect, useId, useState } from "react";
import { searchLocations } from "../api/locationApi.js";
import Icon from "./Icon.jsx";

const TYPE_ICON = { STATION: "tram", ADDRESS: "pin", POI: "star" };

export default function PlaceSearch({ label, value, onChange, disabled = false }) {
  const id = useId();
  const [text, setText] = useState("");
  const [results, setResults] = useState([]);
  const [note, setNote] = useState("");
  const query = text.trim();

  useEffect(() => {
    if (query.length < 2) return;
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const data = await searchLocations(query);
        if (!active) return;
        setResults(data.results);
        setNote(data.results.length === 0 ? "No place found" : data.recorded ? "Showing recorded stations" : "");
      } catch (err) {
        if (active) setNote(err.message);
      }
    }, 300);
    return () => { active = false; clearTimeout(timer); };
  }, [query]);

  return (
    <div className="account-place-search">
      <label htmlFor={id}>{label}</label>
      <input id={id} type="search" autoFocus value={text} placeholder={value?.name ?? "Station or address"}
        disabled={disabled} onChange={(e) => {
          setText(e.target.value);
          if (e.target.value.trim() !== query) { setNote(""); setResults([]); }
        }} />
      {results.length > 0 && (
        <ul>
          {results.map((place, index) => (
            <li key={`${place.id ?? place.name}-${index}`}>
              <button type="button" disabled={disabled} onClick={() => onChange({
                name: place.name, lat: place.lat, lon: place.lon, id: place.id ?? null,
              })}>
                <Icon name={TYPE_ICON[place.type] ?? "pin"} size={17} />
                <span>{place.name}{place.place && <small> · {place.place}</small>}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {note && <p className="friend-notice" role="status">{note}</p>}
      {value && <button type="button" className="remove-stop" disabled={disabled} onClick={() => onChange(null)}>Clear preferred stop</button>}
    </div>
  );
}
