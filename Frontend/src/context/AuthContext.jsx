import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import config from "../config.js";
import { storedUser, storeUser } from "../api/apiClient.js";
import * as authApi from "../api/authApi.js";
import * as userApi from "../api/userApi.js";

const AuthContext = createContext(null);
const GPS_KEY = "serbus.gps";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => storedUser());
  const accountVersion = useRef(0);
  const profileQueue = useRef(Promise.resolve());

  const save = useCallback((next, rememberLogin = false) => {
    storeUser(next, rememberLogin);
    setUser(next);
  }, []);

  // The stored account may no longer exist (for example after a re-seed).
  useEffect(() => {
    const previous = storedUser();
    if (!previous) return;
    const version = accountVersion.current;
    let active = true;
    const isCurrent = () => active && accountVersion.current === version && storedUser()?.id === previous.id;
    userApi
      .fetchMe()
      .then((data) => {
        if (isCurrent()) save(data.user.username === previous.username ? data.user : null);
      })
      .catch((err) => {
        if (err.status === 401 && isCurrent()) save(null);
      });
    return () => { active = false; };
  }, [save]);

  const login = useCallback(
    async (username) => {
      const version = ++accountVersion.current;
      const data = await authApi.login(username);
      if (version === accountVersion.current) save(data.user, true);
      return data;
    },
    [save]
  );

  const logout = useCallback(() => {
    accountVersion.current += 1;
    save(null);
    window.location.hash = "/home";
  }, [save]);

  const updateProfile = useCallback(
    (patch) => {
      const version = accountVersion.current;
      const id = storedUser()?.id;
      const isCurrent = () => id != null && version === accountVersion.current && id === storedUser()?.id;
      // A GPS lookup may finish after a ticket toggle or a logout. Apply changes
      // in order and keep the response attached to the account that requested it.
      const next = profileQueue.current.then(async () => {
        if (!isCurrent()) return;
        const data = await userApi.updateMe(patch);
        if (isCurrent()) save(data.user);
      });
      profileQueue.current = next.catch(() => {});
      return next;
    },
    [save]
  );
  const setTicket = useCallback((hasTicket) => updateProfile({ hasTicket }), [updateProfile]);

  // Sharing the device's position. The choice is kept on this device.
  // gpsStatus: "off" | "asking" | "on" | "denied" | "unavailable"
  const [gpsWanted, setGpsWanted] = useState(() => localStorage.getItem(GPS_KEY) !== "off");
  const [gpsStatus, setGpsStatus] = useState(gpsWanted ? "asking" : "off");
  const lastSent = useRef(null);
  const userId = user?.id;

  const setGpsEnabled = useCallback((enabled) => {
    localStorage.setItem(GPS_KEY, enabled ? "on" : "off");
    setGpsWanted(enabled);
  }, []);

  useEffect(() => {
    if (userId == null) return undefined;
    let stopped = false;
    lastSent.current = null;
    const stopSharing = (status) => {
      if (stopped) return;
      setGpsStatus(status);
      lastSent.current = null;
      updateProfile({ gps: null }).catch(() => {});
    };
    if (!gpsWanted) {
      stopSharing("off");
      return undefined;
    }
    // Browsers only give out the position on https or localhost.
    if (!navigator.geolocation || !window.isSecureContext) {
      stopSharing("unavailable");
      return undefined;
    }
    setGpsStatus("asking");
    const ask = () =>
      navigator.geolocation.getCurrentPosition(
        (position) => {
          if (stopped) return;
          setGpsStatus("on");
          const lat = position.coords.latitude;
          const lon = position.coords.longitude;
          const last = lastSent.current;
          // Roughly 30 m; standing still does not need another update.
          if (last && Math.abs(last.lat - lat) < 0.0003 && Math.abs(last.lon - lon) < 0.0004) return;
          lastSent.current = { lat, lon };
          updateProfile({ gps: { lat, lon } }).catch(() => {
            lastSent.current = null;
          });
        },
        (err) => stopSharing(err.code === err.PERMISSION_DENIED ? "denied" : "unavailable"),
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 }
      );
    ask();
    const timer = setInterval(ask, config.GPS_REFRESH_MS);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [userId, gpsWanted, updateProfile]);

  return (
    <AuthContext.Provider value={{ user, login, logout, setTicket, updateProfile, gpsWanted, gpsStatus, setGpsEnabled }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
