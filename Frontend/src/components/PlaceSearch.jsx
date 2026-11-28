import Icon from "./Icon.jsx";
import { useEffect, useRef, useState } from "react";
import { searchLocations } from "../api/locationApi.js";
import { QUICK_PLACES } from "../constants.js";

const TYPE_ICON = { STATION: "tram", ADDRESS: "pin", POI: "star" };

// Text field that searches stations and addresses and lets the user pick one.
export default function PlaceSearch({ label, value, onChange }) {
  const [text, setText] = useState(value?.name ?? "");
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const latest = useRef(0);

  useEffect(() => {
    setText(value?.name ?? "");
  }, [value]);

  // Search a moment after the user stops typing.
  useEffect(() => {
    const query = text.trim();
    if (!open || query.length < 2 || query === value?.name) {
      setResults([]);
      setNote("");
      return undefined;
    }
    const ticket = ++latest.current;
    const timer = setTimeout(async () => {
      try {
        const data = await searchLocations(query);
        if (ticket !== latest.current) return;
        setResults(data.results);
        setNote(
          data.results.length === 0
            ? "No place found"
            : data.recorded
              ? "Live search is unavailable; showing recorded stations"
              : ""
        );
      } catch (err) {
        if (ticket === latest.current) setNote(err.message);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [text, open, value]);

  const pick = (place) => {
    onChange({ name: place.name, lat: place.lat, lon: place.lon, id: place.id ?? null });
    setOpen(false);
    setResults([]);
    setNote("");
  };

  return (
    <div className="field">
      <label className="field__label">{label}</label>
      <input
        className="input"
        value={text}
        placeholder="Station or address"
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setText(e.target.value);
          setOpen(true);
          if (value) onChange(null);
        }}
      />
      {open && results.length > 0 && (
        <ul className="results">
          {results.map((place, i) => (
            <li key={`${place.id ?? place.name}-${i}`}>
              <button type="button" className="results__item" onClick={() => pick(place)}>
                <Icon name={TYPE_ICON[place.type] ?? "pin"} size={18} />
                <span>
                  {place.name}
                  {place.place && <small> · {place.place}</small>}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {note && <p className="hint">{note}</p>}
      {!value && (
        <div className="chips">
          {QUICK_PLACES.map((place) => (
            <button key={place.id} type="button" className="chip" onClick={() => pick(place)}>
              {place.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
