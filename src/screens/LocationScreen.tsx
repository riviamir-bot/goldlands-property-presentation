import { useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Bus, Copy, GraduationCap, HeartPulse, LocateFixed, Navigation, ShoppingCart, Star, Trees } from "lucide-react";
import { useI18n } from "../i18n/LanguageContext";
import { createLatinBaseLayer } from "../services/basemap";
import {
  fetchNearbyPlaces,
  geocodeAddress,
  PLACE_CATEGORIES,
  type LatLon,
  type NearbyPlace,
  type PlaceCategory,
} from "../services/geo";
import type { Project } from "../types";
import { escapeHtml } from "../utils/html";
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

function markerIcon(color: string, className = "") {
  return L.divIcon({
    className: `map-marker ${className}`,
    html: `<span style="background:${color}"></span>`,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
  });
}

const projectIcon = L.divIcon({
  className: "map-marker map-marker--project",
  html: "<span></span>",
  iconSize: [30, 30],
  iconAnchor: [15, 15],
});

export function LocationScreen({ project }: { project: Project }) {
  const { t, language } = useI18n();
  const mapElement = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const latinBaseRef = useRef<L.Layer | null>(null);
  const osmRef = useRef<L.TileLayer | null>(null);
  const markersRef = useRef(new Map<string, L.Marker>());
  const [panelOpen, setPanelOpen] = useState(() => typeof window === "undefined" || !window.matchMedia("(max-width: 760px)").matches);
  const [point, setPoint] = useState<LoadState<LatLon>>({ status: "loading" });
  const [places, setPlaces] = useState<LoadState<NearbyPlace[]>>({ status: "loading" });
  const [enabled, setEnabled] = useState<Set<PlaceCategory>>(() => new Set(PLACE_CATEGORIES));
  const [copied, setCopied] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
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
    setPlaces({ status: "loading" });
    fetchNearbyPlaces(point.value, controller.signal, language)
      .then((value) => setPlaces({ status: "ready", value }))
      .catch(() => {
        if (!controller.signal.aborted) setPlaces({ status: "failed" });
      });
    return () => controller.abort();
  }, [point, retry, language]);

  // English and French readers get a vector base map with Latin labels; Hebrew keeps the local-language tiles.
  const [mapReady, setMapReady] = useState(0);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || mapReady === 0) return undefined;
    let cancelled = false;
    const controller = new AbortController();
    if (latinBaseRef.current) {
      map.removeLayer(latinBaseRef.current);
      latinBaseRef.current = null;
    }
    if (language === "he") {
      if (osmRef.current && !map.hasLayer(osmRef.current)) osmRef.current.addTo(map);
      return undefined;
    }
    createLatinBaseLayer(language, controller.signal)
      .then((layer) => {
        if (cancelled || mapRef.current !== map) return;
        layer.addTo(map);
        latinBaseRef.current = layer;
        if (osmRef.current) map.removeLayer(osmRef.current);
      })
      .catch(() => {
        // Keep the OpenStreetMap tiles if the vector map cannot load.
        if (!cancelled && osmRef.current && !map.hasLayer(osmRef.current)) osmRef.current.addTo(map);
      });
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [language, mapReady]);

  // Create the map once the project is located.
  useEffect(() => {
    if (point.status !== "ready" || !mapElement.current) return undefined;
    const map = L.map(mapElement.current, { zoomControl: true, scrollWheelZoom: true }).setView([point.value.lat, point.value.lon], 16);
    osmRef.current = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      // The site sends no referrer by default; OpenStreetMap blocks tile requests without one.
      // "origin" shares only the site address, never the client link path.
      referrerPolicy: "origin",
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>',
    }).addTo(map);
    setMapReady((count) => count + 1);
    L.marker([point.value.lat, point.value.lon], { icon: projectIcon, zIndexOffset: 1000 })
      .addTo(map)
      .bindTooltip(escapeHtml(project.name), { permanent: true, direction: "top", offset: [0, -16], className: "map-project-label" });
    L.circle([point.value.lat, point.value.lon], { radius: 1000, color: "#d6b25e", weight: 1, opacity: 0.5, fillOpacity: 0.03 }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    // The container may still be settling its size inside the layout.
    const resize = window.setTimeout(() => map.invalidateSize(), 150);
    return () => {
      window.clearTimeout(resize);
      map.remove();
      mapRef.current = null;
      osmRef.current = null;
      latinBaseRef.current = null;
      layerRef.current = null;
      markersRef.current.clear();
    };
  }, [point, project.name]);

  const visiblePlaces = useMemo(
    () => (places.status === "ready" ? places.value.filter((place) => enabled.has(place.category)) : []),
    [enabled, places],
  );

  useEffect(() => {
    const layer = layerRef.current;
    if (!layer) return;
    layer.clearLayers();
    markersRef.current.clear();
    for (const place of visiblePlaces) {
      const marker = L.marker([place.lat, place.lon], { icon: markerIcon(CATEGORY_STYLE[place.category].color), title: place.name })
        .bindPopup(placePopupHtml(place, t), { className: "map-place-popup", autoPanPadding: [24, 24] });
      marker.on("click", () => setActiveId(place.id));
      marker.on("popupclose", () => setActiveId((current) => (current === place.id ? null : current)));
      marker.addTo(layer);
      markersRef.current.set(place.id, marker);
    }
  }, [t, visiblePlaces, point]);

  // The chosen place stands out on the map.
  useEffect(() => {
    markersRef.current.forEach((marker, id) => marker.getElement()?.classList.toggle("map-marker--active", id === activeId));
  }, [activeId, visiblePlaces, t, point]);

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
    const target = L.latLng(place.lat, place.lon);
    // A map that was laid out while hidden or resized keeps a stale size and ignores movement.
    map.invalidateSize();
    const open = () => {
      if (!marker.isPopupOpen()) marker.openPopup();
    };
    if (map.distance(map.getCenter(), target) < 2 && map.getZoom() >= 17) {
      open();
      return;
    }
    // Open the bubble once the map has arrived, so it is not closed or misplaced by the movement.
    // The timer covers a movement that is cut short or never reports its end.
    let opened = false;
    const openOnce = () => {
      if (opened) return;
      opened = true;
      open();
    };
    map.once("moveend", openOnce);
    window.setTimeout(openOnce, 900);
    map.flyTo(target, 17, { duration: 0.6 });
  };

  // Back to the project: close any open bubble, clear the selected place and fly to the project point.
  const backToProject = () => {
    const map = mapRef.current;
    if (point.status !== "ready") return;
    setActiveId(null);
    if (!map) return;
    map.closePopup();
    map.invalidateSize();
    const rect = mapElement.current?.getBoundingClientRect();
    if (rect && (rect.top < 0 || rect.bottom > window.innerHeight)) mapElement.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    map.flyTo([point.value.lat, point.value.lon], 16, { duration: 0.6 });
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
        {point.status === "failed" && <div className="location-live__state">{t("map.failed")}</div>}
        <div ref={mapElement} className="location-live__canvas" />
        {point.status === "ready" && (
          <button type="button" className="location-live__home" onClick={backToProject} dir="auto">
            <LocateFixed size={15} />
            {t("map.backToProject")}
          </button>
        )}
      </div>

      <aside className={panelOpen ? "location-live__panel" : "location-live__panel is-collapsed"}>
        <button type="button" className="location-live__toggle" aria-expanded={panelOpen} onClick={() => setPanelOpen((value) => !value)}>
          {t("gv.v3.areaDetails")}
        </button>
        <div className="location-live__address">
          <span className="eyebrow">{t("overview.address")}</span>
          <strong dir="auto">{project.location}</strong>
          <div className="action-row">
            <button className="mini-button" type="button" onClick={backToProject} disabled={point.status !== "ready"}>
              <LocateFixed size={15} />
              {t("map.backToProject")}
            </button>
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
          {places.status === "failed" && (
            <p className="poi-list__state">
              {t("map.poisFailed")}{" "}
              <button type="button" className="poi-list__retry" onClick={() => setRetry((value) => value + 1)}>
                {t("map.retry")}
              </button>
            </p>
          )}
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
        <p className="poi-credit">
          {t("map.placesCredit")}{" "}
          <a href="https://www.geoapify.com/" target="_blank" rel="noreferrer">Geoapify</a> · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>
        </p>
      </aside>
    </section>
  );
}

