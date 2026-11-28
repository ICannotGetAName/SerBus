import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import config from "../config.js";
import { kindStyle, legStyle } from "../constants.js";
import { iconSvg } from "./Icon.jsx";
import { SOUVENIR_THEME_BY_ID } from "@shared/souvenirs.js";

function pinIcon(item, selected) {
  const classes = ["pin"];
  if (selected) classes.push("pin--selected");
  if (item.status === "held") classes.push("pin--held");
  if (item.status === "arrived") classes.push("pin--arrived");
  return L.divIcon({
    className: "",
    html: `<div class="${classes.join(" ")}">${iconSvg(kindStyle(item.kind).icon, 22)}</div>`,
    iconSize: [40, 40],
    iconAnchor: [20, 20],
  });
}

function iconKey(item, selected) {
  return `${item.kind}|${item.status}|${selected}`;
}

// Map with one moving pin and one route per message.
// items: [{ id, legs, lat, lon, kind, status, version }]; a new `version`
// means the legs changed and the route is drawn again.
// fitKey: when this value changes, the map zooms to show the relevant routes.
// people: [{ id, name, lat, lon, me }] are shown as avatar pins; tapping one
// calls onPerson(id).
export default function MapView({ items, selectedId = null, onSelect, fitKey, people = [], onPerson }) {
  const element = useRef(null);
  const map = useRef(null);
  const layers = useRef(new Map());
  const detail = useRef(null);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const peopleLayer = useRef(null);
  const onPersonRef = useRef(onPerson);
  onPersonRef.current = onPerson;

  useEffect(() => {
    const m = L.map(element.current, { zoomControl: false }).setView(config.MAP_CENTER, config.MAP_ZOOM);
    L.tileLayer(config.TILE_URL, { attribution: config.TILE_ATTRIBUTION, maxZoom: 19 }).addTo(m);
    detail.current = L.layerGroup().addTo(m);
    peopleLayer.current = L.layerGroup().addTo(m);
    map.current = m;
    const stored = layers.current;
    return () => {
      m.remove();
      stored.clear();
      map.current = null;
    };
  }, []);

  // Keep one route and one pin per message; move pins as positions change.
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    const seen = new Set();
    for (const item of items) {
      seen.add(item.id);
      const selected = item.id === selectedId;
      let entry = layers.current.get(item.id);
      // Polling can replace a message's itinerary after its recipient moves.
      // Rebuild the route when its geometry changes, even though its id is stable.
      const routeKey = entry?.legs === item.legs ? entry.routeKey : JSON.stringify(item.legs.map((leg) => [leg.kind, leg.label, leg.path]));
      if (entry && routeKey !== entry.routeKey) {
        entry.group.remove();
        entry.marker?.remove();
        layers.current.delete(item.id);
        entry = null;
      }
      if (!entry) {
        const lines = item.legs.map((leg) => {
          const style = legStyle(leg);
          return L.polyline(leg.path, {
            color: style.color,
            weight: 7,
            dashArray: style.dashed ? "2 9" : null,
            lineCap: "round",
          });
        });
        const group = L.layerGroup(lines).addTo(m);
        // A route shown as a preview has no message travelling on it yet.
        let marker = null;
        if (item.pin !== false) {
          marker = L.marker([item.lat, item.lon], { icon: pinIcon(item, selected), zIndexOffset: 500 });
          marker.on("click", () => onSelectRef.current?.(item.id));
          marker.addTo(m);
        }
        entry = { group, lines, marker, key: iconKey(item, selected), styleKey: "", routeKey };
        layers.current.set(item.id, entry);
      }
      entry.legs = item.legs;
      entry.marker?.setLatLng([item.lat, item.lon]);
      const key = iconKey(item, selected);
      if (entry.marker && key !== entry.key) {
        entry.marker.setIcon(pinIcon(item, selected));
        entry.key = key;
      }
      // Routes of other messages fade when one message is selected.
      const styleKey = selectedId == null ? "all" : selected ? "selected" : "dimmed";
      if (styleKey !== entry.styleKey) {
        const opacity = styleKey === "dimmed" ? 0.25 : 0.9;
        entry.lines.forEach((line) => line.setStyle({ opacity }));
        entry.marker?.setOpacity(styleKey === "dimmed" ? 0.5 : 1);
        entry.marker?.setZIndexOffset(selected ? 1000 : 500);
        entry.styleKey = styleKey;
      }
    }
    for (const [id, entry] of layers.current) {
      if (!seen.has(id)) {
        entry.group.remove();
        entry.marker?.remove();
        layers.current.delete(id);
      }
    }
  }, [items, selectedId]);

  // Start, destination and stops of the selected message.
  const selectedItem = items.find((item) => item.id === selectedId) || null;
  const selectedLegs = selectedItem?.legs;
  const selectedFinds = selectedItem?.finds;
  const findsKey = (selectedFinds || []).map((f) => `${f.lat},${f.lon},${f.collected},${f.category},${f.name}`).join("|");
  useEffect(() => {
    const group = detail.current;
    if (!group) return;
    group.clearLayers();
    if (!selectedLegs) return;
    for (const leg of selectedLegs) {
      if (!leg.transit) continue;
      for (const stop of leg.stops) {
        L.circleMarker([stop.lat, stop.lon], {
          radius: 5,
          color: "#15181c",
          weight: 3,
          fillColor: "#fff",
          fillOpacity: 1,
        })
          .bindTooltip(stop.name)
          .addTo(group);
      }
    }
    const first = selectedLegs[0].from;
    const last = selectedLegs[selectedLegs.length - 1].to;
    const endIcon = (text) => L.divIcon({ className: "", html: `<div class="endpoint">${text}</div>`, iconSize: [26, 26], iconAnchor: [13, 13] });
    L.marker([first.lat, first.lon], { icon: endIcon("A"), interactive: false }).addTo(group);
    L.marker([last.lat, last.lon], { icon: endIcon("B"), interactive: false }).addTo(group);
    // Events along the route: a question mark until the message has passed them.
    for (const find of selectedFinds || []) {
      const theme = SOUVENIR_THEME_BY_ID[find.category] || SOUVENIR_THEME_BY_ID.together;
      const marker = L.marker([find.lat, find.lon], {
        icon: L.divIcon({
          className: "",
          html: `<div class="${find.collected ? "star star--found" : "star"}" style="--souvenir-ink:${theme.color}">${find.collected ? iconSvg("star", 16, true) : "?"}</div>`,
          iconSize: [30, 30],
          iconAnchor: [15, 15],
        }),
        zIndexOffset: 200,
      });
      if (find.collected) marker.bindTooltip(find.name);
      marker.addTo(group);
    }
    // `findsKey` stands for the finds: it changes when one is revealed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedLegs, findsKey]);

  // Friends (and me) as avatar pins, like on a social map.
  const peopleKey = people.map((p) => `${p.id}:${p.lat}:${p.lon}:${p.name}`).join("|");
  useEffect(() => {
    const group = peopleLayer.current;
    if (!group) return;
    group.clearLayers();
    for (const person of people) {
      const marker = L.marker([person.lat, person.lon], {
        icon: L.divIcon({
          className: "",
          html:
            `<div class="person${person.me ? " person--me" : ""}">` +
            `<span class="person__face">${person.name.slice(0, 1).toUpperCase()}</span>` +
            `<span class="person__name">${person.me ? "You" : person.name.replace(/[<>&]/g, "")}</span></div>`,
          iconSize: [48, 62],
          iconAnchor: [24, 56],
        }),
        zIndexOffset: person.me ? 100 : 300,
      });
      if (!person.me) marker.on("click", () => onPersonRef.current?.(person.id));
      marker.addTo(group);
    }
    // `peopleKey` stands for the people: it changes when someone moves.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [peopleKey]);

  // Zoom to the selected route, or to all routes.
  const destinationsKey = items.map((item) => {
    const end = item.legs.at(-1).to;
    return `${item.id}:${item.legs.length}:${end.lat}:${end.lon}`;
  }).join("|");
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    const relevant = selectedId != null ? items.filter((i) => i.id === selectedId) : items;
    const points = relevant.flatMap((item) => item.legs.flatMap((leg) => leg.path));
    // With nobody selected, the people on the map belong in the picture too.
    if (selectedId == null) for (const person of people) points.push([person.lat, person.lon]);
    if (points.length === 0) return;
    m.invalidateSize();
    // A route preview can unmount immediately after Send. Fit synchronously so
    // Leaflet has no pending zoom callback targeting that removed map.
    m.fitBounds(L.latLngBounds(points), { padding: [36, 36], maxZoom: 15, animate: false });
    // Only refit when the caller says the set of routes changed, not on every tick.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitKey, destinationsKey, people.length]);

  return <div ref={element} className="map" />;
}
