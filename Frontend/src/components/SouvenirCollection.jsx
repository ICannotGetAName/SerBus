import { SOUVENIR_THEME_BY_ID } from "@shared/souvenirs.js";
import Icon from "./Icon.jsx";

const dateFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Berlin" });

function eventDate(find) {
  if (!find.date) return find.startTime ? `Listed time: ${find.startTime}${find.endTime ? `–${find.endTime}` : ""}` : "";
  const format = (date) => dateFormat.format(new Date(`${date}T12:00:00Z`));
  const range = find.until && find.until !== find.date ? `${format(find.date)} – ${format(find.until)}` : format(find.date);
  return `${range}${find.startTime ? ` · ${find.startTime}${find.endTime ? `–${find.endTime}` : ""}` : ""}`;
}

export default function SouvenirCollection({ finds, enabled = false }) {
  if (!finds.length && !enabled) return null;
  const collected = finds.filter((find) => find.collected).length;
  return (
    <section className="finds souvenirs" aria-label="Journey souvenirs" aria-live="polite">
      <div className="souvenirs__heading">
        <Icon name="sparkles" size={23} />
        <h2 className="finds__title">Little Munich souvenirs</h2>
        {finds.length > 0 && <span className="souvenirs__count">{collected}/{finds.length}</span>}
      </div>
      {!finds.length && <p className="hint">No matching souvenirs on this route.</p>}
      {finds.map((find, i) => {
        if (!find.collected) return (
          <div key={i} className="souvenir souvenir--sealed">
            <Icon name="mail" size={30} />
            <div><strong>Souvenir not yet collected</strong><p>Revealed when the message passes nearby.</p></div>
          </div>
        );
        const theme = SOUVENIR_THEME_BY_ID[find.category] || SOUVENIR_THEME_BY_ID.together;
        const isEvent = find.kind === "event" || (!find.kind && find.startTime);
        const when = isEvent ? eventDate(find) : "";
        return (
          <article key={find.id || i} className={`souvenir souvenir--${find.category || "together"}`} style={{ "--souvenir-ink": theme.color }}>
            <div className="souvenir__top">
              <span className="souvenir__theme"><Icon name={theme.icon} size={18} />{theme.shortLabel}</span>
              <span className="souvenir__stamp"><Icon name="star" size={18} filled /></span>
            </div>
            <h3 className="souvenir__title">{find.name}</h3>
            <p className="souvenir__place"><Icon name="pin" size={15} />{find.venue}</p>
            {when && <p className="souvenir__when">{when}</p>}
            {find.description && <p className="souvenir__story">{find.description}</p>}
            {isEvent && find.facts && (
              <dl className="souvenir__facts">
                {[["Age", find.facts.audience], ["Admission", find.facts.admission], ["Booking", find.facts.registration]].filter(([, value]) => value).map(([label, value]) => (
                  <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
                ))}
              </dl>
            )}
            <div className="souvenir__footer">
              {find.discovery?.stopName && <span>{find.discovery.kind === "waiting" ? "Found while waiting at" : "Picked up near"} {find.discovery.stopName}</span>}
              <a href={find.url} target="_blank" rel="noreferrer">{find.sourceLabel || "muenchen.de"} · {isEvent ? "Event details" : "Read the story"}</a>
            </div>
          </article>
        );
      })}
    </section>
  );
}
