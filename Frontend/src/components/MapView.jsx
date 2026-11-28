import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import config from "../config.js";
import { legStyle } from "../constants.js";
import { discoveryIcon, envelopeIcon, findKey, hasPhoto, labelNode, personIcon } from "./mapMarkers.js";

// Where a photo may sit relative to its point: around it, near first, then further out.
const PHOTO_SPOTS = [62, 96, 132].flatMap(r => [-135, -45, 45, 135, -90, 90, 0, 180, -120, -60, 60, 120, -150, -30, 30, 150].map(deg => {
  const a = deg * Math.PI / 180;
  return { x: Math.round(Math.cos(a) * r), y: Math.round(Math.sin(a) * r) };
}));
const overlap = (a, b) => Math.max(0, Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1)) * Math.max(0, Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1));
import "./atlas.css";

export default function MapView({
  items, selectedId = null, fitKey, people = [], onPerson, onSelect, onLetter, onFind,
  interactive = true, endpoints = true, full = false, ariaLabel = "Journey map of Munich",
}) {
  const element = useRef(null);
  const map = useRef(null);
  const routes = useRef(new Map());
  const detail = useRef(null);
  const portraits = useRef(null);
  const fit = useRef(() => {});
  const findMarkers = useRef([]);
  const arrange = useRef(() => {});
  const handlers = useRef({});
  handlers.current = { onSelect, onLetter, onFind, onPerson };

  useEffect(() => {
    const m = L.map(element.current, {
      zoomControl: false, scrollWheelZoom: interactive, dragging: interactive,
      touchZoom: interactive, doubleClickZoom: interactive, boxZoom: interactive, keyboard: interactive,
      fadeAnimation: false, zoomAnimation: false, markerZoomAnimation: false,
    }).setView(config.MAP_CENTER, config.MAP_ZOOM);
    m.attributionControl.setPrefix(false);
    L.tileLayer(config.TILE_URL, { attribution: config.TILE_ATTRIBUTION, maxZoom: 19 }).addTo(m);
    m.on("zoomend", () => arrange.current());
    map.current = m;
    detail.current = L.layerGroup().addTo(m);
    portraits.current = L.layerGroup().addTo(m);
    const resize = new ResizeObserver(() => {
      if (map.current === m) { m.invalidateSize({ pan: false }); fit.current(); arrange.current(); }
    });
    resize.observe(element.current);
    const routeLayers = routes.current;
    return () => {
      resize.disconnect();
      m.remove();
      routeLayers.clear();
      map.current = null;
    };
  }, [interactive]);

  // A clock tick only moves the envelopes. A reroute replaces the paths as
  // well, including when old and new trips have the same start and end.
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    const ids = new Set(items.map(item => item.id));
    for (const [id, layer] of routes.current) {
      if (!ids.has(id)) { layer.group.remove(); routes.current.delete(id); }
    }
    for (const item of items) {
      const active = selectedId == null || item.id === selectedId;
      let layer = routes.current.get(item.id);
      const geometry = layer?.legs === item.legs ? layer.geometry : JSON.stringify(item.legs.map(leg => [leg.kind, leg.label, leg.path]));
      if (!layer || layer.geometry !== geometry) {
        layer?.group.remove();
        const group = L.layerGroup().addTo(m);
        const lines = item.legs.map(leg => {
          const line = L.polyline(leg.path, { interactive: false, lineCap: "round", lineJoin: "round" }).addTo(group);
          if (onSelect && interactive) {
            const hit = L.polyline(leg.path, { weight: 18, opacity: 0, bubblingMouseEvents: false }).addTo(group);
            if (item.label) hit.bindTooltip(labelNode(item.label), { sticky: true });
            hit.on("click", () => handlers.current.onSelect?.(item.id));
          }
          return line;
        });
        let marker;
        if (item.pin !== false) {
          marker = L.marker([item.lat, item.lon], {
            icon: envelopeIcon(active), title: item.label || "Letter", keyboard: interactive,
            interactive, zIndexOffset: 700,
          }).addTo(group);
          marker.on("click", () => (handlers.current.onLetter || handlers.current.onSelect)?.(item.id));
        }
        layer = { group, lines, marker, geometry };
        routes.current.set(item.id, layer);
      }
      layer.legs = item.legs;
      layer.marker?.setLatLng([item.lat, item.lon]);
      if (layer.active !== active) {
        layer.marker?.setIcon(envelopeIcon(active));
        layer.marker?.setZIndexOffset(active ? 750 : 200);
        layer.lines.forEach((line, i) => {
          const leg = item.legs[i];
          line.setStyle({
            color: active ? (full ? "#225cb0" : legStyle(leg).color) : "#97a6b1",
            opacity: active ? .94 : .65, weight: active ? 4 : 2.4,
            dashArray: active && leg.kind === "WALK" ? "2 5" : null,
          });
          if (active) line.bringToFront();
        });
        layer.active = active;
      }
    }
  }, [items, selectedId, full, interactive, Boolean(onSelect)]);

  const peopleKey = JSON.stringify(people.map(p => [p.id, p.name, p.lat, p.lon]));
  const selected = items.find(item => item.id === selectedId);
  const legs = selected?.legs;
  // Ignore clock updates to 'passed'; a souvenir opens when the API reveals it.
  const finds = (selected?.finds || []).filter(find => find.collected);
  const findSignature = JSON.stringify(finds.map(f => [findKey(f), f.lat, f.lon, f.category, f.name, f.photo?.url, f.photo?.sourceUrl]));
  useEffect(() => {
    const group = detail.current;
    group.clearLayers();
    if (!legs?.length) return;
    if (endpoints) {
      for (const leg of legs.filter(leg => leg.transit)) {
        for (const stop of leg.stops || []) {
          L.circleMarker([stop.lat, stop.lon], { radius: 3.4, color: "#46637e", weight: 1.5, fillColor: "#fff", fillOpacity: 1, interactive: false }).addTo(group);
        }
      }
      [legs[0].from, legs.at(-1).to].forEach((stop, index) => {
        // A portrait standing on the same spot already marks it.
        if (people.some(p => L.latLng(p.lat, p.lon).distanceTo([stop.lat, stop.lon]) < 80)) return;
        L.marker([stop.lat, stop.lon], {
          icon: L.divIcon({ className: "atlas-endpoint", html: index ? "B" : "A", iconSize: [20, 20], iconAnchor: [10, 10] }),
          keyboard: false, interactive: false, zIndexOffset: -50,
        }).addTo(group);
      });
    }
    findMarkers.current = [];
    for (const find of finds) {
      const marker = L.marker([find.lat, find.lon], {
        icon: discoveryIcon(find), keyboard: interactive && Boolean(onFind), interactive,
        title: find.name, zIndexOffset: 300,
      }).addTo(group);
      findMarkers.current.push({ marker, find, spot: null });
      if (interactive) marker.bindTooltip(labelNode(find.name));
      if (interactive && onFind) {
        const openFind = () => handlers.current.onFind?.(findKey(find));
        marker.on("click", openFind);
        marker.on("keydown", ({ originalEvent }) => {
          if (originalEvent.key !== "Enter" && originalEvent.key !== " ") return;
          L.DomEvent.stop(originalEvent);
          if (!originalEvent.repeat) openFind();
        });
      }
    }
    arrange.current();
    // Polling returns new leg objects for the same trip. Keep the existing
    // pins (and their in-flight photos) until the trip or its finds change.
  }, [selected?.id, selected?.version, endpoints, findSignature, interactive, Boolean(onFind), peopleKey]);

  useEffect(() => {
    const group = portraits.current;
    group.clearLayers();
    for (const person of people) {
      L.marker([person.lat, person.lon], {
        icon: personIcon(person), title: person.name, keyboard: interactive, interactive, zIndexOffset: 250,
      }).on("click", () => handlers.current.onPerson?.(person.id)).addTo(group);
    }
    arrange.current();
  }, [peopleKey, interactive]);

  // Places each photo where it covers the least: clear of the portraits, the
  // A and B marks, the other places and the photos already placed.
  // Runs when the places, the people or the zoom change. The moving letter is
  // left out: it is drawn above the photos and passes over everything anyway.
  arrange.current = () => {
    const m = map.current;
    if (!m || !findMarkers.current.length) return;
    // Measured on the map itself, not the screen, so the result is the same
    // wherever the map has been dragged to: places off screen are laid out too.
    const at = (lat, lon) => m.latLngToLayerPoint([lat, lon]);
    const box = (p, left, up, right, down) => ({ x1: p.x - left, y1: p.y - up, x2: p.x + right, y2: p.y + down });
    const taken = people.map(person => box(at(person.lat, person.lon), 33, 58, 33, 2));
    if (endpoints && legs?.length) for (const stop of [legs[0].from, legs.at(-1).to]) taken.push(box(at(stop.lat, stop.lon), 12, 12, 12, 12));
    for (const { find } of findMarkers.current) {
      const p = at(find.lat, find.lon);
      taken.push(hasPhoto(find) ? box(p, 7, 7, 7, 7) : box(p, 20, 40, 20, 2));
    }
    for (const entry of findMarkers.current) {
      if (!hasPhoto(entry.find)) continue;
      const p = at(entry.find.lat, entry.find.lon);
      let best = null;
      for (const spot of PHOTO_SPOTS) {
        // A little larger than the photo, which is tilted and casts a shadow.
        const frame = box({ x: p.x + spot.x, y: p.y + spot.y }, 40, 43, 40, 43);
        const cost = taken.reduce((sum, other) => sum + overlap(frame, other), 0);
        if (!best || cost < best.cost) best = { spot, frame, cost };
        if (cost === 0) break;
      }
      taken.push(best.frame);
      if (entry.spot !== best.spot) {
        entry.spot = best.spot;
        entry.marker.setIcon(discoveryIcon(entry.find, best.spot));
      }
    }
  };

  // Keep the camera steady during animation, polling, filtering and popups.
  // Changing selection or rerouting an envelope explicitly refits the camera.
  fit.current = () => {
    const m = map.current;
    if (!m) return;
    const relevant = selected ? [selected] : items;
    const points = relevant.flatMap(item => item.legs.flatMap(leg => leg.path));
    if (!points.length) for (const p of people) points.push([p.lat, p.lon]);
    if (!points.length) { m.setView(config.MAP_CENTER, config.MAP_ZOOM); return; }
    const size = m.getSize();
    if (!size.x || !size.y) return;
    const px = Math.min(34, Math.round(size.x * .10));
    m.fitBounds(L.latLngBounds(points), {
      paddingTopLeft: [px, full ? Math.min(130, size.y / 4) : Math.min(24, size.y * .12)],
      paddingBottomRight: [px, full ? Math.min(125, size.y / 4) : Math.min(24, size.y * .12)],
      maxZoom: 16, animate: false,
    });
  };
  useEffect(() => { fit.current(); arrange.current(); }, [fitKey, selectedId, !items.length && peopleKey, interactive]);

  return (
    <div className={`atlas-mapframe${full ? " atlas-mapframe--full" : ""}${interactive ? "" : " atlas-mapframe--still"}`}>
      <div ref={element} className="map" aria-label={ariaLabel} />
      {interactive && <div className="atlas-zoom" aria-label="Map controls">
        <button type="button" aria-label="Zoom in" onClick={() => map.current?.zoomIn()}>+</button>
        <button type="button" aria-label="Zoom out" onClick={() => map.current?.zoomOut()}>−</button>
        <button type="button" aria-label="Fit route" onClick={() => fit.current()}>⛶</button>
      </div>}
    </div>
  );
}
