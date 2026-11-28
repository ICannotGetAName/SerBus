// All backend runtime settings live in this single module (no .env files).
// A few values can be overridden through environment variables for tests.
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const config = Object.freeze({
  PORT: Number(process.env.PORT) || 5001,
  DB_PATH: process.env.DB_PATH || path.join(root, "data", "app.db"),
  FIXTURES_DIR: path.resolve(root, "..", "fixtures"),
  FRONTEND_DIST: path.resolve(root, "..", "Frontend", "dist"),
  // Snapshot of today's events in Munich, written by `npm run fetch-events`.
  EVENTS_FILE: process.env.EVENTS_FILE || path.resolve(root, "..", "fixtures", "events_muenchen.json"),
  SOUVENIRS_FILE: process.env.SOUVENIRS_FILE || path.resolve(root, "..", "fixtures", "city_munich.json"),
  // A message changes course when its recipient has moved further than this
  // from where it is heading. Messages are checked this often (real time).
  CHASE_MIN_MOVE_M: 200,
  CHASE_CHECK_MS: 15000,
  CHASE_CHECK_DEMO_MS: 1500,
  // After a demo message changes course, the rest of its trip takes this long.
  DEMO_REROUTE_SECONDS: Number(process.env.DEMO_REROUTE_SECONDS || 12),
  // Souvenirs one message can carry in total, however often it changes course.
  FINDS_TOTAL_MAX: 5,
  // How long a list of offered trips can be chosen from.
  OPTION_TTL_MS: 10 * 60000,
  // Sender and recipient closer together than this have no trip between them.
  MIN_TRIP_M: 50,
  // Random target per stretch; fewer finds are fine when the route is sparse.
  FINDS_MIN: 2,
  FINDS_MAX: 5,
  // Of two finds closer together than this, only one is shown.
  FINDS_APART_M: 200,
  FINDS_RADIUS_M: 600,

  // Unofficial MVG API (no key needed).
  MVG_BASE: "https://www.mvg.de/api/bgw-pt/v3",
  // OSRM instance run by FOSSGIS for openstreetmap.org. Light use only.
  OSRM_BASE: "https://routing.openstreetmap.de",
  HTTP_TIMEOUT_MS: 8000,
  HTTP_USER_AGENT: "Mozilla/5.0",

  // OFFLINE=1 skips all external requests and uses recorded data only.
  OFFLINE: process.env.OFFLINE === "1",

  // Demo mode squeezes a whole trip into this many seconds.
  DEMO_SECONDS: Number(process.env.DEMO_SECONDS) || 15,
  DEMO_DELAY_MINUTES: 5,
  // How often the live delay of a message's next vehicle is refreshed.
  LIVE_DELAY_REFRESH_MS: 30000,
});

export default config;
