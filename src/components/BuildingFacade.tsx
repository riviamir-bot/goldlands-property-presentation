import type { Apartment } from "../types";

export interface FacadeFloor {
  key: string;
  label: string;
  total: number;
  available: number;
}

/** A simple picture of the building: one band per floor, a lit window for each apartment still available. Tapping a floor jumps to its row. */
export function BuildingFacade({ floors, hint, onPick }: { floors: FacadeFloor[]; hint: string; onPick: (key: string) => void }) {
  if (floors.length < 2) return null;
  const top = [...floors].reverse(); // highest floor at the top, like the building
  return (
    <div className="gv-facade-wrap">
      <div className="gv-facade" role="group" aria-label={hint}>
        {top.map((floor, index) => (
          <button
            key={floor.key}
            type="button"
            className="gv-facade__floor"
            style={{ ["--n" as string]: top.length - 1 - index }}
            onClick={() => onPick(floor.key)}
          >
            <b>{floor.label}</b>
            <span className="gv-facade__windows" aria-hidden="true">
              {Array.from({ length: floor.total }, (_, i) => (
                <i key={i} className={i < floor.available ? "" : "is-off"} />
              ))}
            </span>
            <span>{floor.available}/{floor.total}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function facadeCounts(apartments: Apartment[]) {
  const total = apartments.length;
  const available = apartments.filter((a) => a.status === "available").length;
  return { total, available };
}
