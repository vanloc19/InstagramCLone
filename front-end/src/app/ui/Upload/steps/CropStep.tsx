import { Crop, RotateCcw, ZoomIn, ZoomOut } from "lucide-react";
import { useState } from "react";
import Cropper from "react-easy-crop";
import type { UploadPostProps } from "..";
import styles from "./CropStep.module.scss";

export default function CropStep({
  mediaType,
  mediaPreview,
  crop,
  croppedAreaPixels,
}: Pick<UploadPostProps, "mediaType" | "mediaPreview" | "crop" | "croppedAreaPixels">) {
  const [originalAspect, setOriginalAspect] = useState(1);
  const [showRatios, setShowRatios] = useState(false);
  const [isInteracting, setIsInteracting] = useState(false);

  return (
    <div className={`${styles.cropContent} ${isInteracting ? styles.interacting : ""}`}>
      <div className={styles.cropImageContainer}>
        {mediaType === "image" && mediaPreview && crop && (
          <Cropper
            image={mediaPreview}
            crop={crop.crop}
            zoom={crop.zoom}
            aspect={crop.aspect || originalAspect}
            minZoom={1}
            maxZoom={3}
            restrictPosition
            showGrid
            keyboardStep={10}
            initialCroppedAreaPixels={croppedAreaPixels || undefined}
            onCropChange={crop.setCrop}
            onZoomChange={crop.setZoom}
            onCropComplete={(_, pixels) => crop.setCroppedAreaPixels(pixels)}
            onMediaLoaded={({ naturalWidth, naturalHeight }) => {
              const ratio = naturalWidth / naturalHeight;
              setOriginalAspect(ratio);
              if (!crop.aspect) crop.setAspect(ratio);
            }}
            onInteractionStart={() => setIsInteracting(true)}
            onInteractionEnd={() => setIsInteracting(false)}
          />
        )}
        {mediaType === "video" && mediaPreview && (
          <video
            className={styles.cropVideo}
            src={mediaPreview}
            controls
            controlsList="nodownload noremoteplayback"
            autoPlay
            loop
            playsInline
          />
        )}
      </div>
      {mediaType === "image" && crop && (
        <div className={styles.cropTools}>
          <div className={styles.ratioControl}>
            <button
              type="button"
              className={styles.cropTool}
              aria-label="Tỷ lệ khung hình"
              aria-expanded={showRatios}
              aria-controls="crop-ratios"
              onClick={() => setShowRatios(!showRatios)}
            >
              <Crop size={20} />
            </button>
            {showRatios && (
              <div
                id="crop-ratios"
                className={styles.ratioPopover}
                role="group"
                aria-label="Tỷ lệ khung hình"
                onKeyDown={(event) => {
                  if (event.key === "Escape") {
                    setShowRatios(false);
                    event.currentTarget.parentElement?.querySelector("button")?.focus();
                  }
                }}
              >
                {[["Gốc", originalAspect], ["1:1", 1], ["4:5", 4 / 5], ["16:9", 16 / 9]].map(([label, value]) => (
                  <button
                    key={label}
                    type="button"
                    aria-pressed={Math.abs(crop.aspect - Number(value)) < 0.0001}
                    onClick={() => {
                      crop.setAspect(Number(value));
                      setShowRatios(false);
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>
          <label className={styles.zoomControl}>
            <ZoomOut size={18} aria-hidden="true" />
            <input
              type="range"
              aria-label="Thu phóng ảnh"
              min={1}
              max={3}
              step={0.01}
              value={crop.zoom}
              aria-valuetext={`${Math.round(crop.zoom * 100)}%`}
              onChange={(event) => crop.setZoom(Number(event.target.value))}
              onPointerDown={() => setIsInteracting(true)}
              onPointerUp={() => setIsInteracting(false)}
              onBlur={() => setIsInteracting(false)}
            />
            <ZoomIn size={18} aria-hidden="true" />
          </label>
          <button
            type="button"
            className={styles.cropTool}
            aria-label="Đặt lại vị trí và thu phóng"
            onClick={() => {
              crop.setCrop({ x: 0, y: 0 });
              crop.setZoom(1);
            }}
          >
            <RotateCcw size={20} />
          </button>
        </div>
      )}
    </div>
  );
}
