import { useEffect, useMemo, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import mapWorkerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import { Bus, Copy, GraduationCap, HeartPulse, Navigation, ShoppingCart, Star, Trees } from "lucide-react";
import { useI18n } from "../i18n/LanguageContext";
import {
  fetchNearbyPlaces,
  geocodeAddress,
  PLACE_CATEGORIES,
  type LatLon,
  type NearbyPlace,
  type PlaceCategory,
} from "../services/geo";
import type { Project } from "../types";
import { placePopupHtml } from "../utils/placePopup";

const CATEGORY_STYLE: Record<PlaceCategory, { color: string; icon: typeof Star }> = {
  education: { color: "#8ca8d8", icon: GraduationCap },
  synagogues: { color: "#e7bb66", icon: Star },
  parks: { color: "#7fc9a2", icon: Trees },
  transit: { color: "#c79be0", icon: Bus },
  shopping: { color: "#e59a7a", icon: ShoppingCart },
  health: { color: "#d57777", icon: HeartPulse },
};

type LoadState<T> = { status: "loading" } | { status: "failed" } | { status: "ready"; value: T };

// Vite bundles the map's worker (with its imports) and gives its address.
maplibregl.setWorkerUrl(mapWorkerUrl);

/** OpenFreeMap: free vector tiles with 3D buildings, no key. */
const MAP_STYLE = "https://tiles.openfreemap.org/styles/liberty";
const CAMERA = { pitch: 58, bearing: -18 };

function markerElement(color: string, className = "") {
  const element = document.createElement("div");
  element.className = `map-marker ${className}`.trim();
  const dot = document.createElement("span");
  dot.style.background = color;
  element.append(dot);
  element.style.width = className.includes("project") ? "30px" : "18px";
  element.style.height = className.includes("project") ? "30px" : "18px";
  return element;
}

/** A ring of `radius` metres around a point, as a GeoJSON polygon. */
function circlePolygon(center: LatLon, radius: number, steps = 64) {
  const ring: Array<[number, number]> = [];
  for (let i = 0; i <= steps; i += 1) {
    const angle = (i / steps) * 2 * Math.PI;
    const dLat = (radius * Math.cos(angle)) / 111_320;
    const dLon = (radius * Math.sin(angle)) / (111_320 * Math.cos((center.lat * Math.PI) / 180));
    ring.push([center.lon + dLon, center.lat + dLat]);
  }
  return { type: "Feature" as const, properties: {}, geometry: { type: "Polygon" as const, coordinates: [ring] } };
}

export function LocationScreen({ project }: { project: Project }) {
  const { t } = useI18n();
  const mapElement = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef(new Map<string, maplibregl.Marker>());
  const [mapReady, setMapReady] = useState(false);
  const [mapFailed, setMapFailed] = useState(false);
  const [point, setPoint] = useState<LoadState<LatLon>>({ status: "loading" });
  const [places, setPlaces] = useState<LoadState<NearbyPlace[]>>({ status: "loading" });
  const [enabled, setEnabled] = useState<Set<PlaceCategory>>(() => new Set(PLACE_CATEGORIES));
  const [copied, setCopied] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  // The map search only knows Hebrew street names, so it always uses the Hebrew address.
  const geoAddress = project.geoQuery?.address ?? (project.address || project.city);
  const geoCity = project.geoQuery?.city ?? project.city;

  useEffect(() => {
    const controller = new AbortController();
    setPoint({ status: "loading" });
    setPlaces({ status: "loading" });
    geocodeAddress(geoAddress, geoCity, controller.signal)
      .then((value) => setPoint(value ? { status: "ready", value } : { status: "failed" }))
      .catch(() => {
        if (!controller.signal.aborted) setPoint({ status: "failed" });
      });
    return () => controller.abort();
  }, [geoAddress, geoCity]);

  useEffect(() => {
    if (point.status !== "ready") return undefined;
    const controller = new AbortController();
    fetchNearbyPlaces(point.value, controller.signal)
      .then((value) => setPlaces({ status: "ready", value }))
      .catch(() => {
        if (!controller.signal.aborted) setPlaces({ status: "failed" });
      });
    return () => controller.abort();
  }, [point]);

  // Create the 3D map once the project is located.
  useEffect(() => {
    if (point.status !== "ready" || !mapElement.current) return undefined;
    setMapReady(false);
    setMapFailed(false);
    let map: maplibregl.Map;
    try {
      map = new maplibregl.Map({
        container: mapElement.current,
        style: MAP_STYLE,
        center: [point.value.lon, point.value.lat],
        zoom: 16,
        ...CAMERA,
        maxPitch: 75,
        attributionControl: { compact: true },
      });
    } catch {
      setMapFailed(true);
      return undefined;
    }
    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), "top-right");
    map.on("error", (event) => {
      if (!map.loaded() && /webgl/i.test(String((event as unknown as { error?: Error }).error?.message))) setMapFailed(true);
    });
    map.on("load", () => {
      // Street names in Hebrew where the map has them.
      for (const layer of map.getStyle().layers ?? []) {
        if (layer.type === "symbol" && layer.layout && "text-field" in layer.layout) {
          map.setLayoutProperty(layer.id, "text-field", ["coalesce", ["get", "name:he"], ["get", "name"]]);
        }
      }
      map.addSource("radius", { type: "geojson", data: circlePolygon(point.value, 1000) });
      map.addLayer({ id: "radius-fill", type: "fill", source: "radius", paint: { "fill-color": "#d6b25e", "fill-opacity": 0.05 } });
      map.addLayer({ id: "radius-line", type: "line", source: "radius", paint: { "line-color": "#d6b25e", "line-opacity": 0.55, "line-width": 1.5 } });
      setMapReady(true);
    });
    const label = document.createElement("div");
    label.className = "map-project-label";
    label.textContent = project.name;
    const projectElement = markerElement("", "map-marker--project");
    projectElement.append(label);
    new maplibregl.Marker({ element: projectElement, anchor: "center" }).setLngLat([point.value.lon, point.value.lat]).addTo(map);
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
      markersRef.current.clear();
      setMapReady(false);
    };
  }, [point, project.name]);

  const visiblePlaces = useMemo(
    () => (places.status === "ready" ? places.value.filter((place) => enabled.has(place.category)) : []),
    [enabled, places],
  );

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return undefined;
    const created = new Map<string, maplibregl.Marker>();
    for (const place of visiblePlaces) {
      const element = markerElement(CATEGORY_STYLE[place.category].color);
      element.title = place.name;
      element.setAttribute("role", "button");
      element.tabIndex = 0;
      const popup = new maplibregl.Popup({ offset: 16, closeButton: true, maxWidth: "260px", className: "map-place-popup" }).setHTML(placePopupHtml(place, t));
      popup.on("close", () => setActiveId((current) => (current === place.id ? null : current)));
      // Only one bubble at a time.
      popup.on("open", () =>
        created.forEach((other, otherId) => {
          if (otherId !== place.id && other.getPopup()?.isOpen()) other.togglePopup();
        }),
      );
      const marker = new maplibregl.Marker({ element, anchor: "center" }).setLngLat([place.lon, place.lat]).setPopup(popup).addTo(map);
      element.addEventListener("click", () => setActiveId(place.id));
      created.set(place.id, marker);
    }
    markersRef.current = created;
    return () => {
      created.forEach((marker) => marker.remove());
      if (markersRef.current === created) markersRef.current = new Map();
    };
  }, [t, visiblePlaces, point, mapReady]);

  // The chosen place stands out on the map.
  useEffect(() => {
    markersRef.current.forEach((marker, id) => marker.getElement().classList.toggle("map-marker--active", id === activeId));
  }, [activeId, visiblePlaces, t, point, mapReady]);

  const toggleCategory = (category: PlaceCategory) =>
    setEnabled((current) => {
      const next = new Set(current);
      if (next.has(category)) next.delete(category);
      else next.add(category);
      return next;
    });

  const focusPlace = (place: NearbyPlace) => {
    const map = mapRef.current;
    const marker = markersRef.current.get(place.id);
    if (!map || !marker) return;
    setActiveId(place.id);
    // On a phone the list is below the map: bring the map into view so the click visibly leads somewhere.
    const rect = mapElement.current?.getBoundingClientRect();
    if (rect && (rect.top < 0 || rect.bottom > window.innerHeight)) mapElement.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    // Fly in with the camera tilted, then open the bubble once the map has arrived.
    const openBubble = () => {
      const popup = marker.getPopup();
      if (popup && !popup.isOpen()) marker.togglePopup();
    };
    const center = map.getCenter();
    if (Math.abs(center.lng - place.lon) < 1e-6 && Math.abs(center.lat - place.lat) < 1e-6 && map.getZoom() >= 17.4) {
      openBubble();
      return;
    }
    map.once("moveend", openBubble);
    map.flyTo({ center: [place.lon, place.lat], zoom: 17.5, ...CAMERA, duration: 1400, essential: true });
  };

  const copyAddress = () => {
    void navigator.clipboard?.writeText(project.location).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    });
  };

  const directionsUrl =
    point.status === "ready"
      ? `https://www.google.com/maps/dir/?api=1&destination=${point.value.lat},${point.value.lon}`
      : `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(project.location)}`;

  const countBy = (category: PlaceCategory) =>
    places.status === "ready" ? places.value.filter((place) => place.category === category).length : 0;

  return (
    <section className="location-live">
      <div className="location-live__map" dir="ltr">
        {point.status === "loading" && <div className="location-live__state">{t("map.loading")}</div>}
        {(point.status === "failed" || mapFailed) && <div className="location-live__state">{t("map.failed")}</div>}
        <div ref={mapElement} className="location-live__canvas" />
      </div>

      <aside className="location-live__panel">
        <div className="location-live__address">
          <span className="eyebrow">{t("overview.address")}</span>
          <strong dir="auto">{project.location}</strong>
          <div className="action-row">
            <a className="mini-button" href={directionsUrl} target="_blank" rel="noreferrer">
              <Navigation size={15} />
              {t("map.navigate")}
            </a>
            <button className="mini-button" type="button" onClick={copyAddress}>
              <Copy size={15} />
              {copied ? t("common.copied") : t("map.copyAddress")}
            </button>
          </div>
        </div>

        {project.locationDescription && (
          <div className="location-live__about">
            <span className="eyebrow">{project.neighborhood || t("location.aboutArea")}</span>
            <p dir="auto">{project.locationDescription}</p>
          </div>
        )}

        <div className="location-live__heading">
          <h2>{t("map.nearby")}</h2>
          <span>{t("map.radius")}</span>
        </div>

        <div className="poi-filters" role="group" aria-label={t("map.nearby")}>
          {PLACE_CATEGORIES.map((category) => {
            const { color, icon: Icon } = CATEGORY_STYLE[category];
            const active = enabled.has(category);
            return (
              <button
                key={category}
                type="button"
                className={active ? "poi-filter active" : "poi-filter"}
                aria-pressed={active}
                onClick={() => toggleCategory(category)}
                style={{ ["--poi-color" as string]: color }}
              >
                <Icon size={15} />
                {t(`poi.${category}`)}
                {places.status === "ready" && <small>{countBy(category)}</small>}
              </button>
            );
          })}
        </div>

        <div className="poi-list">
          {places.status === "loading" && point.status !== "failed" && <p className="poi-list__state">{t("map.poisLoading")}</p>}
          {places.status === "failed" && <p className="poi-list__state">{t("map.poisFailed")}</p>}
          {places.status === "ready" && visiblePlaces.length === 0 && <p className="poi-list__state">{t("map.noPois")}</p>}
          {PLACE_CATEGORIES.filter((category) => enabled.has(category)).map((category) => {
            const items = visiblePlaces.filter((place) => place.category === category);
            if (items.length === 0) return null;
            const { color, icon: Icon } = CATEGORY_STYLE[category];
            return (
              <section key={category} className="poi-group">
                <h3 style={{ color }}>
                  <Icon size={16} />
                  {t(`poi.${category}`)}
                </h3>
                <ul>
                  {items.map((place) => (
                    <li key={place.id}>
                      <button type="button" className={place.id === activeId ? "active" : undefined} aria-pressed={place.id === activeId} onClick={() => focusPlace(place)}>
                        <span dir="auto">{place.name}</span>
                        <small>{t("map.walk", { min: place.walkMinutes })}</small>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      </aside>
    </section>
  );
}

