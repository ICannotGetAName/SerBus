// Resets the database and fills it with demo users and messages that are on
// their way right now, so the map is alive as soon as the app opens.
// Trips run at real speed, so run this shortly before a demo: `npm run seed`.
import User from "./models/User.js";
import Message from "./models/Message.js";
import Friendship from "./models/Friendship.js";
import { planPath } from "./services/routingService.js";
import { recordedLegs } from "./services/mvgService.js";
import { souvenirsAlong } from "./services/souvenirService.js";
import { fixedSpeedLeg, REAL_CLOCK } from "../../shared/tripEngine.js";

const MIN = 60000;

const PLACES = {
  marienplatz: { name: "Marienplatz", lat: 48.137245, lon: 11.575421, id: "de:09162:2" },
  ostbahnhof: { name: "Ostbahnhof", lat: 48.127492, lon: 11.605209, id: "de:09162:5" },
  olympiapark: { name: "Olympiapark", lat: 48.1755, lon: 11.5518, id: null },
  chinesischerTurm: { name: "Chinesischer Turm", lat: 48.1525, lon: 11.592, id: null },
  nymphenburg: { name: "Schloss Nymphenburg", lat: 48.1583, lon: 11.5033, id: null },
  pasing: { name: "Pasing", lat: 48.1499, lon: 11.4614, id: null },
};

async function fixedTrip(kind, origin, destination, startMs) {
  const { path, distanceM, recorded } = await planPath({ origin, destination, kind });
  return { legs: [fixedSpeedLeg({ kind, from: origin, to: destination, path, distanceM, startMs })], recorded };
}

function save({ from, to, body, mode, trip, createdAt }) {
  const legs = trip.legs;
  return Message.create({
    senderId: from.id,
    recipientId: to.id,
    body,
    mode,
    originName: legs[0].from.name,
    destName: legs[legs.length - 1].to.name,
    legs,
    clock: REAL_CLOCK,
    demo: false,
    recorded: trip.recorded,
    finds: souvenirsAlong(legs, Date.now(), ["surprise"]),
    souvenirCategories: ["surprise"],
    // Heading for where the recipient is now; it only changes course if they move.
    target: { lat: to.home.lat, lon: to.home.lon },
    createdAt,
  });
}

async function seed() {
  Message.deleteAll();
  Friendship.deleteAll();
  User.deleteAll();

  const anna = User.create("anna", true, PLACES.marienplatz);
  const ben = User.create("ben", true, PLACES.ostbahnhof);
  const clara = User.create("clara", false, PLACES.chinesischerTurm);
  const david = User.create("david", true, PLACES.pasing);

  // anna knows everyone; ben and clara know each other; david only knows anna.
  for (const friend of [ben, clara, david]) Friendship.add(anna.id, friend.id);
  Friendship.add(ben.id, clara.id);

  const now = Date.now();

  // On the S-Bahn right now (recorded S2 with a real 3-minute delay).
  save({
    from: ben,
    to: anna,
    mode: "TRAIN",
    body: "Saved you a seat at the Christkindlmarkt. Bring gloves!",
    trip: { legs: recordedLegs("TRAIN", now - 5 * MIN), recorded: true },
    createdAt: now - 5 * MIN,
  });

  // Walking across town, about half way.
  save({
    from: clara,
    to: anna,
    mode: "WALK",
    body: "The swans are back on the Kleinhesseloher See. Come and see!",
    trip: await fixedTrip("WALK", PLACES.olympiapark, PLACES.chinesischerTurm, now - 25 * MIN),
    createdAt: now - 25 * MIN,
  });

  // By car, a few minutes in.
  save({
    from: david,
    to: anna,
    mode: "CAR",
    body: "Found the bakery with the best Brezn in Pasing. Bringing six.",
    trip: await fixedTrip("CAR", PLACES.pasing, PLACES.marienplatz, now - 5 * MIN),
    createdAt: now - 5 * MIN,
  });

  // Already arrived an hour ago, so there is something to read.
  save({
    from: david,
    to: anna,
    mode: "TRANSIT",
    body: "Free concert at the Odeonsplatz tonight, 7 pm. I'll be there.",
    trip: { legs: recordedLegs("TRANSIT", now - 60 * MIN), recorded: true },
    createdAt: now - 60 * MIN,
  });

  // Sent by anna: one on a bike, one waiting for the U-Bahn.
  save({
    from: anna,
    to: ben,
    mode: "BIKE",
    body: "The palace garden is all frosty and beautiful this morning.",
    trip: await fixedTrip("BIKE", PLACES.marienplatz, PLACES.nymphenburg, now - 8 * MIN),
    createdAt: now - 8 * MIN,
  });
  save({
    from: anna,
    to: clara,
    mode: "TRANSIT",
    body: "Dinner on Friday? My treat.",
    trip: { legs: recordedLegs("TRANSIT", now + 3 * MIN), recorded: true },
    createdAt: now,
  });

  console.log("Seeded users: anna, ben, clara, david (clara has no Deutschlandticket).");
  console.log("Log in as anna: two of her own messages are on the way, three are on their way to her.");
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
