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

// Icon and line colour for each kind of leg on the map.
export const KIND_STYLE = {
  WALK: { icon: "walk", color: "#7b8794", dashed: true },
  BIKE: { icon: "bike", color: "#e8590c", dashed: false },
  CAR: { icon: "car", color: "#7048e8", dashed: false },
  SBAHN: { icon: "train", color: "#2f9e44", dashed: false },
  BAHN: { icon: "train", color: "#c92a2a", dashed: false },
  UBAHN: { icon: "tram", color: "#1c7ed6", dashed: false },
  TRAM: { icon: "tram", color: "#d6336c", dashed: false },
  BUS: { icon: "bus", color: "#0c8599", dashed: false },
  REGIONAL_BUS: { icon: "bus", color: "#0c8599", dashed: false },
};

export function kindStyle(kind) {
  return KIND_STYLE[kind] || { icon: "mail", color: "#495057", dashed: false };
}

// Stations offered as shortcuts when choosing a place.
export const QUICK_PLACES = [
  { name: "München Hbf", lat: 48.14122, lon: 11.559961, id: "de:09162:100" },
  { name: "Marienplatz", lat: 48.137245, lon: 11.575421, id: "de:09162:2" },
  { name: "Ostbahnhof", lat: 48.127492, lon: 11.605209, id: "de:09162:5" },
  { name: "Karlsplatz (Stachus)", lat: 48.13938, lon: 11.56571, id: "de:09162:1" },
];
