import { useState } from "react";
import Avatar from "../components/Avatar.jsx";
import Icon from "../components/Icon.jsx";
import PlaceSearch from "../components/PlaceSearch.jsx";
import { useAuth } from "../context/AuthContext.jsx";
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
        <div className="profile-ticket-modes"><Icon name="tram" size={16} /> Tram · S-Bahn</div>
      </div>
      <label className="profile-ticket-control">
        <span>I have a Deutschlandticket</span>
        <input type="checkbox" role="switch" className="profile-switch" checked={active}
          disabled={busy} onChange={(e) => onChange(e.target.checked)} />
      </label>
    </section>
  );
}

function GreenStamps({ live }) {
  const editions = [
    { mode: "WALK", label: "On foot" },
    { mode: "BIKE", label: "By bike" },
  ];
  const counts = { WALK: 0, BIKE: 0 };
  for (const { message, state } of live) {
    if (message.direction === "out" && state.arrived && Object.hasOwn(counts, message.mode)) {
      counts[message.mode] += 1;
    }
  }
  return (
    <section className="profile-album" aria-labelledby="stamp-heading">
      <header><h3 id="stamp-heading">Green stamps</h3><span><strong>{counts.WALK + counts.BIKE}</strong> earned</span></header>
      <dl className="profile-stamps">
        {editions.map(({ mode, label }) => (
          <div key={mode} className="profile-stamp" data-mode={mode.toLowerCase()} data-collected={counts[mode] > 0}>
            <dt><img src={`/studio/stamp-${mode.toLowerCase()}.svg`} width="168" height="88" alt="" /><span>{label}</span></dt>
            <dd><span aria-hidden="true">× </span>{counts[mode]}</dd>
          </div>
        ))}
      </dl>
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
      <GreenStamps live={live} />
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
