// Carbon a trip saves compared with driving the same distance by car.
// Pure functions, shared by the backend and the frontend.
import { pathLengthM } from "./tripEngine.js";

// Greenhouse gases in grams of CO2 equivalent per passenger-kilometre,
// including the emissions of producing the energy. German Environment Agency
// (Umweltbundesamt), "Vergleich der durchschnittlichen Emissionen einzelner
// Verkehrsmittel im Personenverkehr", reference year 2024 (TREMOD 6.71B):
// https://www.umweltbundesamt.de/themen/verkehr/emissionsdaten
export const ECO_SOURCE = {
  label: "Umweltbundesamt, emissions per passenger-kilometre, reference year 2024",
  url: "https://www.umweltbundesamt.de/themen/verkehr/emissionsdaten",
};
export const CAR_G_PER_KM = 164;
const LOCAL_RAIL = 44;
const TRAM_METRO = 42;
const LOCAL_BUS = 90;
export const G_PER_KM = {
  WALK: 0,
  BIKE: 0,
  CAR: CAR_G_PER_KM,
  SBAHN: LOCAL_RAIL,
  BAHN: LOCAL_RAIL,
  UBAHN: TRAM_METRO,
  TRAM: TRAM_METRO,
  BUS: LOCAL_BUS,
  REGIONAL_BUS: LOCAL_BUS,
};
// A kind the table does not know (a ferry, an on-call taxi) saves nothing.
const factorFor = (kind) => Object.hasOwn(G_PER_KM, kind) ? G_PER_KM[kind] : CAR_G_PER_KM;

export function legDistanceM(leg) {
  const distance = Number.isFinite(leg.distanceM) && leg.distanceM >= 0 ? leg.distanceM : pathLengthM(leg.path ?? []);
  return Number.isFinite(distance) && distance >= 0 ? distance : 0;
}

// One leg: how far, what it emitted, and what the same distance by car would have.
export function legImpact(leg) {
  const km = legDistanceM(leg) / 1000;
  const emittedG = km * factorFor(leg.kind);
  const carG = km * CAR_G_PER_KM;
  return { kind: leg.kind, km, emittedG, carG, savedG: carG - emittedG };
}

// A whole trip, as the sum of its legs.
export function tripImpact(legs) {
  const total = { km: 0, emittedG: 0, carG: 0, savedG: 0 };
  for (const leg of legs) {
    const impact = legImpact(leg);
    for (const key of Object.keys(total)) total[key] += impact[key];
  }
  return total;
}

// Many trips, in total and per kind of transport. Each entry of `trips` is
// one trip's list of legs.
export function ecoSummary(trips) {
  const byKind = Object.create(null);
  const total = { trips: trips.length, km: 0, emittedG: 0, carG: 0, savedG: 0 };
  for (const legs of trips) {
    for (const leg of legs) {
      const impact = legImpact(leg);
      const row = (byKind[impact.kind] ??= { kind: impact.kind, legs: 0, km: 0, emittedG: 0, carG: 0, savedG: 0 });
      row.legs += 1;
      for (const key of ["km", "emittedG", "carG", "savedG"]) {
        row[key] += impact[key];
        total[key] += impact[key];
      }
    }
  }
  const round = ({ km, emittedG, carG, savedG, ...rest }) => ({
    ...rest,
    km: Math.round(km * 100) / 100,
    emittedG: Math.round(emittedG),
    carG: Math.round(carG),
    savedG: Math.round(savedG),
  });
  return {
    ...round(total),
    byKind: Object.values(byKind).map(round).sort((a, b) => b.savedG - a.savedG),
  };
}
