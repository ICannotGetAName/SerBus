import { useState } from "react";
import { useAuth } from "../context/AuthContext.jsx";
import PlaceSearch from "../components/PlaceSearch.jsx";

const GPS_NOTE = {
  asking: "Waiting for your device to share its position…",
  denied: "Your browser did not allow access to your position. Your preferred address is used instead.",
  unavailable: "Your position is not available here (it needs https or localhost). Your preferred address is used instead.",
  off: "Off. Your preferred address is used instead.",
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
          <span className="profile__name">{user.username}</span>
        </div>

        <h2 className="list__title">Where you are</h2>
        <p className="hint">
          Your messages set off from here, and messages to you travel here.
          {user.location ? <> Right now: <strong>{user.location.name}</strong>.</> : " Nothing is set yet, so you cannot send or receive messages."}
        </p>

        <label className="check check--card">
          <input type="checkbox" checked={gpsWanted} onChange={(e) => setGpsEnabled(e.target.checked)} />
          <span>
            <strong>Use my GPS position</strong>
            <small>{gpsStatus === "on" ? `On. ${user.gps?.name ?? "Position shared"}.` : GPS_NOTE[gpsStatus]}</small>
          </span>
        </label>

        <PlaceSearch
          label="Preferred address (used when GPS is off or not allowed)"
          value={user.home}
          onChange={(place) => run(() => updateProfile({ home: place }))}
        />

        <h2 className="list__title">Ticket</h2>
        <label className="check check--card">
          <input type="checkbox" checked={user.hasTicket} onChange={(e) => run(() => setTicket(e.target.checked))} disabled={busy} />
          <span>
            <strong>I have a Deutschlandticket</strong>
            <small>
              Unlocks U-Bahn, tram, bus, S-Bahn and trains for your messages. Without it they can walk, cycle or drive.
              For now you confirm this yourself.
            </small>
          </span>
        </label>
        {error && <p className="error">{error}</p>}

        <button type="button" className="button button--ghost" onClick={logout}>Log out</button>
      </div>
    </main>
  );
}
