import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import config from "../config.js";
import { legStyle } from "../constants.js";
import { discoveryIcon, envelopeIcon, findKey, labelNode, personIcon } from "./mapMarkers.js";
import "./atlas.css";

// The bounds are the inverse of the local projection used to draw Studio's
// georeferenced 1,200 × 930 central Munich map (viewBox -400 -310 1200 930).
const CENTRAL_MUNICH = [
  [48.14 - (620 - 143) / 17200, 11.5735 + (-400 - 200) / 11500],
  [48.14 - (-310 - 143) / 17200, 11.5735 + (800 - 200) / 11500],
];
const BASEMAP_CREDIT = '<a href="https://openfreemap.org/" target="_blank" rel="noopener">OpenFreeMap</a> · <a href="https://openmaptiles.org/" target="_blank" rel="noopener">OpenMapTiles</a>';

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
    // Preserve the design's locally available street map in the city centre.
    // The regular OSM base continues outside its coverage.
    L.imageOverlay("/studio/munich-street-map.svg", CENTRAL_MUNICH, {
      pane: "tilePane", zIndex: 2, attribution: BASEMAP_CREDIT,
    }).addTo(m);
    map.current = m;
    detail.current = L.layerGroup().addTo(m);
    portraits.current = L.layerGroup().addTo(m);
    const resize = new ResizeObserver(() => {
      if (map.current === m) { m.invalidateSize({ pan: false }); fit.current(); }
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
        L.marker([stop.lat, stop.lon], {
          icon: L.divIcon({ className: "atlas-endpoint", html: index ? "B" : "A", iconSize: [20, 20], iconAnchor: [10, 10] }),
          keyboard: false, interactive: false, zIndexOffset: -50,
        }).addTo(group);
      });
    }
    for (const find of finds) {
      const marker = L.marker([find.lat, find.lon], {
        icon: discoveryIcon(find), keyboard: interactive && Boolean(onFind), interactive,
        title: find.name, zIndexOffset: 300,
      }).addTo(group);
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
    // Polling returns new leg objects for the same trip. Keep the existing
    // pins (and their in-flight photos) until the trip or its finds change.
  }, [selected?.id, selected?.version, endpoints, findSignature, interactive, Boolean(onFind)]);

  const peopleKey = JSON.stringify(people.map(p => [p.id, p.name, p.lat, p.lon]));
  useEffect(() => {
    const group = portraits.current;
    group.clearLayers();
    for (const person of people) {
      L.marker([person.lat, person.lon], {
        icon: personIcon(person), title: person.name, keyboard: interactive, interactive, zIndexOffset: 250,
      }).on("click", () => handlers.current.onPerson?.(person.id)).addTo(group);
    }
  }, [peopleKey, interactive]);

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
  useEffect(() => { fit.current(); }, [fitKey, selectedId, !items.length && peopleKey, interactive]);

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
