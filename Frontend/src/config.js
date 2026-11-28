// All frontend settings live in this single module (no .env files).
const config = Object.freeze({
  APP_NAME: "SerBus",
  // Relative, so the app works from any address: localhost, a phone on the
  // same network, or a deployment. In development Vite passes /api on.
  API_BASE_URL: "/api",
  // How often the message list is refreshed from the server.
  POLL_MS: 3000,
  // How often the friend list is refreshed.
  FRIENDS_POLL_MS: 8000,
  // How often positions on the map are recomputed.
  TICK_MS: 200,
  // How often the device position is checked again while sharing is on.
  GPS_REFRESH_MS: 60000,
  MAP_CENTER: [48.1372, 11.5755],
  MAP_ZOOM: 12,
  // The base map is shown in pale grey (see .leaflet-tile-pane in styles.css),
  // so the coloured lines read like a network map.
  TILE_URL: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
  TILE_ATTRIBUTION: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
});

export default config;
