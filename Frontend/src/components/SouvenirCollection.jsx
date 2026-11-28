import { SOUVENIR_THEME_BY_ID } from "@shared/souvenirs.js";
import { useState } from "react";
import Icon from "./Icon.jsx";

const webUrl = (value) => /^https?:\/\//i.test(value || "");

function PlacePhoto({ photo, name }) {
  const [failed, setFailed] = useState(false);
  if (failed || !webUrl(photo?.url) || !webUrl(photo?.sourceUrl)) return null;
  const credit = [photo.author, photo.license, photo.source].filter(Boolean).join(" · ");
  return (
    <a className="souvenir-row__photo" href={photo.sourceUrl} target="_blank" rel="noopener noreferrer"
      title={credit} aria-label={`Photo of ${name}: ${credit}. Open photo source (new tab)`}>
      <img src={photo.url} alt={name} loading="lazy" decoding="async" referrerPolicy="no-referrer" width="44" height="44" onError={() => setFailed(true)} />
      <span className="souvenir-row__credit" aria-hidden="true">ⓘ</span>
    </a>
  );
}

export default function SouvenirCollection({ finds, enabled = false }) {
  if (!finds.length && !enabled) return null;
  return (
    <section className="finds souvenirs" aria-label="Journey souvenirs" aria-live="polite">
      <div className="souvenirs__heading">
        <h2 className="finds__title">Along the way</h2>
      </div>
      {!finds.length && <p className="hint">No nearby finds.</p>}
      {finds.length > 0 && <ul className="souvenirs__list">
      {finds.map((find, i) => {
        if (!find.collected) return (
          <li key={i} className="souvenir-row souvenir-row--sealed">
            <span className="souvenir-row__icon"><Icon name="lock" size={21} /></span>
            <span className="souvenir-row__text"><strong>On the way</strong><small>Not collected yet</small></span>
          </li>
        );
        const theme = SOUVENIR_THEME_BY_ID[find.category] || SOUVENIR_THEME_BY_ID.together;
        const subtitle = find.venue && find.venue !== find.name ? find.venue : find.type || theme.shortLabel;
        const href = webUrl(find.url) ? find.url : null;
        const Row = href ? "a" : "div";
        return (
          <li key={find.id || i} className="souvenir-row">
            {find.photo && <PlacePhoto key={find.photo.url} photo={find.photo} name={find.name} />}
            <Row className="souvenir-row__link"
              {...(href ? { href, target: "_blank", rel: "noopener noreferrer", "aria-label": `${find.name} — open website (new tab)` } : {})}>
              <span className="souvenir-row__text"><strong title={find.name}>{find.name}</strong><small title={subtitle}>{subtitle}</small></span>
              {href && <span className="souvenir-row__arrow"><Icon name="chevron" size={19} /></span>}
            </Row>
          </li>
        );
      })}
      </ul>}
    </section>
  );
}
