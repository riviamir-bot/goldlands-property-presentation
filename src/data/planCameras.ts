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
  {
    // Kaplinsky 12, apartment 25 (penthouse)
    plan: "0569a540-ec22-411e-8860-a9578ddcace7",
    cameras: [
      { render: "5ca3ded6-7bc1-434c-b414-969dd9d76765", label: "סלון", x: 0.3063, y: 0.5276, angle: 0 },
      { render: "8fa3464f-baef-41d5-813e-0c710b29b3bd", label: "סלון", x: 0.5582, y: 0.6323, angle: -142 },
      { render: "f65d3925-f129-43ea-8baf-81a10e8f2192", label: "מרפסת", x: 0.5312, y: 0.397, angle: 31 },
      { render: "2bca6203-d713-4db5-9590-f18bf0de14f3", label: "מרפסת", x: 0.917, y: 0.7152, angle: -153 },
      { render: "8ae449e6-2057-4273-b070-c63c18be29b9", label: "חדר שינה הורים", x: 0.2781, y: 0.6608, angle: 180 },
      { render: "8115f66f-531a-464b-a9bf-0a44e2af4ec4", label: "חדר שינה הורים", x: 0.1209, y: 0.7404, angle: -15 },
      { render: "7af76190-5660-460c-9fd0-8208f01cd238", label: "חדר רחצה", x: 0.3152, y: 0.6943, angle: 14 },
      { render: "422633a6-7c8d-45de-a06e-e278fe9bc23f", label: "חדר שינה", x: 0.2048, y: 0.397, angle: -12 },
      { render: "1ac36451-297f-4110-abd4-8dae2a8432f0", label: "חדר שינה", x: 0.1008, y: 0.4556, angle: 180 },
      { render: "65c06d1e-e1a9-4c55-b5e3-af59ac7edcbd", label: "חדר רחצה", x: 0.1576, y: 0.4447, angle: -90 },
    ],
  },
];
