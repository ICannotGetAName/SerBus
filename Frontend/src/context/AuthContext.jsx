import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import config from "../config.js";
import { storedUser, storeUser } from "../api/apiClient.js";
import * as authApi from "../api/authApi.js";
import * as userApi from "../api/userApi.js";

const AuthContext = createContext(null);
const GPS_KEY = "postbahn.gps";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => storedUser());

  const save = useCallback((next) => {
    storeUser(next);
    setUser(next);
  }, []);

  // The stored account may no longer exist (for example after a re-seed).
  useEffect(() => {
    if (!storedUser()) return;
    userApi
      .fetchMe()
      .then((data) => save(data.user))
      .catch((err) => {
        if (err.status === 401) save(null);
      });
  }, [save]);

  const login = useCallback(
    async (username) => {
      const data = await authApi.login(username);
      save(data.user);
      return data;
    },
    [save]
  );

  const logout = useCallback(() => save(null), [save]);

  const updateProfile = useCallback(
    async (patch) => {
      const data = await userApi.updateMe(patch);
      save(data.user);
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
