import type { NearbyPlace, PlaceCategory } from "../services/geo";
import type { useI18n } from "../i18n/LanguageContext";
import { escapeHtml } from "./html";

type Translate = ReturnType<typeof useI18n>["t"];

/** Google Maps walking directions to one place. */
export function placeDirectionsUrl(place: Pick<NearbyPlace, "lat" | "lon">) {
  return `https://www.google.com/maps/dir/?api=1&destination=${place.lat},${place.lon}&travelmode=walking`;
}

/** The bubble that opens on the map for one place: name, what it is, how far, and a link that leads there. */
export function placePopupHtml(place: NearbyPlace, t: Translate): string {
  const what = place.kind ? t(`poiKind.${place.kind}`) : t(`poi.${place.category as PlaceCategory}`);
  const lines = [
    `<strong class="map-popup__name">${escapeHtml(place.name)}</strong>`,
    `<span class="map-popup__kind">${escapeHtml(what)}</span>`,
    place.address ? `<span class="map-popup__address">${escapeHtml(place.address)}</span>` : "",
    place.description ? `<span class="map-popup__description">${escapeHtml(place.description)}</span>` : "",
    `<span class="map-popup__distance">${escapeHtml(t("map.walk", { min: place.walkMinutes }))} · ${escapeHtml(t("map.distance", { m: place.distance }))}</span>`,
    `<a class="map-popup__go" href="${escapeHtml(placeDirectionsUrl(place))}" target="_blank" rel="noreferrer">${escapeHtml(t("map.navigateTo"))}</a>`,
  ];
  return `<div class="map-popup">${lines.filter(Boolean).join("")}</div>`;
}
