import { useEffect, useMemo, useRef, useState } from "react";
import type { Apartment } from "../types";
import { useI18n } from "../i18n/LanguageContext";

/** Models live in /public/models. A project gets the 3D building when its name matches. */
const MODELS: { match: RegExp; url: string }[] = [{ match: /ערבי נחל|arvei nahal/i, url: "/models/arvei-nahal-28.glb" }];
export function building3dUrl(projectName: string): string | null {
  return MODELS.find((model) => model.match.test(projectName))?.url ?? null;
}

type Props = {
  url: string;
  apartments: Apartment[];
  onOpenApartment: (id: string) => void;
};

const GOLD = 0xe3c27a;

/** Floors of the model: floor_0 is the ground floor, penthouse and roof sit on top. */
function nodeFloor(name: string): number | "penthouse" | null {
  const m = /^floor_(\d+)$/.exec(name);
  if (m) return Number(m[1]);
  return name === "penthouse" ? "penthouse" : null;
}

function floorOfApartment(apartment: Apartment): number | "penthouse" {
  if (apartment.apartmentType === "penthouse") return "penthouse";
  return Number.isFinite(apartment.floor) && apartment.floor > 0 ? apartment.floor : 0;
}

export function Building3D({ url, apartments, onOpenApartment }: Props) {
  const { t, dir } = useI18n();
  const host = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState<number | "penthouse" | null>(null);
  const [hovered, setHovered] = useState<number | "penthouse" | null>(null);
  const [activeApt, setActiveApt] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const api = useRef<{ apts: (floor: number | "penthouse" | null, active: string | null) => void; focus: (floor: number | "penthouse" | null) => void; enter: (done: () => void) => void; hover: (floor: number | "penthouse" | null) => void } | null>(null);
  const pick = useRef<(floor: number | "penthouse" | null) => void>(() => undefined);
  const hoverRef = useRef<(floor: number | "penthouse" | null) => void>(() => undefined);
  const pickApt = useRef<(tag: string) => void>(() => undefined);
  pick.current = setSelected;
  hoverRef.current = setHovered;

  const byFloor = useMemo(() => {
    const map = new Map<number | "penthouse", Apartment[]>();
    for (const apartment of apartments) {
      const key = floorOfApartment(apartment);
      map.set(key, [...(map.get(key) ?? []), apartment]);
    }
    return map;
  }, [apartments]);

  const floors = useMemo(() => {
    const numbers = [...byFloor.keys()].filter((key): key is number => typeof key === "number").sort((a, b) => b - a);
    return byFloor.has("penthouse") ? (["penthouse", ...numbers] as (number | "penthouse")[]) : numbers;
  }, [byFloor]);

  useEffect(() => {
    let disposed = false;
    let cleanup = () => undefined as void;
    (async () => {
      const [THREE, { GLTFLoader }, { OrbitControls }] = await Promise.all([
        import("three"),
        import("three/examples/jsm/loaders/GLTFLoader.js"),
        import("three/examples/jsm/controls/OrbitControls.js"),
      ]);
      const el = host.current;
      if (!el || disposed) return;
      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      el.appendChild(renderer.domElement);
      renderer.domElement.style.display = "block";
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 400);
      scene.add(new THREE.HemisphereLight(0xffffff, 0x2a2a30, 1.7));
      const sun = new THREE.DirectionalLight(0xffffff, 2.0);
      sun.position.set(14, 30, 18);
      scene.add(sun);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.enablePan = false;
      controls.minPolarAngle = 0.35;
      controls.maxPolarAngle = 1.5;
      controls.minDistance = 18;
      controls.maxDistance = 110;

      const targetLook = new THREE.Vector3(0, 13, 0);
      const wantLook = targetLook.clone();
      let wantPolar: number | null = null;
      let wantDistance = 78;
      let distance = 78;
      camera.position.set(34, 22, 48);
      controls.target.copy(targetLook);

      const aptMeshes = new Map<string, import("three").Mesh>();
      const floorMeshes = new Map<number | "penthouse", import("three").Mesh>();
      const mats = new Map<import("three").Mesh, import("three").Material[]>();
      let current: number | "penthouse" | null = null;
      let hover: number | "penthouse" | null = null;

      const paint = () => {
        floorMeshes.forEach((mesh, key) => {
          const list = mats.get(mesh) ?? [];
          const isSel = current === key;
          const isHover = hover === key && current === null;
          // Above the chosen floor the building disappears, so the floor and its apartments are seen from above.
          const above = current !== null && (key === "penthouse" ? current !== "penthouse" : current !== "penthouse" && key > current);
          const dim = current !== null && !isSel && !above;
          mesh.visible = !above;
          list.forEach((material) => {
            const m = material as import("three").MeshStandardMaterial;
            if (m.transparent !== dim) m.needsUpdate = true;
            m.transparent = dim;
            m.depthWrite = !dim;
            m.opacity = dim ? 0.28 : 1;
            m.emissive?.setHex(isSel ? 0x5a4513 : isHover ? 0x4a3910 : 0x000000);
          });
        });
        const roof = scene.getObjectByName("roof");
        if (roof) roof.visible = current === null;
      };

      const loader = new GLTFLoader();
      loader.load(
        url,
        (gltf) => {
          if (disposed) return;
          gltf.scene.traverse((node) => {
            const floor = nodeFloor(node.name);
            const mesh = node as import("three").Mesh;
            if (mesh.isMesh) {
              const original = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) as import("three").MeshStandardMaterial[];
              const cloned = original.map((material) => {
                const copy = material.clone();
                copy.roughness = 0.65;
                copy.metalness = 0.05;
                return copy;
              });
              mesh.material = Array.isArray(mesh.material) ? cloned : cloned[0];
              mats.set(mesh, cloned);
              if (floor !== null) floorMeshes.set(floor, mesh);
              const apt = /^apt_(\w+?)_([NS])$/.exec(node.name);
              if (apt) {
                aptMeshes.set(`${apt[1]}_${apt[2]}`, mesh);
                mesh.visible = false;
                cloned.forEach((material) => {
                  material.transparent = true;
                  material.opacity = 0.5;
                  material.depthWrite = false;
                });
              }
            }
          });
          scene.add(gltf.scene);
          const box = new THREE.Box3().setFromObject(gltf.scene);
          const height = box.max.y;
          targetLook.set(0, height * 0.45, 0);
          wantLook.copy(targetLook);
          controls.target.copy(targetLook);
          paint();
          setReady(true);
        },
        undefined,
        () => !disposed && setFailed(true),
      );

      const ray = new THREE.Raycaster();
      const pointer = new THREE.Vector2();
      const floorAt = (event: PointerEvent | MouseEvent): number | "penthouse" | null => {
        const rect = renderer.domElement.getBoundingClientRect();
        pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
        ray.setFromCamera(pointer, camera);
        if (current !== null) {
          const aptHit = ray.intersectObjects([...aptMeshes.values()].filter((mesh) => mesh.visible), false)[0];
          if (aptHit) {
            for (const [key, mesh] of aptMeshes) if (mesh === aptHit.object) pickApt.current(key.split("_")[1]);
          }
          return null;
        }
        const visible = [...floorMeshes.values()].filter((mesh) => mesh.visible);
        const hit = ray.intersectObjects(visible, false)[0];
        if (!hit) return null;
        for (const [key, mesh] of floorMeshes) if (mesh === hit.object) return key;
        return null;
      };
      let down = { x: 0, y: 0 };
      const onDown = (event: PointerEvent) => (down = { x: event.clientX, y: event.clientY });
      const onUp = (event: PointerEvent) => {
        if (Math.hypot(event.clientX - down.x, event.clientY - down.y) > 6) return; // a drag, not a click
        const floor = floorAt(event);
        if (floor !== null) pick.current(floor);
      };
      const onMove = (event: PointerEvent) => {
        if (event.buttons) return;
        const floor = current === null ? floorAt(event) : null;
        renderer.domElement.style.cursor = floor !== null ? "pointer" : "grab";
        if (floor !== hover) hoverRef.current(floor);
      };
      renderer.domElement.addEventListener("pointerdown", onDown);
      renderer.domElement.addEventListener("pointerup", onUp);
      renderer.domElement.addEventListener("pointermove", onMove);

      const setApts = (floor: number | "penthouse" | null, active: string | null) => {
        aptMeshes.forEach((mesh, key) => {
          const [f, tag] = key.split("_");
          mesh.visible = floor !== null && String(floor) === f;
          (mesh.material as import("three").MeshStandardMaterial).opacity = active === tag ? 0.95 : 0.4;
          (mesh.material as import("three").MeshStandardMaterial).emissive.setHex(active === tag ? 0x8a6a1c : 0x2a2008);
        });
      };
      const floorHeight = 3.3;
      const heightOf = (floor: number | "penthouse") => (floor === "penthouse" ? 8 * floorHeight + 1.8 : floor * floorHeight + floorHeight / 2);
      let enterDone: (() => void) | null = null;
      let enterT = 0;
      api.current = {
        apts: setApts,
        focus: (floor) => {
          current = floor;
          if (floor === null) {
            wantLook.copy(targetLook);
            wantDistance = 78;
            wantPolar = null;
          } else {
            wantLook.set(0, heightOf(floor), 0);
            wantDistance = 34;
            wantPolar = 0.7;
          }
          paint();
        },
        hover: (floor) => {
          hover = floor;
          paint();
        },
        enter: (done) => {
          enterDone = done;
          enterT = 0;
          wantDistance = 8;
        },
      };

      const resize = () => {
        const w = el.clientWidth || 1;
        const h = el.clientHeight || 1;
        renderer.setSize(w, h, false);
        renderer.domElement.style.width = "100%";
        renderer.domElement.style.height = "100%";
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      };
      const observer = new ResizeObserver(resize);
      observer.observe(el);
      resize();

      let raf = 0;
      const tick = () => {
        raf = requestAnimationFrame(tick);
        controls.target.lerp(wantLook, 0.08);
        const offset = camera.position.clone().sub(controls.target);
        distance += (wantDistance - distance) * (enterDone ? 0.07 : 0.08);
        if (wantPolar !== null) {
          const sph = new THREE.Spherical().setFromVector3(offset);
          sph.phi += (wantPolar - sph.phi) * 0.1;
          offset.setFromSpherical(sph);
        }
        offset.setLength(distance);
        camera.position.copy(controls.target).add(offset);
        controls.minDistance = enterDone ? 4 : 18;
        controls.update();
        if (enterDone) {
          enterT += 1;
          if (enterT > 36) {
            const done = enterDone;
            enterDone = null;
            done();
          }
        }
        renderer.render(scene, camera);
      };
      tick();

      cleanup = () => {
        cancelAnimationFrame(raf);
        observer.disconnect();
        renderer.domElement.removeEventListener("pointerdown", onDown);
        renderer.domElement.removeEventListener("pointerup", onUp);
        renderer.domElement.removeEventListener("pointermove", onMove);
        controls.dispose();
        scene.traverse((node) => {
          const mesh = node as import("three").Mesh;
          if (mesh.isMesh) {
            mesh.geometry.dispose();
            (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).forEach((material) => material.dispose());
          }
        });
        renderer.dispose();
        renderer.domElement.remove();
        api.current = null;
      };
    })().catch(() => !disposed && setFailed(true));
    return () => {
      disposed = true;
      cleanup();
    };
  }, [url]);

  useEffect(() => api.current?.focus(selected), [selected, ready]);
  useEffect(() => api.current?.hover(hovered), [hovered, ready]);

  /** In the model each floor has a south and a north apartment; the lower number is taken as the south one. */
  const TAGS = ["S", "N"];
  const activeTag = (() => {
    const index = list0(activeApt);
    return index >= 0 ? TAGS[index] ?? null : null;
  })();
  function list0(id: string | null) {
    if (!id || selected === null) return -1;
    return [...(byFloor.get(selected) ?? [])].sort((a, b) => String(a.number).localeCompare(String(b.number), undefined, { numeric: true })).findIndex((apartment) => apartment.id === id);
  }
  pickApt.current = (tag) => {
    if (selected === null) return;
    const sorted = [...(byFloor.get(selected) ?? [])].sort((a, b) => String(a.number).localeCompare(String(b.number), undefined, { numeric: true }));
    const apartment = sorted[TAGS.indexOf(tag)];
    if (apartment) api.current?.enter(() => onOpenApartment(apartment.id));
  };
  useEffect(() => api.current?.apts(selected, activeTag), [selected, activeTag, ready]);

  const label = (floor: number | "penthouse") => (floor === "penthouse" ? t("gv.v3.penthouse") : floor === 0 ? t("gv.v3.groundFloor") : t("gv.v3.floorN", { n: floor }));
  const list = selected === null ? [] : [...(byFloor.get(selected) ?? [])].sort((a, b) => String(a.number).localeCompare(String(b.number), undefined, { numeric: true }));

  return (
    <div className="gv3-b3d" dir={dir}>
      <div className="gv3-b3d__stage" ref={host} />
      {!ready && !failed && <p className="gv3-b3d__note">{t("gv.v3.loading3d")}</p>}
      {failed && <p className="gv3-b3d__note">{t("gv.v3.model3dFailed")}</p>}
      <aside className="gv3-b3d__side">
        <h2>{selected === null ? t("gv.v3.pickFloor") : label(selected)}</h2>
        {selected === null ? (
          <ul className="gv3-b3d__floors">
            {floors.map((floor) => (
              <li key={String(floor)}>
                <button type="button" onClick={() => setSelected(floor)} onMouseEnter={() => setHovered(floor)} onMouseLeave={() => setHovered(null)}>
                  <span>{label(floor)}</span>
                  <small>{t("gv.v3.apartmentsCount", { n: byFloor.get(floor)?.length ?? 0 })}</small>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <>
            <button type="button" className="gv3-b3d__back" onClick={() => setSelected(null)}>
              {t("gv.v3.wholeBuilding")}
            </button>
            <ul className="gv3-b3d__apts">
              {list.length === 0 && <li className="gv3-b3d__empty">{t("gv.v3.noApartmentsOnFloor")}</li>}
              {list.map((apartment) => (
                <li key={apartment.id}>
                  <button type="button" className={`is-${apartment.status}`} onMouseEnter={() => setActiveApt(apartment.id)} onMouseLeave={() => setActiveApt(null)} onFocus={() => setActiveApt(apartment.id)} onBlur={() => setActiveApt(null)} onClick={() => api.current?.enter(() => onOpenApartment(apartment.id))}>
                    <b>{t("gv.v3.aptN", { n: apartment.number })}</b>
                    <span>
                      {apartment.rooms} {t("gv.v3.rooms")} · {apartment.apartmentArea} {t("gv.v3.sqm")}
                    </span>
                    <em>{t("gv.v3.enterApartment")}</em>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </aside>
    </div>
  );
}
