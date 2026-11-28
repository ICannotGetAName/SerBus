import { SOUVENIR_THEMES } from "@shared/souvenirs.js";
import Icon from "./Icon.jsx";

export default function SouvenirPicker({ enabled, onEnabledChange, value, onChange, disabled }) {
  const toggle = (id) => {
    if (id === "surprise") return onChange(["surprise"]);
    const specific = value.filter((theme) => theme !== "surprise");
    const next = specific.includes(id) ? specific.filter((theme) => theme !== id) : [...specific, id];
    onChange(next.length ? next : ["surprise"]);
  };

  return (
    <section className="souvenir-picker" aria-label="Message souvenirs">
      <label className="check">
        <input type="checkbox" checked={enabled} onChange={(e) => onEnabledChange(e.target.checked)} disabled={disabled} />
        <span>
          <strong>Bring back a little Munich</strong>
          <small>A little story, a green corner, a plan for two. Let your message find something worth sharing.</small>
        </span>
      </label>
      {enabled && (
        <fieldset className="souvenir-picker__themes" disabled={disabled}>
          <legend>What should it look for?</legend>
          {SOUVENIR_THEMES.map((theme) => (
            <label key={theme.id} className={`souvenir-choice${value.includes(theme.id) ? " souvenir-choice--selected" : ""}`}>
              <input type="checkbox" checked={value.includes(theme.id)} onChange={() => toggle(theme.id)} />
              <Icon name={theme.icon} size={22} />
              <span><strong>{theme.label}</strong><small>{theme.note}</small></span>
            </label>
          ))}
          <p className="hint">Pick a few themes, or leave it to the journey. Up to two souvenirs, revealed along the way.</p>
        </fieldset>
      )}
    </section>
  );
}
