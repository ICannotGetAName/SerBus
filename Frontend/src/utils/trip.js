import { stateAt, tripTime, realTimeFor } from "@shared/tripEngine.js";

// Where a message is right now, computed in the browser so the map can move
// smoothly between refreshes. `serverNow` is the current time on the server.
export function liveState(message, serverNow) {
  const t = tripTime(message.clock, serverNow);
  const state = stateAt(message.legs, t);
  const arrived = state.status === "arrived";
  return {
    ...state,
    arrived,
    // Events along the route; `passed` turns true the moment the message gets there.
    finds: (message.finds || []).map((find) => ({ ...find, passed: arrived || t >= find.passAt })),
    // Real time left until arrival (a demo trip only takes seconds).
    realRemainingMs: Math.max(0, realTimeFor(message.clock, state.eta) - serverNow),
  };
}

// One line describing what the message is doing.
export function statusText(state) {
  switch (state.status) {
    case "arrived":
      return `Arrived at ${state.at}`;
    case "waiting":
      return `Waiting at ${state.at} for the ${state.label}`;
    case "held":
      return `${state.label} is held up before ${state.nextStop}`;
    default:
      if (state.kind === "WALK") return `Walking to ${state.nextStop}`;
      if (state.kind === "BIKE") return `Cycling to ${state.nextStop}`;
      if (state.kind === "CAR") return `Driving to ${state.nextStop}`;
      return `On the ${state.label} · next stop ${state.nextStop}`;
  }
}
