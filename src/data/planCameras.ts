/**
 * Camera points on an apartment plan. Each point opens the rendering taken from there.
 *
 * `plan` and `render` are the unique ids that start the stored file names in the marketing system.
 * When a plan is replaced its points disappear, and when a rendering is replaced or deleted its point
 * disappears, so a point never opens the wrong picture or stands in the wrong place.
 */
export interface PlanCameraPoint {
  render: string;
  /** Space name in Hebrew; translated for display (see content-terms). */
  label: string;
  /** Position on the plan, 0-1 from its left and top edges. */
  x: number;
  y: number;
  /** Viewing direction in degrees: 0 points right, 90 down, -90 up. */
  angle: number;
}

export interface PlanCameraSet {
  plan: string;
  cameras: PlanCameraPoint[];
}

export const PLAN_CAMERAS: PlanCameraSet[] = [
  {
    // HaTavor 33, apartment 16 (penthouse)
    plan: "843d6d38-aa57-44d1-bd40-de2bb4ae5fb9",
    cameras: [
      { render: "34aeb883-0e4c-467a-b861-89cb87ced0b4", label: "סלון", x: 0.2479, y: 0.6496, angle: -28 },
      { render: "c4a6aa00-bd34-4ece-a7ec-d45d3f3a18fd", label: "מטבח", x: 0.3779, y: 0.3504, angle: 76 },
      { render: "6b85b184-b551-44af-ae51-7dd03690b8f6", label: "פינת אוכל", x: 0.5139, y: 0.4376, angle: -81 },
      { render: "5c52a93a-2938-46ff-8a51-4b251cb85e62", label: "מרפסת", x: 0.1542, y: 0.7051, angle: -47 },
      { render: "6026ec6f-5a38-4184-b425-47fa90dd0cad", label: "מרפסת", x: 0.1935, y: 0.4701, angle: 3 },
      { render: "55d596b2-c90a-4dea-9a01-0fc391f7299e", label: "חדר שינה הורים", x: 0.6651, y: 0.4803, angle: -77 },
      { render: "1f3e7e4c-cda4-45be-9e8d-3727ff773da2", label: "חדר שינה", x: 0.7787, y: 0.4291, angle: -62 },
      { render: "a852bce4-9a79-4160-ae87-7e74b7f2f1ac", label: "חדר רחצה", x: 0.8416, y: 0.5333, angle: -13 },
      { render: "c35e9f54-d55f-4be6-8d89-ebe0ad0614b7", label: "שירותי אורחים", x: 0.5865, y: 0.7111, angle: 78 },
    ],
  },
];
