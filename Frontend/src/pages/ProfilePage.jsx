import { useState } from "react";
import Icon from "../components/Icon.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import PlaceSearch from "../components/PlaceSearch.jsx";

// Shown under the GPS switch only when GPS is wanted but not working.
const GPS_NOTE = {
  asking: "…",
  denied: "Not allowed by the browser",
  unavailable: "Needs https",
  off: "",
};

export default function ProfilePage() {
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

  return (
    <main className="page page--form">
      <header className="topbar">
        <span className="topbar__title"><strong>Me</strong></span>
      </header>
      <div className="form">
        <div className="profile">
          <span className="profile__avatar" aria-hidden="true">{user.username.slice(0, 1).toUpperCase()}</span>
          <span className="profile__who">
            <span className="profile__name">{user.username}</span>
            <span className="profile__place">
              <Icon name="pin" size={15} /> {user.location ? user.location.name : "No location set"}
            </span>
          </span>
        </div>

        <label className="check check--card">
          <input type="checkbox" checked={gpsWanted} onChange={(e) => setGpsEnabled(e.target.checked)} />
          <span>
            <strong>GPS</strong>
            {gpsStatus !== "on" && GPS_NOTE[gpsStatus] && <small>{GPS_NOTE[gpsStatus]}</small>}
          </span>
        </label>

        <label className="check check--card">
          <input type="checkbox" checked={user.onMap} onChange={(e) => run(() => updateProfile({ onMap: e.target.checked }))} disabled={busy} />
          <span>
            <strong>Show me on friends' maps</strong>
          </span>
        </label>

        <PlaceSearch
          label="Preferred address"
          value={user.home}
          onChange={(place) => run(() => updateProfile({ home: place }))}
        />

        <label className="check check--card">
          <input type="checkbox" checked={user.hasTicket} onChange={(e) => run(() => setTicket(e.target.checked))} disabled={busy} />
          <span>
            <strong>Deutschlandticket</strong>
          </span>
        </label>
        {error && <p className="error">{error}</p>}

        <button type="button" className="button button--ghost button--icon" onClick={logout}><Icon name="logout" size={20} /> Log out</button>
      </div>
    </main>
  );
}
