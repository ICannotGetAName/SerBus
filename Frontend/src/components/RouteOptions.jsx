import Icon from "./Icon.jsx";
import { kindStyle } from "../constants.js";
import { clockTime } from "../utils/format.js";

const fixedModes = { WALK: "Walk", BIKE: "Bicycle", CAR: "Drive" };
function stampFor(leg) {
  const icon = kindStyle(leg.kind).icon;
  return leg.kind === "UBAHN" || icon === "mail" ? "train" : icon;
}
const duration = (ms) => Math.max(1, Math.round(ms / 60000));

export default function RouteOptions({ options, selectedId, onSelect, hasTicket, disabled }) {
  const fastest = Math.min(...options.filter((o) => hasTicket || !o.needsTicket).map((o) => o.arrivesAt));
  return (
    <div className="ride-options" role="radiogroup" aria-label="Delivery routes">
      {options.map((option) => {
        const locked = option.needsTicket && !hasTicket;
        const transit = option.legs.filter((leg) => leg.transit);
        const ride = stampFor(transit[0] || option.legs[0]);
        const changes = Math.max(0, transit.length - 1);
        return (
          <label key={option.id} className="ride-option" data-ride={ride}>
            <input type="radio" name="deliveryRoute" value={option.id} checked={selectedId === option.id}
              disabled={locked || disabled} onChange={() => onSelect(option.id)} />
            <img src={`/studio/ride-${ride}.svg`} alt="" />
            <span className="ride-option-main">
              <span className="ride-leg-chain">
                {option.legs.map((leg, i) => (
                  <span key={i} className="ride-leg">{i > 0 && <i aria-hidden="true">›</i>}
                    <span className="ride-leg-mark" data-kind={leg.kind === "UBAHN" ? "metro" : stampFor(leg)}>
                      {leg.kind === "WALK" && option.legs.length > 1 ? <Icon name="walk" size={15} /> : fixedModes[leg.kind] || leg.label}
                    </span>
                  </span>
                ))}
              </span>
              <span className="ride-times">
                <span>{clockTime(option.departsAt)} – {clockTime(option.arrivesAt)}</span>
                {transit.length > 0 && <span>{changes ? `${changes} change${changes > 1 ? "s" : ""}` : "Direct"}</span>}
                {option.delayMin > 0 && <span>+{option.delayMin} min</span>}
                {locked && <span><Icon name="lock" size={11} /> Ticket required</span>}
                {["BIKE", "WALK"].includes(option.mode) && <span className="ride-option-note"><Icon name="leaf" size={12} />1 stamp</span>}
                {!locked && option.arrivesAt === fastest && <span className="ride-option-note">Fastest</span>}
                {option.recorded && <span>{option.needsTicket ? "Recorded timetable" : "Approximate route"}</span>}
              </span>
            </span>
            <span className="ride-duration"><b>{duration(option.arrivesAt - option.departsAt)}</b> min</span>
            <span className="ride-check" aria-hidden="true" />
            <span className="ride-stops">
              {option.legs.map((leg, i) => <span key={i} className="ride-leg-stops">
                <b>{fixedModes[leg.kind] || leg.label}</b>{leg.from.name} → {leg.to.name}
              </span>)}
            </span>
          </label>
        );
      })}
    </div>
  );
}
