import config from "../config.js";
import User from "../models/User.js";
import Message from "../models/Message.js";
import Friendship from "../models/Friendship.js";
import { tripOptions, TRANSIT_MODE } from "../services/tripService.js";
import { liveDelay } from "../services/mvgService.js";
import { keepOption, takeOption } from "../services/optionStore.js";
import { chase } from "../services/chaseService.js";
import { findsAlong } from "../services/eventService.js";
import { souvenirsAlong, souvenirContent } from "../services/souvenirService.js";
import { validSouvenirPreferences } from "../../../shared/souvenirs.js";
import {
  stateAt,
  timeline,
  tripTime,
  realTimeFor,
  addDelay,
  setLiveDelay,
  passPoint,
  haversineM,
  arrivalTime,
  totalDelayMin,
  shiftLegs,
  demoClock,
  REAL_CLOCK,
} from "../../../shared/tripEngine.js";

// The recipient only knows something is on its way until arrival; message
// details stay sealed. The sender can follow the whole journey.
function canSee(message, viewer, now) {
  if (!message) return false;
  if (message.senderId === viewer.id) return true;
  if (message.recipientId !== viewer.id) return false;
  return stateAt(message.legs, tripTime(message.clock, now)).status === "arrived";
}

// What a user gets to see of a message they are allowed to see.
function view(message, viewer, now) {
  const t = tripTime(message.clock, now);
  const state = stateAt(message.legs, t);
  // Each event is revealed when the message passes it. Until then only its
  // position is sent, so it shows up on the map as a surprise ahead.
  const finds = message.finds.map((find) => {
    // Once picked up it stays picked up, also when the route changes later.
    const passAt = find.collectedAt ?? passPoint(message.legs, [find.lat, find.lon]).t;
    return t >= passAt || state.status === "arrived"
      ? { ...souvenirContent(find), passAt, collected: true }
      : { lat: find.lat, lon: find.lon, passAt, collected: false };
  });
  const arrived = state.status === "arrived";
  const isSender = message.senderId === viewer.id;
  const sender = User.findById(message.senderId);
  const recipient = User.findById(message.recipientId);
  return {
    id: message.id,
    sender: { id: sender.id, username: sender.username },
    recipient: { id: recipient.id, username: recipient.username },
    direction: isSender ? "out" : "in",
    mode: message.mode,
    originName: message.originName,
    destName: message.destName,
    demo: message.demo,
    recorded: message.recorded,
    // How often it changed course because the recipient moved.
    reroutes: message.reroutes,
    // Only means something to the recipient: whether they have opened the
    // chat since this message arrived. The sender is not told.
    read: isSender ? null : message.readAt != null,
    replyTo: message.replyTo,
    createdAt: message.createdAt,
    legs: message.legs,
    clock: message.clock,
    serverNow: now,
    state,
    arrived,
    arrivesAt: realTimeFor(message.clock, state.eta),
    finds,
    souvenirCategories: message.souvenirCategories,
    body: arrived || isSender ? message.body : null,
  };
}

// Refreshes the delay of the next vehicle a message will board, in the
// background. Only for live trips at real speed; the request does not wait.
function refreshLiveDelay(message, now) {
  if (message.demo || message.recorded) return;
  if (now - message.lastLiveCheck < config.LIVE_DELAY_REFRESH_MS) return;
  const t = tripTime(message.clock, now);
  const tl = timeline(message.legs);
  const index = message.legs.findIndex((leg, i) => leg.transit && t < tl[i].dep);
  if (index === -1) return;
  Message.touchLiveCheck(message.id, now);
  liveDelay(message.legs[index])
    .then((delayMin) => {
      if (delayMin == null) return;
      const fresh = Message.findById(message.id);
      if (!fresh || fresh.reroutes !== message.reroutes || !fresh.legs[index] || fresh.legs[index].depDelayMin === delayMin) return;
      Message.updateLegs(message.id, setLiveDelay(fresh.legs, index, delayMin));
    })
    .catch(() => {});
}

export function list(req, res) {
  const now = Date.now();
  const messages = Message.forUser(req.user.id);
  messages.forEach((m) => {
    refreshLiveDelay(m, now);
    chase(m.id, now).catch(() => {});
  });
  const visible = messages.filter((m) => canSee(m, req.user, now));
  // Messages still on their way to me: only who sent them and how many.
  // Nothing about their text, route or arrival time, so they stay a surprise.
  const coming = new Map();
  for (const m of messages) {
    if (m.recipientId !== req.user.id || visible.includes(m)) continue;
    coming.set(m.senderId, (coming.get(m.senderId) ?? 0) + 1);
  }
  res.json({
    messages: visible.map((m) => view(m, req.user, now)),
    incoming: [...coming].map(([senderId, count]) => ({ senderId, count })),
    serverNow: now,
  });
}

export function getOne(req, res) {
  const message = Message.findById(Number(req.params.id));
  const now = Date.now();
  if (!canSee(message, req.user, now)) {
    return res.status(404).json({ message: "Message not found" });
  }
  refreshLiveDelay(message, now);
  chase(message.id, now).catch(() => {});
  res.json({ message: view(message, req.user, now) });
}

// The recipient opened the chat with this person: every message from them
// that has arrived counts as read. Messages still on the way are untouched
// (the recipient cannot see those yet).
export function markRead(req, res) {
  const senderId = Number(req.body?.senderId);
  if (!Number.isInteger(senderId)) return res.status(400).json({ message: "senderId is required" });
  const now = Date.now();
  let count = 0;
  for (const message of Message.unreadBetween(req.user.id, senderId)) {
    if (!canSee(message, req.user, now)) continue;
    Message.markRead(message.id, now);
    count += 1;
  }
  res.json({ read: count });
}

// A message travels from where the sender is to where the recipient is.
// Returns { origin, destination } or { status, message } when that cannot work.
function endpoints(sender, recipient) {
  const origin = sender.location;
  const destination = recipient.location;
  if (!origin) {
    return { status: 409, message: "Share your location or set an address under Me first" };
  }
  if (!destination) {
    return { status: 409, message: `${recipient.username} has not shared a location or set an address yet` };
  }
  if (haversineM([origin.lat, origin.lon], [destination.lat, destination.lon]) < config.MIN_TRIP_M) {
    return { status: 409, message: `${recipient.username} is right where you are, so there is no trip to make` };
  }
  return { origin, destination };
}

// The trips a message to this person could take right now, like the list a
// route planner shows. One of them is then chosen when sending.
export async function options(req, res) {
  const recipient = User.findById(Number(req.query.recipientId));
  if (!recipient) return res.status(400).json({ message: "Choose who to send it to" });
  if (!Friendship.exists(req.user.id, recipient.id)) {
    return res.status(403).json({ message: `Add ${recipient.username} as a friend first` });
  }
  const ends = endpoints(req.user, recipient);
  if (ends.message) return res.status(ends.status).json({ message: ends.message });

  const now = Date.now();
  const trips = await tripOptions({ ...ends, now });
  res.json({
    origin: ends.origin.name,
    options: trips.map(({ mode, legs, recorded }) => ({
      id: keepOption(
        { userId: req.user.id, recipientId: recipient.id, mode, legs, recorded, target: { lat: ends.destination.lat, lon: ends.destination.lon } },
        now
      ),
      mode,
      needsTicket: mode === TRANSIT_MODE,
      recorded,
      legs,
      departsAt: timeline(legs)[0].dep,
      arrivesAt: arrivalTime(legs),
      delayMin: totalDelayMin(legs),
      // Nothing about the events along the way: those stay a surprise.
    })),
    serverNow: now,
  });
}

export function send(req, res) {
  const body = String(req.body?.body ?? "").trim();
  const demo = req.body?.demo === true;
  const pickUp = req.body?.pickUp === true;
  const preferences = req.body?.souvenirCategories;
  const now = Date.now();

  if (preferences !== undefined && !validSouvenirPreferences(preferences)) {
    return res.status(400).json({ message: "Choose at least one souvenir theme, or Surprise us on its own" });
  }
  if (!body) return res.status(400).json({ message: "Write a message first" });
  if (body.length > 1000) return res.status(400).json({ message: "Message is too long (max 1000 characters)" });
  const option = takeOption(String(req.body?.optionId ?? ""), req.user.id, now);
  if (!option) return res.status(400).json({ message: "Choose a route (the list may be out of date)" });
  if (!Friendship.exists(req.user.id, option.recipientId)) {
    return res.status(403).json({ message: "You must be friends to send a message" });
  }
  if (option.mode === TRANSIT_MODE && !req.user.hasTicket) {
    return res.status(403).json({ message: "Public transport needs a Deutschlandticket" });
  }

  let replyTo = null;
  if (req.body?.replyTo != null) {
    const original = Message.findById(Number(req.body.replyTo));
    if (original && original.recipientId === req.user.id) replyTo = original.id;
  }

  // Walking, cycling and driving start the moment the message is sent;
  // public transport keeps its timetable.
  const legs =
    option.mode === TRANSIT_MODE ? option.legs : shiftLegs(option.legs, now - timeline(option.legs)[0].dep);
  const clock = demo ? demoClock(legs, now, config.DEMO_SECONDS) : REAL_CLOCK;
  const message = Message.create({
    senderId: req.user.id,
    recipientId: option.recipientId,
    body,
    mode: option.mode,
    originName: legs[0].from.name,
    destName: legs[legs.length - 1].to.name,
    legs,
    clock,
    demo,
    recorded: option.recorded,
    replyTo,
    // Old clients keep their events-only behaviour; the new route sheet sends
    // explicit themes. Turning collection off always wins over preferences.
    finds: !pickUp ? [] : preferences ? souvenirsAlong(legs, now, preferences) : findsAlong(legs, now),
    souvenirCategories: pickUp ? preferences ?? ["together"] : [],
    target: option.target,
    createdAt: now,
  });
  res.status(201).json({ message: view(message, req.user, now) });
}

// Demo control: makes the vehicle carrying a demo message late.
export function delay(req, res) {
  const message = Message.findById(Number(req.params.id));
  const now = Date.now();
  if (!canSee(message, req.user, now)) {
    return res.status(404).json({ message: "Message not found" });
  }
  if (!message.demo) {
    return res.status(400).json({ message: "Only demo messages can be delayed by hand" });
  }
  const minutes = Number(req.body?.minutes ?? config.DEMO_DELAY_MINUTES);
  if (!Number.isFinite(minutes) || minutes < 1 || minutes > 60) {
    return res.status(400).json({ message: "Delay must be between 1 and 60 minutes" });
  }
  const t = tripTime(message.clock, now);
  if (stateAt(message.legs, t).status === "arrived") {
    return res.status(409).json({ message: "This message has already arrived" });
  }
  const legs = addDelay(message.legs, t, minutes);
  if (!legs) {
    return res.status(409).json({ message: "No public transport left on this trip to delay" });
  }
  Message.updateLegs(message.id, legs);
  res.json({ message: view(Message.findById(message.id), req.user, now) });
}
