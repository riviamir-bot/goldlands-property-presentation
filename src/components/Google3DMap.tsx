import { useEffect, useRef, useState } from "react";

/** Trial: Google's photorealistic 3D map. Loads the Maps JS API only when this component is shown. */
const KEY = import.meta.env.VITE_GOOGLE_MAPS_KEY as string | undefined;
export const google3dAvailable = Boolean(KEY);

let loader: Promise<void> | null = null;
function loadMaps3d(): Promise<void> {
  if (loader) return loader;
  loader = new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(KEY ?? "")}&v=beta&libraries=maps3d&loading=async`;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("load"));
    document.head.appendChild(script);
  }).then(async () => {
    await (window as unknown as { google: { maps: { importLibrary(name: string): Promise<unknown> } } }).google.maps.importLibrary("maps3d");
  });
  loader.catch(() => {
    loader = null;
  });
  return loader;
}

export function Google3DMap({ lat, lon }: { lat: number; lon: number }) {
  const host = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");

  useEffect(() => {
    let cancelled = false;
    const node = host.current;
    loadMaps3d()
      .then(() => {
        if (cancelled || !node) return;
        node.innerHTML = "";
        const map = document.createElement("gmp-map-3d");
        map.setAttribute("mode", "hybrid");
        map.setAttribute("center", `${lat},${lon},60`);
        map.setAttribute("range", "700");
        map.setAttribute("tilt", "65");
        map.setAttribute("heading", "0");
        map.style.cssText = "width:100%;height:100%;display:block";
        node.appendChild(map);
        setState("ready");
      })
      .catch(() => !cancelled && setState("failed"));
    return () => {
      cancelled = true;
      if (node) node.innerHTML = "";
    };
  }, [lat, lon]);

  return (
    <div className="google3d">
      <div ref={host} className="google3d__host" />
      {state === "loading" && <div className="location-live__state">טוען מפת תלת-ממד…</div>}
      {state === "failed" && <div className="location-live__state">מפת התלת-ממד לא נטענה</div>}
    </div>
  );
}
