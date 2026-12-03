import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Columns2, Maximize2, Minimize2 } from "lucide-react";
import { CompareSlider } from "../components/CompareSlider";
import { ZoomableImage } from "../components/ZoomableImage";
import { useFullscreen } from "../hooks/useFullscreen";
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
  const { t, dir, language } = useI18n();
  const allImages = useMemo(() => categories.flatMap((category) => project.gallery[category]), [project.gallery]);
  const groups = useMemo(
    () => buildGalleryGroups(allImages, project.galleryCaptions, project.renderGroups),
    [allImages, project.galleryCaptions, project.renderGroups],
  );
  const [selectedGroup, setSelectedGroup] = useState<string>(ALL_GROUP);
  const images = useMemo(() => {
    if (selectedGroup === ALL_GROUP) return allImages;
    const group = groups.find((item) => item.key === selectedGroup);
    return group?.images ?? allImages;
  }, [allImages, groups, selectedGroup]);
  const [index, setIndex] = useState(0);
  const [drag, setDrag] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [comparing, setComparing] = useState(false);
  const { isFullscreen, toggle } = useFullscreen();
  const current = Math.min(index, Math.max(images.length - 1, 0));

  useEffect(() => {
    setIndex(0);
    setSelectedGroup(ALL_GROUP);
  }, [project.id]);

  useEffect(() => {
    setComparing(false);
  }, [index, selectedGroup, project.id]);

  const chooseGroup = (key: string) => {
    setSelectedGroup(key);
    setIndex(0);
  };

  const step = (delta: number) => setIndex((value) => (Math.min(value, images.length - 1) + delta + images.length) % images.length);

  useEffect(() => {
    if (images.length < 2) return undefined;
    // The arrow that points in the reading direction moves forward.
    const forwardKey = dir === "rtl" ? "ArrowLeft" : "ArrowRight";
    const backKey = dir === "rtl" ? "ArrowRight" : "ArrowLeft";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === forwardKey) step(1);
      if (event.key === backKey) step(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dir, images.length]);

  const onSwipeMove = (dx: number) => {
    setDragging(true);
    setDrag(dx);
  };
  const onSwipeEnd = (dx: number, velocity: number) => {
    setDragging(false);
    setDrag(0);
    const width = document.querySelector(".gallery-track")?.getBoundingClientRect().width ?? 600;
    if (Math.abs(dx) > width * 0.18 || Math.abs(velocity) > 0.4) step((dx < 0) === (dir === "rtl") ? -1 : 1);
  };

  if (images.length === 0) {
    return (
      <div className="empty-state gallery-empty-state">
        <h2>{t("gallery.empty")}</h2>
      </div>
    );
  }

  const caption = translateCaption(project.galleryCaptions?.[images[current]] ?? "", language) || t("gallery.projectRender");
  const planApartment = planApartmentForCaption(project.galleryCaptions?.[images[current]], apartments);

  const PrevIcon = dir === "rtl" ? ChevronRight : ChevronLeft;
  const NextIcon = dir === "rtl" ? ChevronLeft : ChevronRight;

  return (
    <section className={isFullscreen ? "gallery-screen gallery-screen--fullscreen" : "gallery-screen"}>
      {groups.length > 1 && (
        <div className="gallery-groups" role="group" aria-label={t("gallery.byApartment")}>
          <button
            type="button"
            className={selectedGroup === ALL_GROUP ? "gallery-group active" : "gallery-group"}
            aria-pressed={selectedGroup === ALL_GROUP}
            onClick={() => chooseGroup(ALL_GROUP)}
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
                onClick={() => chooseGroup(key)}
              >
                {label} <span className="gallery-group__count">{group.images.length}</span>
              </button>
            );
          })}
        </div>
      )}

      <div className="gallery-frame">
        {comparing && planApartment ? (
          <CompareSlider key={images[current]} renderSrc={images[current]} apartment={planApartment} alt={`${project.name} - ${caption}`} />
        ) : (
        <div className="gallery-track">
          {images.map((image, imageIndex) => {
            const count = images.length;
            const offset = count > 2 ? ((imageIndex - current + count + 1) % count) - 1 : imageIndex - current;
            if (Math.abs(offset) > 1) return null;
            const place = offset * (dir === "rtl" ? -1 : 1) * 100;
            return (
              <div
                key={imageIndex}
                className="gallery-slide"
                style={{
                  transform: `translate3d(calc(${place}% + ${drag}px), 0, 0)`,
                  transition: dragging ? "none" : "transform 0.35s cubic-bezier(0.22, 0.8, 0.3, 1)",
                }}
                aria-hidden={offset !== 0}
              >
                {offset === 0 ? (
                  <ZoomableImage
                    key={image}
                    src={image}
                    alt={`${project.name} - ${caption}`}
                    onSwipeMove={count > 1 ? onSwipeMove : undefined}
                    onSwipeEnd={count > 1 ? onSwipeEnd : undefined}
                  />
                ) : (
                  <img src={image} alt="" draggable={false} />
                )}
              </div>
            );
          })}
        </div>
        )}

        <div className="render-caption" aria-live="polite">
          <span className="render-caption__title" dir="auto">{caption}</span>
          <span className="render-caption__note">{t("gallery.illustrative")}</span>
        </div>

        {images.length > 1 && !comparing && (
          <>
            <button className="gallery-arrow gallery-arrow--prev" onClick={() => step(-1)} aria-label={t("gallery.prev")}>
              <PrevIcon size={26} />
            </button>
            <button className="gallery-arrow gallery-arrow--next" onClick={() => step(1)} aria-label={t("gallery.next")}>
              <NextIcon size={26} />
            </button>
          </>
        )}

        <div className="gallery-toolbar">
          {images.length > 1 && (
            <span className="gallery-counter">
              {current + 1} / {images.length}
            </span>
          )}
          {planApartment && (
            <button
              className={comparing ? "gallery-toolbar__button gallery-toolbar__button--text active" : "gallery-toolbar__button gallery-toolbar__button--text"}
              type="button"
              aria-pressed={comparing}
              onClick={() => setComparing((value) => !value)}
            >
              <Columns2 size={18} aria-hidden="true" />
              <span>{comparing ? t("gallery.compareExit") : t("gallery.compare")}</span>
            </button>
          )}
          <button
            className="gallery-toolbar__button"
            type="button"
            onClick={toggle}
            aria-label={isFullscreen ? t("gallery.exitFullscreen") : t("gallery.fullscreen")}
            title={isFullscreen ? t("gallery.exitFullscreen") : t("gallery.fullscreen")}
          >
            {isFullscreen ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
          </button>
        </div>
      </div>

      {images.length > 1 && (
        <div className="gallery-thumbs" aria-label={t("section.gallery")}>
          {images.map((image, imageIndex) => (
            <button
              key={image}
              className={imageIndex === current ? "gallery-thumb active" : "gallery-thumb"}
              onClick={() => setIndex(imageIndex)}
              aria-label={translateCaption(project.galleryCaptions?.[image] ?? "", language) || t("gallery.image", { n: imageIndex + 1 })}
              title={translateCaption(project.galleryCaptions?.[image] ?? "", language) || undefined}
              aria-current={imageIndex === current}
            >
              <img src={image} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      )}
      <p className="gallery-hint">{t("gallery.zoomHint")}</p>
    </section>
  );
}
