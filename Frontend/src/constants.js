// The ways a message can travel. TRAIN only exists on older messages; public
// transport of every kind is TRANSIT now.
const MODES = [
  { id: "WALK", label: "Walk", icon: "walk", ticket: false, note: "5 km/h" },
  { id: "BIKE", label: "Bike", icon: "bike", ticket: false, note: "15 km/h" },
  { id: "CAR", label: "Car", icon: "car", ticket: false, note: "30 km/h" },
  { id: "TRANSIT", label: "Public transport", icon: "tram", ticket: true, note: "live timetable" },
  { id: "TRAIN", label: "S-Bahn, train", icon: "train", ticket: true, note: "live timetable" },
];

export const MODE_BY_ID = Object.fromEntries(MODES.map((m) => [m.id, m]));

// Icon and line colour for each kind of leg, in MVG's colours.
export const KIND_STYLE = {
  WALK: { icon: "walk", color: "#8b939b", dashed: true },
  BIKE: { icon: "bike", color: "#15181c", dashed: false },
  CAR: { icon: "car", color: "#59626b", dashed: false },
  SBAHN: { icon: "train", color: "#408335", dashed: false },
  BAHN: { icon: "train", color: "#59626b", dashed: false },
  UBAHN: { icon: "tram", color: "#0065ae", dashed: false },
  TRAM: { icon: "tram", color: "#e30613", dashed: false },
  BUS: { icon: "bus", color: "#00586a", dashed: false },
  REGIONAL_BUS: { icon: "bus", color: "#00586a", dashed: false },
};

// U-Bahn and S-Bahn lines each have their own colour on the network map.
const LINE_COLOR = {
  U1: "#52822f", U2: "#c20831", U3: "#ec6725", U4: "#00a984", U5: "#bc7a00", U6: "#0065ae", U7: "#52822f", U8: "#c20831",
  S1: "#16c0e9", S2: "#71bf44", S3: "#7b107d", S4: "#ee1c25", S6: "#008a51", S7: "#963833", S8: "#15181c", S20: "#f05a73",
};

export function kindStyle(kind) {
  return KIND_STYLE[kind] || { icon: "mail", color: "#59626b", dashed: false };
}

// Style of one leg: its line's own colour where it has one, else its kind's.
// `ink` is the text colour on that background (the S8 is yellow on black).
export function legStyle(leg) {
  const base = kindStyle(leg.kind);
  return { ...base, color: LINE_COLOR[leg.label] || base.color, ink: leg.label === "S8" ? "#ffcb06" : "#ffffff" };
}

// Stations offered as shortcuts when choosing a place.
export const QUICK_PLACES = [
  { name: "München Hbf", lat: 48.14122, lon: 11.559961, id: "de:09162:100" },
  { name: "Marienplatz", lat: 48.137245, lon: 11.575421, id: "de:09162:2" },
  { name: "Ostbahnhof", lat: 48.127492, lon: 11.605209, id: "de:09162:5" },
  { name: "Karlsplatz (Stachus)", lat: 48.13938, lon: 11.56571, id: "de:09162:1" },
];
