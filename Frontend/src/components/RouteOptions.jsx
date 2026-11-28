import Icon from "./Icon.jsx";
import { kindStyle, legStyle } from "../constants.js";
import { clockTime } from "../utils/format.js";

const FIXED_LABEL = { WALK: "Walk", BIKE: "Bike", CAR: "Car" };

function durationText(ms) {
  const minutes = Math.max(1, Math.round(ms / 60000));
  if (minutes < 60) return `${minutes} min`;
  const rest = minutes % 60;
  return rest ? `${Math.floor(minutes / 60)} h ${rest} min` : `${Math.floor(minutes / 60)} h`;
}

// The vehicles of one trip in order: a walking figure for walks, a coloured
// badge with the line name for everything else.
function Chain({ option }) {
  // Very short walks between platforms only add noise.
  const legs = option.legs.filter(
    (leg, i, all) => leg.transit || all.length === 1 || leg.plannedArr - leg.plannedDep >= 2 * 60000
  );
  return (
    <span className="chain">
      {legs.map((leg, i) => (
        <span key={i} className="chain__part">
          {i > 0 && <span className="chain__sep" aria-hidden="true">›</span>}
          {leg.transit ? (
            <span
              className={leg.kind === "SBAHN" ? "line line--round" : "line"}
              style={{ background: legStyle(leg).color, color: legStyle(leg).ink }}
            >
              <Icon name={kindStyle(leg.kind).icon} size={14} />
              {leg.label}
            </span>
          ) : (
            <span className="chain__plain">
              <Icon name={kindStyle(leg.kind).icon} size={17} />
              {option.legs.length === 1 && FIXED_LABEL[leg.kind]}
            </span>
          )}
        </span>
      ))}
    </span>
  );
}

// The trips a message could take, listed like in a route planner.
export default function RouteOptions({ options, selectedId, onSelect, hasTicket, onNeedTicket }) {
  const fastest = Math.min(...options.filter((o) => hasTicket || !o.needsTicket).map((o) => o.arrivesAt));
  return (
    <div className="routes">
      {options.map((option) => {
        const locked = option.needsTicket && !hasTicket;
        const classes = ["routeopt"];
        if (option.id === selectedId) classes.push("routeopt--active");
        if (locked) classes.push("routeopt--locked");
        return (
          <button
            key={option.id}
            type="button"
            className={classes.join(" ")}
            aria-pressed={option.id === selectedId}
            onClick={() => (locked ? onNeedTicket() : onSelect(option.id))}
          >
            <span className="routeopt__top">
              <Chain option={option} />
              <strong className="routeopt__duration">{durationText(option.arrivesAt - option.departsAt)}</strong>
            </span>
            <span className="routeopt__bottom">
              <span>
                {option.needsTicket ? `${clockTime(option.departsAt)} – ${clockTime(option.arrivesAt)}` : `arrives ${clockTime(option.arrivesAt)}`}
                {option.delayMin > 0 && <span className="late">+{option.delayMin} min</span>}
              </span>
              {locked ? (
                <span className="routeopt__tag"><Icon name="lock" size={12} /> needs Deutschlandticket</span>
              ) : (
                option.arrivesAt === fastest && <span className="routeopt__tag routeopt__tag--fast">fastest</span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}
