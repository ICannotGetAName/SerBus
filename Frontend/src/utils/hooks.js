import { useCallback, useEffect, useRef, useState } from "react";
import config from "../config.js";
import { fetchMessages } from "../api/messageApi.js";

// Current time, refreshed several times a second so positions keep moving.
export function useNow(intervalMs = config.TICK_MS) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

// The user's messages, refreshed from the server every few seconds.
// `offset` is how far the server clock is ahead of this device's clock.
export function useMessages(enabled) {
  const [messages, setMessages] = useState([]);
  // Who has a message on its way to me: { senderId: how many }.
  const [incoming, setIncoming] = useState({});
  const [offset, setOffset] = useState(0);
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);
  const active = useRef(true);

  const refresh = useCallback(async () => {
    try {
      const data = await fetchMessages();
      if (!active.current) return;
      setMessages(data.messages);
      setIncoming(Object.fromEntries((data.incoming ?? []).map((i) => [i.senderId, i.count])));
      setOffset(data.serverNow - Date.now());
      setError("");
      setLoaded(true);
    } catch (err) {
      if (active.current) setError(err.message);
    }
  }, []);

  useEffect(() => {
    active.current = true;
    if (!enabled) {
      setMessages([]);
      setIncoming({});
      setLoaded(false);
      return undefined;
    }
    refresh();
    const id = setInterval(refresh, config.POLL_MS);
    return () => {
      active.current = false;
      clearInterval(id);
    };
  }, [enabled, refresh]);

  return { messages, incoming, offset, error, loaded, refresh };
}

// Minimal hash router: "#/message/12" -> { page: "message", param: "12" }.
function parseHash() {
  const [page = "", param = ""] = window.location.hash.replace(/^#\/?/, "").split("/");
  return { page: page || "home", param };
}

export function useRoute() {
  const [route, setRoute] = useState(parseHash);
  useEffect(() => {
    const onChange = () => setRoute(parseHash());
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  const navigate = useCallback((page, param = "") => {
    window.location.hash = param ? `/${page}/${param}` : `/${page}`;
  }, []);
  return { route, navigate };
}
