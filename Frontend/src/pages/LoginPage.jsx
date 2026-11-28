import Icon from "../components/Icon.jsx";
import { useState } from "react";
import config from "../config.js";
import { useAuth } from "../context/AuthContext.jsx";

export default function LoginPage() {
  const { login } = useAuth();
  const [username, setUsername] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await login(username.trim());
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <main className="login">
      <div className="login__hero"><Icon name="tram" size={52} /><Icon name="mail" size={52} /></div>
      <h1 className="login__title">{config.APP_NAME}</h1>
      <p className="login__tagline">
        Messages that take the scenic route.
      </p>
      <form className="login__form" onSubmit={submit}>
        <input
          id="username"
          className="input"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="Username"
          aria-label="Username"
          autoComplete="username"
          autoCapitalize="none"
          autoFocus
        />
        {error && <p className="error">{error}</p>}
        <button className="button" type="submit" disabled={busy || username.trim().length < 2}>
          {busy ? "…" : "Get on board"}
        </button>
      </form>
    </main>
  );
}
