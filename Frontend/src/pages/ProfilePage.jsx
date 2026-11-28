import { useMemo, useState } from "react";
import { pathLengthM } from "@shared/tripEngine.js";
import Icon from "../components/Icon.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import PlaceSearch from "../components/PlaceSearch.jsx";

// Shown under the GPS switch only when GPS is wanted but not working.
const GPS_NOTE = {
  asking: "Asking your device…",
  denied: "Not allowed by the browser",
  unavailable: "Needs https",
  off: "Your preferred address is used",
};

// The sample design's scoring: grams of CO2 a message "saves" and the green
// points it earns per kilometre. Walking and cycling count double; a car earns nothing.
const ECO = { WALK: [180, 40], BIKE: [180, 40], CAR: [0, 0] };
const ECO_TRANSIT = [140, 10];

function Switch({ on, onChange, label, disabled }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      className={on ? "me-switch me-switch--on" : "me-switch"}
      onClick={() => onChange(!on)}
    >
      <span />
    </button>
  );
}

// The profile screen, laid out like the sample design: who you are, the
// Deutschlandticket as a card, where you are, your eco impact, and the delay
// your messages have sat through.
export default function ProfilePage({ live = [] }) {
  const { user, setTicket, updateProfile, gpsWanted, gpsStatus, setGpsEnabled, logout } = useAuth();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const run = async (action) => {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  // Counted from the messages that have arrived: the ones I sent earn the
  // eco score, and every late one adds to the delay survived.
  const stats = useMemo(() => {
    let grams = 0;
    let points = 0;
    let delay = 0;
    for (const { message, state } of live) {
      if (!state.arrived) continue;
      delay += state.delayMin;
      if (message.direction !== "out") continue;
      for (const leg of message.legs) {
        const [g, p] = ECO[leg.kind] ?? ECO_TRANSIT;
        const km = pathLengthM(leg.path) / 1000;
        grams += km * g;
        points += km * p;
      }
    }
    return { kg: (grams / 1000).toFixed(1), points: Math.round(points), delay };
  }, [live]);
  const rank = stats.points >= 500 ? "Munich Climate Hero" : stats.points >= 200 ? "MVG Eco Rider" : "Isar Walker";

  return (
    <main className="page me">
      <section className="me-card me-head">
        <span className="me-head__avatar" aria-hidden="true">{user.username.slice(0, 1).toUpperCase()}</span>
        <div>
          <h2 className="me-head__name">{user.username}</h2>
          <span className="me-chip">
            <Icon name="pin" size={11} /> {user.location ? user.location.name : "No location set"}
          </span>
        </div>
      </section>

      <section className="me-card me-ticket">
        <div className="me-ticket__face">
          <div className="me-ticket__row">
            <span className="me-ticket__title">Deutschlandticket</span>
            <span className="me-ticket__tag">MVV / DB</span>
          </div>
          <div className="me-ticket__row me-ticket__row--low">
            <span className="me-ticket__chip" aria-hidden="true"><i /><i /><i /></span>
            <span className="me-ticket__valid">Valid across all Munich Transit</span>
          </div>
        </div>
        <div className="me-row">
          <div>
            <div className="me-row__title">I have a Deutschlandticket</div>
            <div className="me-row__sub">Unlocks U-Bahn, Tram, Bus &amp; S-Bahn</div>
          </div>
          <Switch on={user.hasTicket} onChange={(on) => run(() => setTicket(on))} label="I have a Deutschlandticket" disabled={busy} />
        </div>
      </section>

      <section className="me-card">
        <div className="me-row me-row--flush">
          <div>
            <div className="me-row__title">Use my GPS position</div>
            <div className="me-row__sub">{gpsStatus === "on" ? user.gps?.name ?? "Position shared" : GPS_NOTE[gpsStatus]}</div>
          </div>
          <Switch on={gpsWanted} onChange={setGpsEnabled} label="Use my GPS position" />
        </div>
        <div className="me-row me-row--flush">
          <div>
            <div className="me-row__title">Show me on friends&rsquo; maps</div>
            <div className="me-row__sub">Friends see your pin on their map</div>
          </div>
          <Switch on={user.onMap} onChange={(on) => run(() => updateProfile({ onMap: on }))} label="Show me on friends' maps" disabled={busy} />
        </div>
        <PlaceSearch label="Preferred address" value={user.home} onChange={(place) => run(() => updateProfile({ home: place }))} />
      </section>

      <section className="me-card">
        <div className="me-row me-row--flush me-row--top">
          <span className="me-row__title">Eco Impact</span>
          <span className="v2pill v2pill--blue"><Icon name="star" size={11} filled /> {rank}</span>
        </div>
        <div className="me-stats">
          <div className="me-stat me-stat--green">
            <span className="me-stat__icon"><Icon name="leaf" size={24} /></span>
            <div>
              <div className="me-stat__value">{stats.kg} <small>kg</small></div>
              <div className="me-stat__label">CO₂ Saved</div>
            </div>
          </div>
          <div className="me-stat me-stat--blue">
            <span className="me-stat__icon"><Icon name="star" size={24} filled /></span>
            <div>
              <div className="me-stat__value">{stats.points}</div>
              <div className="me-stat__label">Green Pts</div>
            </div>
          </div>
        </div>
      </section>

      <section className="me-card me-delay">
        <div>
          <div className="me-row__title me-row__title--soft">Total Delay Survived</div>
          <div className="me-delay__value">{stats.delay} min</div>
          <div className="me-row__sub">Turning Stammstrecke pain into smiles</div>
        </div>
        <span className="me-delay__icon"><Icon name="clock" size={32} /></span>
      </section>

      {error && <p className="error">{error}</p>}
      <button type="button" className="me-switch-user" onClick={logout}>Switch User</button>
    </main>
  );
}
