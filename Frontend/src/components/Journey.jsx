import Icon from "./Icon.jsx";
import { timeline } from "@shared/tripEngine.js";
import { legStyle } from "../constants.js";
import { clockTime } from "../utils/format.js";

// The legs of a trip as a short list: what it rides, from where, and when.
export default function Journey({ legs, activeIndex, arrived }) {
  const times = timeline(legs);
  return (
    <ol className="journey">
      {legs.map((leg, i) => {
        const style = legStyle(leg);
        const done = arrived || i < activeIndex;
        const active = !arrived && i === activeIndex;
        const late = Math.round((times[i].dep - leg.plannedDep) / 60000);
        return (
          <li key={i} className={done ? "journey__leg journey__leg--done" : active ? "journey__leg journey__leg--active" : "journey__leg"}>
            <span className="journey__dot" style={{ background: style.color, color: style.ink }}><Icon name={style.icon} size={17} /></span>
            <span className="journey__text">
              <strong>{leg.transit ? `${leg.label}${leg.destination ? ` to ${leg.destination}` : ""}` : leg.label}</strong>
              <span>{leg.from.name} → {leg.to.name}</span>
            </span>
            <span className="journey__time">
              {clockTime(times[i].dep)}
              {leg.transit && late > 0 && <span className="late">+{late}</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
