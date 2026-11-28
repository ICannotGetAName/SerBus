import { SOUVENIR_THEMES } from "@shared/souvenirs.js";
import Icon from "./Icon.jsx";

const labels = { together: "Events", history: "History", food: "Food", nature: "Nature", surprise: "Surprise me" };

export default function SouvenirPicker({ enabled, onEnabledChange, value, onChange, disabled }) {
  const toggle = (id) => {
    if (id === "surprise") return onChange(["surprise"]);
    const specific = value.filter((theme) => theme !== "surprise");
    const next = specific.includes(id) ? specific.filter((theme) => theme !== id) : [...specific, id];
    onChange(next.length ? next : ["surprise"]);
  };
  return (
    <>
      <label className="ride-discover"><b>Bring back a little Munich</b>
        <input type="checkbox" id="pickup" checked={enabled} onChange={(e) => onEnabledChange(e.target.checked)} disabled={disabled} />
        <span className="ride-switch" aria-hidden="true" />
      </label>
      {enabled && <div className="ride-themes" role="group" aria-label="Discovery themes">
        {SOUVENIR_THEMES.map((theme) => <label key={theme.id} className="ride-theme">
          <input type="checkbox" checked={value.includes(theme.id)} onChange={() => toggle(theme.id)} disabled={disabled} />
          <Icon name={theme.icon} size={14} />{labels[theme.id]}
        </label>)}
      </div>}
    </>
  );
}
