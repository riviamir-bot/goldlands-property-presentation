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
  {
    // HaTavor 33, apartment 17 (penthouse)
    plan: "dfd18cc3-4f7b-4fb8-9a08-26239f4d372a",
    cameras: [
      { render: "31c7ea53-9b6a-4300-8a7f-59fe0dd07435", label: "סלון", x: 0.4017, y: 0.8003, angle: 0 },
      { render: "1943df37-fb82-4e41-acf9-550cc566708f", label: "חדר שינה הורים", x: 0.4404, y: 0.5338, angle: -8 },
      { render: "2fb81344-96f0-4779-a5ec-40a9e4af6a29", label: "מטבח", x: 0.1191, y: 0.7532, angle: 0 },
      { render: "772987c0-b57d-4247-9d26-f4b40d9cb244", label: "מרפסת", x: 0.7729, y: 0.6827, angle: 180 },
      { render: "0b01eb3b-51e1-4738-a829-96c90f736e0d", label: "חדר רחצה", x: 0.3684, y: 0.5071, angle: -90 },
      { render: "b6828a86-ac07-46dc-b311-4f4929090b7d", label: "מרפסת", x: 0.6676, y: 0.3692, angle: 90 },
    ],
  },
  {
    // Bograshov 13, apartment 13
    plan: "09df1e36-a206-49f8-be00-afdf4c29e7f0",
    cameras: [
      { render: "7836e882-c144-4c1e-bd08-814d4598c2ce", label: "סלון", x: 0.2913, y: 0.7194, angle: 0 },
      { render: "14471428-62e7-4c9c-9645-5bb5d48757b0", label: "מרפסת", x: 0.1901, y: 0.8489, angle: -90 },
      { render: "99b5a5f1-8733-4a50-983f-13c987741cd4", label: "מרפסת", x: 0.1739, y: 0.7194, angle: 0 },
      { render: "7a5699fb-27e0-47d2-9028-ee3ddbf273e5", label: "סלון", x: 0.4045, y: 0.7194, angle: 180 },
      { render: "5cd2c9c9-1517-439c-9d9b-794d4db0cbad", label: "חדר שינה", x: 0.7160, y: 0.4317, angle: 0 },
    ],
  },
  {
    // Bograshov 30, apartment 9
    plan: "e0cfc6c1-3f87-4916-b25f-f6ffea8f648f",
    cameras: [
      { render: "f785601f-5a95-4207-973a-1e9bdb827a91", label: "חדר שינה הורים", x: 0.8010, y: 0.4317, angle: 90 },
      { render: "7b10f4cc-c54e-4e01-bc2e-66af774baa6a", label: "חדר שינה הורים", x: 0.8576, y: 0.6331, angle: 180 },
      { render: "30bee667-a79a-4a8c-83e7-549095fbfceb", label: "סלון", x: 0.3641, y: 0.1871, angle: 90 },
      { render: "cfdbf7ab-db19-4383-b243-f978939820c1", label: "פינת אוכל", x: 0.4531, y: 0.6763, angle: -90 },
      { render: "2f9cf677-6bae-4e86-8d2c-5a5ee9dfa4e9", label: "חדר רחצה", x: 0.6715, y: 0.2302, angle: -90 },
      { render: "84c77ad1-6a39-42d1-baaf-a19ae00517e3", label: "חדר רחצה", x: 0.1739, y: 0.8129, angle: 0 },
    ],
  },
  {
    // Ben Yehuda 59, apartment 26
    plan: "c027f5da-9c43-4dac-adea-66379cb4844d",
    cameras: [
      { render: "664761b2-2315-43de-ad7f-7f96a65f9875", label: "מרפסת", x: 0.7091, y: 0.4317, angle: 180 },
      { render: "99cee775-d0b4-46e1-adef-2ff789cef60f", label: "מטבח", x: 0.4111, y: 0.4892, angle: 0 },
      { render: "079fc19a-1d7c-410a-af24-7739dddcc432", label: "חדר שינה", x: 0.1542, y: 0.5180, angle: -120 },
    ],
  },
  {
    // Ben Yehuda 59, apartment 25
    plan: "30c11388-2a0a-490e-83e4-a84d9bfd8b98",
    cameras: [
      { render: "33c1fa55-d045-496c-a493-f92c04d40175", label: "סלון", x: 0.5427, y: 0.3540, angle: 0 },
      { render: "40ed1f83-13ab-4d74-8163-2cbca94ae0e1", label: "מטבח", x: 0.5838, y: 0.4576, angle: 90 },
      { render: "f9513448-efff-4f11-89e0-b2150137e6f5", label: "סלון", x: 0.6249, y: 0.5381, angle: -90 },
    ],
  },
  {
    // HaArava 11, apartment 27
    plan: "0c45c1af-1db9-4db1-a8d1-8cfe848bfebb",
    cameras: [
      { render: "ef9d6cb9-30e7-41af-9922-5465b9ffa7b1", label: "מטבח", x: 0.4800, y: 0.6800, angle: -100 },
    ],
  },
  {
    // HaTavor 33, apartment 13
    plan: "5fe3ac24-2328-40a6-b14b-5e95365925be",
    cameras: [
      { render: "f2ea7531-9e3f-40d7-9143-2146f55caac9", label: "חדר שינה", x: 0.2442, y: 0.5612, angle: -90 },
      { render: "11c329d5-686c-4bef-9af9-64e11bcd9cd5", label: "סלון", x: 0.7833, y: 0.5036, angle: 180 },
      { render: "75081a0f-568f-4806-9cec-95d4d1ed9698", label: "סלון", x: 0.5697, y: 0.3165, angle: 90 },
      { render: "cfecc2e6-3e83-48a0-ac39-56c8a9c4ac36", label: "חדר שינה", x: 0.3611, y: 0.4173, angle: 180 },
      { render: "ff54dbf5-4aa4-4bb0-9bcd-b4e3725ba0f6", label: "חדר רחצה", x: 0.2035, y: 0.6763, angle: 90 },
      { render: "f7b19f3e-b144-4c8f-86cf-9042c0cd7292", label: "כניסה", x: 0.4781, y: 0.7050, angle: -160 },
      { render: "cdf4a896-f001-4eb9-b2eb-513056851d73", label: "סלון", x: 0.4578, y: 0.4604, angle: 0 },
    ],
  },
  {
    // HaTavor 33, apartment 15
    plan: "dede4de0-50df-48b0-ac4d-d2bc96e489ae",
    cameras: [
      { render: "fbfb558a-e165-414b-a167-bce89b321fe2", label: "חדר שינה הורים", x: 0.3917, y: 0.7482, angle: 180 },
      { render: "dadd6c0e-5fc4-495c-9c78-a03f34ea5a31", label: "סלון", x: 0.5849, y: 0.4676, angle: 0 },
      { render: "a0566444-2116-40b3-b9da-6ef4206b969c", label: "מטבח", x: 0.5188, y: 0.4604, angle: 180 },
      { render: "bc07038a-9b6b-471b-b5ec-889bb44353e2", label: "מטבח", x: 0.3967, y: 0.4101, angle: 0 },
    ],
  },
  {
    // HaTavor 33, apartments 16-17
    plan: "0914bc02-09a4-4619-a64d-b3a3ccd7b345",
    cameras: [
      { render: "6b16644e-d8b3-4e0b-b4a5-3221045fc6d0", label: "סלון", x: 0.2442, y: 0.6835, angle: -85 },
      { render: "c66c6829-c169-4868-acbd-0079ea821ca3", label: "סלון", x: 0.3001, y: 0.6475, angle: 180 },
      { render: "e898fa5f-d42b-4cd1-8139-6e565fa4a52f", label: "מרפסת", x: 0.0916, y: 0.6475, angle: 0 },
      { render: "48065fc1-8c8a-479a-b5cd-0e0a66f57ffb", label: "חדר שינה", x: 0.7630, y: 0.6014, angle: -90 },
      { render: "a7889c2d-f731-4c85-85d3-6ac90b07e340", label: "חדר שינה הורים", x: 0.5493, y: 0.7554, angle: -45 },
      { render: "cf727a32-153a-4cfc-ae6d-db6e0b192b5a", label: "חדר רחצה", x: 0.7630, y: 0.7367, angle: 90 },
    ],
  },
  {
    // Arvei Nahal 28, apartment 16
    plan: "1473f538-d159-4563-962c-4dfaf96c0f33",
    cameras: [
      { render: "19403f26-948b-42af-ab8b-0a34f2a104b4", label: "מטבח", x: 0.3392, y: 0.4748, angle: -90 },
      { render: "464a83fd-ee16-4bb6-840f-8ec1ed543e69", label: "חדר שינה הורים", x: 0.7091, y: 0.4748, angle: 90 },
      { render: "71345116-5ea3-4f8b-9325-a198a228f74d", label: "סלון", x: 0.3443, y: 0.4245, angle: 90 },
      { render: "60fcb510-a42f-40b1-b516-0a2688a7b481", label: "חדר רחצה", x: 0.5242, y: 0.3338, angle: -90 },
      { render: "dfea7b05-e05a-4d6c-b307-92904757378f", label: "מרפסת", x: 0.0822, y: 0.5468, angle: 0 },
    ],
  },
];
