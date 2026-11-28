import LetterMap from "./LetterMap.jsx";
import Icon from "./Icon.jsx";
import SouvenirCollection from "./SouvenirCollection.jsx";
import { kindStyle } from "../constants.js";

export default function MessagePeek({ entry, onOpen }) {
  const { message, state } = entry;
  const transit = message.legs.filter((leg) => leg.transit);
  const first = transit[0] || message.legs[0];
  const ride = transit.length ? transit.map((leg) => leg.label).join(" → ") : first.label;
  return (
    <section className="inline-journey" aria-label="Letter journey">
      <header className="inline-journey__head">
        <span><Icon name={kindStyle(first.kind).icon} size={15} />{ride}</span>
        <button type="button" aria-label="Open trip details" title="Open trip details" onClick={() => onOpen(message.id)}><Icon name="expand" size={16} /></button>
      </header>
      <div className="inline-journey__map"><LetterMap entry={entry} /></div>
      <div className="inline-journey__stops"><b>{message.originName}</b><span aria-hidden="true">→</span><b>{message.destName}</b></div>
      <SouvenirCollection finds={state.finds} enabled={message.souvenirCategories?.length > 0} />
    </section>
  );
}
