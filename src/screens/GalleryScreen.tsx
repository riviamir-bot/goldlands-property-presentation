import { useEffect, useMemo, useState } from "react";
import { MediaViewer } from "../components/MediaViewer";
import { useI18n } from "../i18n/LanguageContext";
import { translateCaption } from "../i18n/content-terms";
import type { Apartment, GalleryCategory, Project } from "../types";
import { buildGalleryGroups } from "../utils/gallery-groups";
import { planApartmentForCaption } from "../utils/render-plan";

interface GalleryScreenProps {
  project: Project;
  /** The project's apartments: a whole-apartment rendering can be compared with its apartment's plan. */
  apartments?: Apartment[];
}

const categories: GalleryCategory[] = ["exterior", "interior", "lobby", "surroundings"];
const ALL_GROUP = "all";

export function GalleryScreen({ project, apartments }: GalleryScreenProps) {
  const { t, language } = useI18n();
  const allImages = useMemo(() => categories.flatMap((category) => project.gallery[category]), [project.gallery]);
  const wholeImages = useMemo(() => new Set(project.wholeRenders), [project.wholeRenders]);
  const { groups, defaultGroup } = useMemo(() => {
    const groups = buildGalleryGroups(allImages, project.galleryCaptions, project.renderGroups);
    const wholeGroup = groups.find((group) =>
      group.images.length === wholeImages.size && group.images.every((image) => wholeImages.has(image)),
    );
    return wholeGroup
      ? { groups: [wholeGroup, ...groups.filter((group) => group !== wholeGroup)], defaultGroup: wholeGroup.key }
      : { groups, defaultGroup: ALL_GROUP };
  }, [allImages, project.galleryCaptions, project.renderGroups, wholeImages]);
  const [selectedGroup, setSelectedGroup] = useState(defaultGroup);
  const images = useMemo(() => {
    if (selectedGroup === ALL_GROUP) return allImages;
    const group = groups.find((item) => item.key === selectedGroup);
    return group?.images ?? allImages;
  }, [allImages, groups, selectedGroup]);
  const items = useMemo(
    () =>
      images.map((src) => ({
        src,
        caption: project.galleryCaptions?.[src] ?? "",
        comparePlan: !project.wholeRenders || wholeImages.has(src) ? planApartmentForCaption(project.galleryCaptions?.[src], apartments) : null,
      })),
    [apartments, images, project.galleryCaptions, project.wholeRenders, wholeImages],
  );

  useEffect(() => {
    setSelectedGroup(defaultGroup);
  }, [defaultGroup, project.id]);

  if (images.length === 0) {
    return (
      <div className="empty-state gallery-empty-state">
        <h2>{t("gallery.empty")}</h2>
      </div>
    );
  }

  const header =
    groups.length > 1 ? (
      <div className="gallery-groups" role="group" aria-label={t("gallery.byApartment")}>
        <button
          type="button"
          className={selectedGroup === ALL_GROUP ? "gallery-group active" : "gallery-group"}
          aria-pressed={selectedGroup === ALL_GROUP}
          onClick={() => setSelectedGroup(ALL_GROUP)}
        >
          {t("gallery.allRenders")} <span className="gallery-group__count">{allImages.length}</span>
        </button>
        {groups.map((group) => {
          const key = group.key;
          const label = group.key ? translateCaption(group.label, language) : t("gallery.general");
          return (
            <button
              key={key}
              type="button"
              className={selectedGroup === key ? "gallery-group active" : "gallery-group"}
              aria-pressed={selectedGroup === key}
              onClick={() => setSelectedGroup(key)}
            >
              {label} <span className="gallery-group__count">{group.images.length}</span>
            </button>
          );
        })}
      </div>
    ) : null;

  return <MediaViewer items={items} altPrefix={project.name} header={header} resetKey={`${project.id}:${selectedGroup}`} />;
}
