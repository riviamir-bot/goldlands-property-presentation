import { PLAN_CAMERAS, type PlanCameraSet } from "../data/planCameras";

export interface PlanCamera {
  /** The rendering this camera opens. */
  src: string;
  /** Space name as stored (Hebrew). */
  label: string;
  x: number;
  y: number;
  angle: number;
}

/** The camera points of a plan, only for renderings that are actually shown for the apartment. */
export function planCameras(planUrl: string | undefined, renderSrcs: string[], sets: PlanCameraSet[] = PLAN_CAMERAS): PlanCamera[] {
  if (!planUrl) return [];
  const set = sets.find((item) => planUrl.includes(item.plan));
  if (!set) return [];
  return set.cameras.flatMap(({ render, label, x, y, angle }) => {
    const src = renderSrcs.find((url) => url.includes(render));
    return src ? [{ src, label, x, y, angle }] : [];
  });
}

/** Where the hover preview goes, so it covers neither the camera's view direction nor leaves the plan. */
export function previewSide(camera: Pick<PlanCamera, "y" | "angle">): "below" | "above" | "beside" | "low" {
  const looksDown = Math.sin((camera.angle * Math.PI) / 180) > 0.5;
  if (!looksDown) return camera.y > 0.58 ? "low" : "below";
  return camera.y > 0.45 ? "above" : "beside";
}
