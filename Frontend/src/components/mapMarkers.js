import L from "leaflet";
import { SOUVENIR_THEME_BY_ID } from "@shared/souvenirs.js";
import { portraitUrl } from "./Avatar.jsx";
import { iconSvg } from "./Icon.jsx";

export const filterNames = { together: "Events", history: "History", food: "Food", nature: "Nature" };
export const findTheme = (find) => SOUVENIR_THEME_BY_ID[find.category] || SOUVENIR_THEME_BY_ID.together;
export const webLink = (url) => typeof url === "string" && /^https?:\/\//i.test(url);
export const findKey = (find) => find.id ?? [find.lat, find.lon, find.name].join("|");

// Pixel offsets from the geographic point to the centre of each Studio photo.
const photoLayouts = {
  together: { x: -50, y: -45, tilt: -7 },
  history: { x: 34, y: 22, tilt: 4 },
  food: { x: 49, y: 51, tilt: 6 },
  nature: { x: -12, y: -38, tilt: -5 },
};

export function labelNode(text, className) {
  const label = document.createElement("span");
  if (className) label.className = className;
  label.textContent = text;
  return label;
}

export function envelopeIcon(selected) {
  return L.divIcon({
    className: selected ? "atlas-envelope" : "atlas-envelope atlas-envelope--quiet",
    html: '<svg aria-hidden="true" width="47" height="42" viewBox="0 0 47 42"><circle cx="23" cy="36" r="5.5" fill="#225cb0" opacity=".32"/><g transform="rotate(-6 23 17)" stroke-linejoin="round"><path d="m18 28 5 8 5-8" fill="white" stroke="#74859a"/><rect x="2" y="3" width="42" height="26" rx="4.5" fill="white" stroke="#657789" stroke-width="1.4"/><path d="m4 27 14-12m23 12L28 15" fill="none" stroke="#c4cfd8"/><path d="m3 6 18 13q2 1.6 4 0L43 6" fill="white" stroke="#4c6176" stroke-width="1.6"/></g></svg>',
    iconSize: [47, 42], iconAnchor: [23, 36],
  });
}

export function personIcon(person) {
  const pin = document.createElement("span");
  pin.className = "atlas-person-pin";
  const url = portraitUrl(person.name);
  const face = labelNode(person.name.charAt(0).toUpperCase(), "atlas-face");
  if (url) {
    const img = new Image();
    img.alt = "";
    img.src = url;
    img.onerror = () => img.remove();
    face.append(img);
  }
  pin.append(face, labelNode(person.name, "atlas-pin-name"));
  return L.divIcon({ className: "", html: pin, iconSize: [62, 55], iconAnchor: [31, 55] });
}

export const hasPhoto = (find) => webLink(find.photo?.url) && webLink(find.photo?.sourceUrl);

// `offset` moves the photo away from its point; without one the theme's usual place is used.
export function discoveryIcon(find, offset) {
  const theme = findTheme(find);
  const pin = document.createElement("span");
  pin.className = "atlas-find-pin";
  const badge = document.createElement("span");
  badge.className = "atlas-find-badge";
  badge.dataset.category = theme.id;
  badge.innerHTML = iconSvg(theme.icon, 15);
  pin.append(badge);

  if (!hasPhoto(find)) {
    return L.divIcon({ className: "atlas-find-marker", html: pin, iconSize: [36, 36], iconAnchor: [18, 37] });
  }

  const usual = photoLayouts[theme.id] || photoLayouts.together;
  const { x, y } = offset || usual;
  const tilt = usual.tilt;
  const symbol = document.createElement("span");
  symbol.className = "atlas-photo-symbol";
  symbol.style.setProperty("--pin-tilt", `${tilt}deg`);
  symbol.innerHTML = `<svg class="atlas-photo-leader" width="1" height="1" aria-hidden="true">
    <path d="M0 0L${-x} ${-y}" stroke="#fffdfa" stroke-width="5"/>
    <path d="M0 0L${-x} ${-y}" stroke="#6f665d" stroke-width="1.25"/>
    <circle cx="${-x}" cy="${-y}" r="4.5" stroke="#fffdfa" stroke-width="2"/>
  </svg>`;
  symbol.append(pin);

  const img = new Image();
  img.alt = "";
  img.referrerPolicy = "no-referrer";
  img.onload = () => {
    pin.prepend(img);
    pin.classList.add("has-picture");
  };
  img.src = find.photo.url;
  return L.divIcon({
    className: `atlas-find-marker atlas-photo-marker--${theme.id}`, html: symbol,
    iconSize: [67, 72], iconAnchor: [33.5 - x, 36 - y], tooltipAnchor: [x, y],
  });
}
