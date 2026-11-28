import { useState } from "react";
import { useAuth } from "../context/AuthContext.jsx";
import "../styles/accounts.css";

export default function LoginPage() {
  const { login } = useAuth();
  const [username, setUsername] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    if (busy || !username.trim()) return;
    setBusy(true);
    setError("");
    try {
      await login(username.trim());
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <main className="page account-login">
      <header className="postcard-cover">
        <figure className="login-postcard">
          <img src="/studio/munich-bus-postcard.svg" width="1080" height="540"
            alt="A blue Munich bus pulls an envelope past the Frauenkirche, the Rathaus and the Olympiaturm." />
          <figcaption>
            <span className="postcard-wordmark">SerBus<span>.</span></span>
            <span className="postcard-tagline">Letters on<br />Munich transit.</span>
          </figcaption>
        </figure>
      </header>
      <form className="account-login-form" onSubmit={submit}>
        <h1>Log in</h1>
        <label htmlFor="username">Username</label>
        <input id="username" value={username} onChange={(e) => setUsername(e.target.value)}
          placeholder="Your username" autoComplete="username" autoCapitalize="none"
          spellCheck={false} maxLength={20} required />
        {error && <p role="alert" className="account-error">{error}</p>}
        <button className="account-login-submit" type="submit" disabled={busy || username.trim().length < 2}>
          {busy ? "Logging in…" : "Log in"} <span aria-hidden="true">→</span>
        </button>
        <p className="account-login-note">Use a demo username, or create one by logging in.</p>
      </form>
    </main>
  );
}
