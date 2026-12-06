import type { useI18n } from "../i18n/LanguageContext";
import type { Apartment } from "../types";

type Translate = ReturnType<typeof useI18n>["t"];

/** Garden apartment, penthouse or duplex. Regular apartments have none. */
export function apartmentTypeLabel(t: Translate, apartment: Pick<Apartment, "apartmentType">): string {
  const type = apartment.apartmentType;
  return type === "garden" || type === "penthouse" || type === "duplex" ? t(`apartment.type.${type}`) : "";
}

const present = (value: number) => Number.isFinite(value) && value > 0;

/** "Apartment 12 · 4 rooms · Floor 3": what a client needs to tell apartments apart. Missing details are left out. */
export function apartmentTitle(t: Translate, apartment: Pick<Apartment, "number" | "rooms" | "floor" | "apartmentType">): string {
  return [
    apartmentTypeLabel(t, apartment),
    t("apartment.title", { n: apartment.number || "—" }),
    present(apartment.rooms) ? `${apartment.rooms} ${t("field.rooms")}` : "",
    present(apartment.floor) ? `${t("field.floor")} ${apartment.floor}` : "",
  ]
    .filter(Boolean)
    .join(" · ");
}
