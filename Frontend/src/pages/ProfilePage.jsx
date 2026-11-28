import { useEffect, useState } from "react";
import Avatar from "../components/Avatar.jsx";
import Icon from "../components/Icon.jsx";
import PlaceSearch from "../components/PlaceSearch.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { fetchEco } from "../api/userApi.js";
import { co2Text } from "../utils/format.js";
import "../styles/accounts.css";

const GPS_NOTE = {
  asking: "Asking your device…",
  denied: "Permission denied. Using your preferred stop.",
  unavailable: "Position unavailable. Using your preferred stop.",
};

function Deutschlandticket({ active, busy, onChange }) {
  return (
    <section className="profile-ticket" aria-labelledby="pass-name">
      <div className="profile-ticket-face">
        <svg className="profile-ticket-lines" aria-hidden="true" viewBox="0 0 250 104" fill="none">
          <g stroke="currentColor" strokeWidth="1.5">
            <path d="M15 120 119 16h34l40 40h66M32 122l96-96h20l40 40h71M49 124l88-88h6l40 40h76" />
          </g>
          <g fill="currentColor"><circle cx="107" cy="28" r="2.8"/><circle cx="173" cy="60" r="2.8"/><circle cx="218" cy="76" r="2.8"/></g>
        </svg>
        <h3 id="pass-name">Deutschlandticket</h3>
        <div className="profile-ticket-modes"><Icon name="tram" size={16} /> FULL ACCESS TO TRAFFIC!</div>
      </div>
      <label className="profile-ticket-control">
        <span>I have a Deutschlandticket</span>
        <input type="checkbox" role="switch" className="profile-switch" checked={active}
          disabled={busy} onChange={(e) => onChange(e.target.checked)} />
      </label>
    </section>
  );
}

const KIND_NAMES = { WALK: "On foot", BIKE: "By bike", UBAHN: "U-Bahn", SBAHN: "S-Bahn", TRAM: "Tram", BUS: "Bus", REGIONAL_BUS: "Regional bus", BAHN: "Train", CAR: "By car" };

// What the person's delivered letters saved by not going by car. Counted by
// the server from the real legs of each letter; asked again when one arrives.
function CarbonSaved({ live }) {
  const [eco, setEco] = useState(null);
  const delivered = live.filter(({ message, state }) => message.direction === "out" && state.arrived).length;
  useEffect(() => {
    let current = true;
    fetchEco().then(({ eco }) => { if (current) setEco(eco); }).catch(() => {});
    return () => { current = false; };
  }, [delivered]);
  const rows = (eco?.byKind || []).filter((row) => row.savedG > 0);
  const most = Math.max(1, ...rows.map((row) => row.savedG));
  return (
    <section className="profile-album profile-eco" aria-labelledby="eco-heading">
      <header><h3 id="eco-heading">Carbon saved</h3><span>{eco ? `${eco.trips} letter${eco.trips === 1 ? "" : "s"} · ${eco.km} km` : "…"}</span></header>
      <p className="profile-eco-total"><strong>{eco ? co2Text(eco.savedG) : "–"}</strong> CO₂ less than by car</p>
      {rows.length > 0 && <dl className="profile-eco-rows">
        {rows.map((row) => (
          <div key={row.kind}>
            <dt>{KIND_NAMES[row.kind] || row.kind}</dt>
            <dd><i style={{ width: `${Math.max(4, (row.savedG / most) * 100)}%` }} /><span>{co2Text(row.savedG)}</span></dd>
          </div>
        ))}
      </dl>}
      {eco && !rows.length && <p className="profile-eco-note">Send a letter on foot, by bike or by public transport and its saving shows here.</p>}
      {eco?.source && <p className="profile-eco-note">Each leg against the same distance driven ({eco.factors.carGPerKm} g per km). <a href={eco.source.url} target="_blank" rel="noopener noreferrer">Umweltbundesamt 2024</a></p>}
    </section>
  );
}

export default function ProfilePage({ live = [] }) {
  const { user, logout, updateProfile, setTicket, gpsWanted, gpsStatus, setGpsEnabled } = useAuth();
  const [editingStop, setEditingStop] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function save(action) {
    setBusy(true);
    setError("");
    try {
      await action();
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function changeStop(home) {
    if (await save(() => updateProfile({ home }))) setEditingStop(false);
  }

  return (
    <main className="page account-page hf-profile">
      <header className="account-heading profile-heading">
        <h2>Profile</h2>
        <div className="profile-identity">
          <span><b>{user.username}</b><small>Munich</small></span>
          <Avatar name={user.username} />
        </div>
      </header>
      <Deutschlandticket active={user.hasTicket} busy={busy} onChange={(on) => save(() => setTicket(on))} />
      <CarbonSaved live={live} />
      <section className="profile-settings" aria-labelledby="delivery-heading">
        <h3 id="delivery-heading">Delivery settings</h3>
        <label className="profile-setting">
          <Icon name="pin" size={18} />
          <span className="profile-setting-copy"><b>Use my GPS position</b>
            {gpsWanted && GPS_NOTE[gpsStatus] && <small>{GPS_NOTE[gpsStatus]}</small>}
          </span>
          <input className="profile-switch" type="checkbox" role="switch" checked={gpsWanted}
            aria-label="Use my GPS position" onChange={(e) => setGpsEnabled(e.target.checked)} />
        </label>
        <label className="profile-setting">
          <Icon name="users" size={18} />
          <span className="profile-setting-copy"><b>Show my avatar on friends’ maps</b></span>
          <input className="profile-switch" type="checkbox" role="switch" checked={user.onMap}
            disabled={busy} onChange={(e) => { const onMap = e.target.checked; save(() => updateProfile({ onMap })); }} />
        </label>
        <button type="button" className="profile-setting" aria-expanded={editingStop}
          onClick={() => setEditingStop((current) => !current)}>
          <Icon name="tram" size={18} />
          <span className="profile-setting-copy"><b>Preferred stop</b><small>{user.home?.name || "Choose a station or address"}</small></span>
          <Icon name="chevron" size={15} />
        </button>
        {editingStop && <PlaceSearch label="Preferred stop or address" value={user.home} onChange={changeStop} disabled={busy} />}
      </section>
      {error && <p className="account-error" role="alert">{error}</p>}
      <button type="button" className="profile-logout" onClick={logout}><Icon name="logout" size={16} /> Log out</button>
    </main>
  );
}
