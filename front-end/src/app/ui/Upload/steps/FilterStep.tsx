import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  ADJUSTMENT_CONTROLS,
  INSTAGRAM_FILTERS,
  buildFilterCss,
  buildPresetPreviewCss,
  getFadeOverlayColor,
  getTemperatureOverlayColor,
  getVignetteBackground,
} from "@/utils/imageFilters";
import styles from "./FilterStep.module.scss";
import type { UploadPostProps } from "..";

const FILTER_SAMPLE_IMAGE = "/Images/filter-balloon.png";

function sliderTrackBackground(value: number, min: number, max: number): string {
  if (min < 0 && max > 0) {
    const pct = ((value - min) / (max - min)) * 100;
    const start = Math.min(50, pct);
    const end = Math.max(50, pct);
    return `linear-gradient(to right, #363636 0%, #363636 ${start}%, #f5f5f5 ${start}%, #f5f5f5 ${end}%, #363636 ${end}%, #363636 100%)`;
  }
  const pct = ((value - min) / (max - min)) * 100;
  return `linear-gradient(to right, #f5f5f5 0%, #f5f5f5 ${pct}%, #363636 ${pct}%, #363636 100%)`;
}

export default function FilterStep({
  mediaType,
  mediaPreview,
  mediaPreviews = [],
  currentIndex = 0,
  onSelectIndex,
  edit,
  croppedMediaPreview,
}: Pick<
  UploadPostProps,
  | "mediaType"
  | "mediaPreview"
  | "mediaPreviews"
  | "currentIndex"
  | "onSelectIndex"
  | "edit"
  | "croppedMediaPreview"
>) {
  const [activeTab, setActiveTab] = useState<"filter" | "adjust">("filter");

  const previewSrc = croppedMediaPreview || mediaPreview || "";

  const liveCssFilter = useMemo(() => {
    if (!edit) return "none";
    return buildFilterCss(edit.filterId, edit.filterStrength, edit.adjustments);
  }, [edit]);

  if (!edit) return null;

  const fadeColor = getFadeOverlayColor(edit.adjustments.fade);
  const tempColor = getTemperatureOverlayColor(edit.adjustments.temperature);
  const vignetteBg = getVignetteBackground(edit.adjustments.vignette);

  const renderFiltersContent = () => (
    <div className={styles.filterTabContent}>
      <div className={styles.panelScroll}>
        <div className={styles.filterGrid}>
          {INSTAGRAM_FILTERS.map((preset) => {
            const selected = edit.filterId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                className={`${styles.filterItem} ${
                  selected ? styles.selected : ""
                }`}
                aria-pressed={selected}
                onClick={() => edit.setFilterId(preset.id)}
              >
                <span className={styles.filterPreview}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={FILTER_SAMPLE_IMAGE}
                    alt={preset.label}
                    className={styles.filterPreviewImage}
                    style={{ filter: buildPresetPreviewCss(preset) }}
                  />
                </span>
                <span className={styles.filterName}>{preset.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {edit.filterId !== "original" && (
        <div className={styles.strengthBox}>
          <div className={styles.sliderHead}>
            <span>Cường độ</span>
            {edit.filterStrength !== 100 && (
              <button
                type="button"
                className={styles.resetLink}
                onClick={() => edit.setFilterStrength(100)}
              >
                Đặt lại
              </button>
            )}
          </div>
          <div className={styles.sliderRow}>
            <input
              type="range"
              aria-label="Cường độ bộ lọc"
              min={0}
              max={100}
              step={1}
              value={edit.filterStrength}
              style={{
                background: sliderTrackBackground(edit.filterStrength, 0, 100),
              }}
              onChange={(e) => edit.setFilterStrength(Number(e.target.value))}
            />
            <span className={styles.sliderValue}>{edit.filterStrength}</span>
          </div>
        </div>
      )}
    </div>
  );

  const renderAdjustmentsContent = () => (
    <div className={styles.adjustScroll}>
      {ADJUSTMENT_CONTROLS.map((ctrl) => {
        const value = edit.adjustments[ctrl.key];
        const changed = value !== 0;
        return (
          <div key={ctrl.key} className={styles.adjustItem}>
            <div className={styles.sliderHead}>
              <label htmlFor={`adj-${ctrl.key}`}>{ctrl.label}</label>
              <button
                type="button"
                className={`${styles.resetLink} ${
                  changed ? styles.resetLinkVisible : ""
                }`}
                tabIndex={changed ? 0 : -1}
                onClick={() => edit.setAdjustment(ctrl.key, 0)}
              >
                Đặt lại
              </button>
            </div>
            <div className={styles.sliderRow}>
              <input
                id={`adj-${ctrl.key}`}
                type="range"
                aria-label={ctrl.label}
                min={ctrl.min}
                max={ctrl.max}
                step={1}
                value={value}
                style={{
                  background: sliderTrackBackground(value, ctrl.min, ctrl.max),
                }}
                onChange={(e) =>
                  edit.setAdjustment(ctrl.key, Number(e.target.value))
                }
              />
              <span
                className={`${styles.sliderValue} ${
                  changed ? styles.sliderValueActive : ""
                }`}
              >
                {value}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );

  return (
    <div className={styles.filterContent}>
      <div className={styles.filterImageContainer}>
        {mediaType === "image" && previewSrc && (
          <div className={styles.previewFrame}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewSrc}
              alt="Xem trước bài viết"
              className={styles.filterImage}
              style={{ filter: liveCssFilter }}
            />
            {fadeColor && (
              <span
                className={styles.effectOverlay}
                style={{ backgroundColor: fadeColor }}
                aria-hidden="true"
              />
            )}
            {tempColor && (
              <span
                className={styles.effectOverlay}
                style={{
                  backgroundColor: tempColor,
                  mixBlendMode: "soft-light",
                }}
                aria-hidden="true"
              />
            )}
            {vignetteBg && (
              <span
                className={styles.effectOverlay}
                style={{ background: vignetteBg }}
                aria-hidden="true"
              />
            )}
          </div>
        )}
        {mediaType === "video" && mediaPreview && (
          <video
            src={mediaPreview}
            controls
            className={styles.filterVideo}
            playsInline
          />
        )}

        {mediaPreviews.length > 1 && currentIndex > 0 && (
          <button
            type="button"
            className={`${styles.slideNavBtn} ${styles.slideNavPrev}`}
            aria-label="Ảnh trước"
            onClick={() => onSelectIndex?.(currentIndex - 1)}
          >
            <ChevronLeft size={18} strokeWidth={2.4} />
          </button>
        )}
        {mediaPreviews.length > 1 && currentIndex < mediaPreviews.length - 1 && (
          <button
            type="button"
            className={`${styles.slideNavBtn} ${styles.slideNavNext}`}
            aria-label="Ảnh tiếp theo"
            onClick={() => onSelectIndex?.(currentIndex + 1)}
          >
            <ChevronRight size={18} strokeWidth={2.4} />
          </button>
        )}
        {mediaPreviews.length > 1 && (
          <div className={styles.slideDots}>
            {mediaPreviews.map((_, idx) => (
              <button
                key={idx}
                type="button"
                className={`${styles.slideDot} ${
                  idx === currentIndex ? styles.slideDotActive : ""
                }`}
                aria-label={`Ảnh ${idx + 1}`}
                onClick={() => onSelectIndex?.(idx)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Right edit panel (stacks below on mobile) */}
      <aside className={styles.filterPanel} aria-label="Công cụ chỉnh sửa ảnh">
        <div className={styles.filterTabs} role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "filter"}
            className={`${styles.filterTab} ${
              activeTab === "filter" ? styles.active : ""
            }`}
            onClick={() => setActiveTab("filter")}
          >
            Bộ lọc
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "adjust"}
            className={`${styles.filterTab} ${
              activeTab === "adjust" ? styles.active : ""
            }`}
            onClick={() => setActiveTab("adjust")}
          >
            Điều chỉnh
          </button>
          <span
            className={styles.tabIndicator}
            style={{
              transform:
                activeTab === "adjust" ? "translateX(100%)" : "translateX(0%)",
            }}
            aria-hidden="true"
          />
        </div>

        <div key={activeTab} className={styles.panelBody}>
          {activeTab === "filter"
            ? renderFiltersContent()
            : renderAdjustmentsContent()}
        </div>
      </aside>
    </div>
  );
}
