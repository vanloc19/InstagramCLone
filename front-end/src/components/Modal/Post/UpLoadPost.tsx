"use client";

import { useState, useRef, ChangeEvent, useEffect, useCallback } from "react";
import { createPost } from "@/server/posts";
import UploadPostUi from "@/app/ui/Upload";
import LoadingComponent from "@/components/Loading/LoadingComponent";
import { cropImageFromPixels } from "@/utils/cropImageFromPixels";
import { POST_CREATED_EVENT, usePostContext } from "@/contexts/PostContext";
import { getSessionUsername } from "@/utils/authSession";
import type { Post } from "@/types/home.type";
import {
  DEFAULT_ADJUSTMENTS,
  renderEditedImage,
  type ImageAdjustments,
} from "@/utils/imageFilters";

export interface CreatePostModalProps {
  onClose: () => void;
  username?: string;
  onPostCreated?: () => void;
}

const MAX_CAROUSEL_ITEMS = 10;

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function dataUrlToFile(dataUrl: string, baseName: string): File {
  const arr = dataUrl.split(",");
  const mimeMatch = arr[0].match(/:(.*?);/);
  const mime = mimeMatch ? mimeMatch[1] : "image/jpeg";
  const ext =
    mime === "image/png" ? "png" : mime === "image/webp" ? "webp" : "jpg";
  const bstr = atob(arr[1]);
  let n = bstr.length;
  const u8arr = new Uint8Array(n);
  while (n--) {
    u8arr[n] = bstr.charCodeAt(n);
  }
  return new File([u8arr], `${baseName}_edited.${ext}`, { type: mime });
}

function moveItem<T>(arr: T[], from: number, to: number): T[] {
  if (
    from === to ||
    from < 0 ||
    to < 0 ||
    from >= arr.length ||
    to >= arr.length
  ) {
    return arr;
  }
  const next = [...arr];
  const [picked] = next.splice(from, 1);
  next.splice(to, 0, picked);
  return next;
}

export default function UploadPost({
  onClose,
  onPostCreated,
}: CreatePostModalProps) {
  const { prependPost } = usePostContext();
  const [step, setStep] = useState<"select" | "crop" | "filter" | "caption">(
    "select"
  );
  const [mediaPreviews, setMediaPreviews] = useState<string[]>([]);
  const [mediaTypes, setMediaTypes] = useState<("image" | "video")[]>([]);
  const [caption, setCaption] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const filesRef = useRef<File[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);

  // Per-slide crop state
  const [crops, setCrops] = useState<{ x: number; y: number }[]>([]);
  const [zooms, setZooms] = useState<number[]>([]);
  const [aspects, setAspects] = useState<number[]>([]);
  const [aspectKeys, setAspectKeys] = useState<
    ("original" | "1:1" | "4:5" | "16:9")[]
  >([]);
  const [isProcessingCrop, setIsProcessingCrop] = useState(false);
  const [isProcessingEdit, setIsProcessingEdit] = useState(false);
  const cropInFlight = useRef(false);
  const [cropError, setCropError] = useState("");
  const [croppedAreaPixelsArr, setCroppedAreaPixelsArr] = useState<
    ({
      width: number;
      height: number;
      x: number;
      y: number;
    } | null)[]
  >([]);
  const [croppedMediaPreviews, setCroppedMediaPreviews] = useState<
    (string | null)[]
  >([]);
  const [editedMediaPreviews, setEditedMediaPreviews] = useState<
    (string | null)[]
  >([]);

  // Per-slide Step 3 edits (filter preset, strength, 6 adjustments)
  const [filterIds, setFilterIds] = useState<string[]>([]);
  const [filterStrengths, setFilterStrengths] = useState<number[]>([]);
  const [adjustmentsArr, setAdjustmentsArr] = useState<ImageAdjustments[]>([]);

  const [showLoading, setShowLoading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<
    "uploading" | "success" | "error" | null
  >(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [showUi, setShowUi] = useState(true);

  const username =
    typeof window !== "undefined" ? getSessionUsername() : null;

  const [isVisible, setIsVisible] = useState(false);
  const [isClosing, setIsClosing] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setIsVisible(true);
    }, 10);
    return () => clearTimeout(timer);
  }, []);

  const handleCloseLoading = useCallback(() => {
    if (uploadStatus === "uploading") return;
    setShowLoading(false);
    const wasSuccess = uploadStatus === "success";
    setUploadStatus(null);
    if (wasSuccess) {
      onPostCreated?.();
      onClose();
    } else {
      setShowUi(true);
    }
  }, [uploadStatus, onPostCreated, onClose]);

  // Auto-close smoothly after publishing succeeds — ZERO page reload!
  useEffect(() => {
    if (uploadStatus === "success") {
      const timer = setTimeout(() => {
        setShowLoading(false);
        setUploadStatus(null);
        onPostCreated?.();
        onClose();
      }, 900);
      return () => clearTimeout(timer);
    }
  }, [uploadStatus, onPostCreated, onClose]);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const validFiles = Array.from(files)
      .filter((file) => {
        const fileType = file.type.split("/")[0];
        if (fileType !== "image" && fileType !== "video") {
          alert("Chỉ hỗ trợ tệp hình ảnh hoặc video");
          return false;
        }
        return true;
      })
      .slice(0, MAX_CAROUSEL_ITEMS);

    if (validFiles.length === 0) return;
    const previews = await Promise.all(validFiles.map(readFileAsDataUrl));
    const types = validFiles.map(
      (file) => file.type.split("/")[0] as "image" | "video"
    );

    filesRef.current = validFiles;
    setMediaPreviews(previews);
    setMediaTypes(types);
    setCurrentIndex(0);
    setStep("crop");
    setCrops(Array.from({ length: validFiles.length }, () => ({ x: 0, y: 0 })));
    setZooms(Array(validFiles.length).fill(1));
    setAspects(Array(validFiles.length).fill(1));
    setAspectKeys(Array(validFiles.length).fill("1:1"));
    setCropError("");
    setCroppedAreaPixelsArr(Array(validFiles.length).fill(null));
    setCroppedMediaPreviews(Array(validFiles.length).fill(null));
    setEditedMediaPreviews(Array(validFiles.length).fill(null));
    setFilterIds(Array(validFiles.length).fill("original"));
    setFilterStrengths(Array(validFiles.length).fill(100));
    setAdjustmentsArr(
      Array.from({ length: validFiles.length }, () => ({ ...DEFAULT_ADJUSTMENTS }))
    );
    e.target.value = "";
  };

  const handleAddMoreFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const remaining = MAX_CAROUSEL_ITEMS - filesRef.current.length;
    if (remaining <= 0) return;

    const validFiles = Array.from(files)
      .filter((file) => {
        const fileType = file.type.split("/")[0];
        if (fileType !== "image" && fileType !== "video") {
          alert("Chỉ hỗ trợ tệp hình ảnh hoặc video");
          return false;
        }
        return true;
      })
      .slice(0, remaining);

    if (validFiles.length === 0) return;
    const newPreviews = await Promise.all(validFiles.map(readFileAsDataUrl));
    const newTypes = validFiles.map(
      (file) => file.type.split("/")[0] as "image" | "video"
    );
    const startIndex = filesRef.current.length;

    filesRef.current = [...filesRef.current, ...validFiles];
    setMediaPreviews((prev) => [...prev, ...newPreviews]);
    setMediaTypes((prev) => [...prev, ...newTypes]);
    setCrops((prev) => [
      ...prev,
      ...Array.from({ length: validFiles.length }, () => ({ x: 0, y: 0 })),
    ]);
    setZooms((prev) => [...prev, ...Array(validFiles.length).fill(1)]);
    setAspects((prev) => [...prev, ...Array(validFiles.length).fill(1)]);
    setAspectKeys((prev) => [
      ...prev,
      ...Array(validFiles.length).fill("1:1"),
    ]);
    setCroppedAreaPixelsArr((prev) => [
      ...prev,
      ...Array(validFiles.length).fill(null),
    ]);
    setCroppedMediaPreviews((prev) => [
      ...prev,
      ...Array(validFiles.length).fill(null),
    ]);
    setEditedMediaPreviews((prev) => [
      ...prev,
      ...Array(validFiles.length).fill(null),
    ]);
    setFilterIds((prev) => [...prev, ...Array(validFiles.length).fill("original")]);
    setFilterStrengths((prev) => [
      ...prev,
      ...Array(validFiles.length).fill(100),
    ]);
    setAdjustmentsArr((prev) => [
      ...prev,
      ...Array.from({ length: validFiles.length }, () => ({
        ...DEFAULT_ADJUSTMENTS,
      })),
    ]);
    setCurrentIndex(startIndex);
  };

  const handleRemoveMedia = (index: number) => {
    if (filesRef.current.length <= 1) return;
    filesRef.current = filesRef.current.filter((_, i) => i !== index);
    setMediaPreviews((prev) => prev.filter((_, i) => i !== index));
    setMediaTypes((prev) => prev.filter((_, i) => i !== index));
    setCrops((prev) => prev.filter((_, i) => i !== index));
    setZooms((prev) => prev.filter((_, i) => i !== index));
    setAspects((prev) => prev.filter((_, i) => i !== index));
    setAspectKeys((prev) => prev.filter((_, i) => i !== index));
    setCroppedAreaPixelsArr((prev) => prev.filter((_, i) => i !== index));
    setCroppedMediaPreviews((prev) => prev.filter((_, i) => i !== index));
    setEditedMediaPreviews((prev) => prev.filter((_, i) => i !== index));
    setFilterIds((prev) => prev.filter((_, i) => i !== index));
    setFilterStrengths((prev) => prev.filter((_, i) => i !== index));
    setAdjustmentsArr((prev) => prev.filter((_, i) => i !== index));
    setCurrentIndex((prev) =>
      Math.max(0, Math.min(prev > index ? prev - 1 : prev, filesRef.current.length - 1))
    );
  };

  const handleReorderMedia = useCallback(
    (fromIndex: number, toIndex: number) => {
      if (
        fromIndex === toIndex ||
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= filesRef.current.length ||
        toIndex >= filesRef.current.length
      ) {
        return;
      }

      filesRef.current = moveItem(filesRef.current, fromIndex, toIndex);
      setMediaPreviews((prev) => moveItem(prev, fromIndex, toIndex));
      setMediaTypes((prev) => moveItem(prev, fromIndex, toIndex));
      setCrops((prev) => moveItem(prev, fromIndex, toIndex));
      setZooms((prev) => moveItem(prev, fromIndex, toIndex));
      setAspects((prev) => moveItem(prev, fromIndex, toIndex));
      setAspectKeys((prev) => moveItem(prev, fromIndex, toIndex));
      setCroppedAreaPixelsArr((prev) => moveItem(prev, fromIndex, toIndex));
      setCroppedMediaPreviews((prev) => moveItem(prev, fromIndex, toIndex));
      setEditedMediaPreviews((prev) => moveItem(prev, fromIndex, toIndex));
      setFilterIds((prev) => moveItem(prev, fromIndex, toIndex));
      setFilterStrengths((prev) => moveItem(prev, fromIndex, toIndex));
      setAdjustmentsArr((prev) => moveItem(prev, fromIndex, toIndex));

      setCurrentIndex((prev) => {
        if (prev === fromIndex) return toIndex;
        if (fromIndex < prev && prev <= toIndex) return prev - 1;
        if (toIndex <= prev && prev < fromIndex) return prev + 1;
        return prev;
      });
    },
    []
  );

  const triggerFileInput = () => {
    if (fileInputRef.current) {
      fileInputRef.current.setAttribute("accept", "image/*,video/*");
      fileInputRef.current.click();
    }
  };

  const handleClose = () => {
    if (isUploading || uploadStatus === "uploading") return;
    setIsClosing(true);
    setTimeout(() => {
      onClose();
    }, 180);
  };

  const handleCropChange = (crop: { x: number; y: number }) => {
    setCrops((prev) => prev.map((c, i) => (i === currentIndex ? crop : c)));
  };
  const handleZoomChange = (zoom: number) => {
    setZooms((prev) => prev.map((z, i) => (i === currentIndex ? zoom : z)));
  };
  const handleAspectChange = (
    aspect: number,
    key?: "original" | "1:1" | "4:5" | "16:9"
  ) => {
    setAspects((prev) =>
      prev.map((value, i) => (i === currentIndex ? aspect : value))
    );
    if (key) {
      setAspectKeys((prev) =>
        prev.map((value, i) => (i === currentIndex ? key : value))
      );
    }
  };
  const handleCroppedAreaPixels = (area: {
    width: number;
    height: number;
    x: number;
    y: number;
  }) => {
    setCroppedAreaPixelsArr((prev) =>
      prev.map((a, i) => (i === currentIndex ? area : a))
    );
  };

  const handleSelectFilter = (id: string) => {
    setFilterIds((prev) =>
      prev.map((val, i) => (i === currentIndex ? id : val))
    );
    if (id !== "original" && (filterStrengths[currentIndex] ?? 100) === 0) {
      setFilterStrengths((prev) =>
        prev.map((val, i) => (i === currentIndex ? 100 : val))
      );
    }
  };

  const handleSetFilterStrength = (value: number) => {
    setFilterStrengths((prev) =>
      prev.map((val, i) => (i === currentIndex ? value : val))
    );
  };

  const handleSetAdjustment = (key: keyof ImageAdjustments, value: number) => {
    setAdjustmentsArr((prev) =>
      prev.map((adj, i) => (i === currentIndex ? { ...adj, [key]: value } : adj))
    );
  };

  const handleResetAdjustments = () => {
    setAdjustmentsArr((prev) =>
      prev.map((adj, i) =>
        i === currentIndex ? { ...DEFAULT_ADJUSTMENTS } : adj
      )
    );
  };

  const handleNext = async () => {
    if (step === "crop") {
      if (cropInFlight.current) return;
      cropInFlight.current = true;
      setIsProcessingCrop(true);
      setCropError("");
      try {
        const nextCropped = await Promise.all(
          mediaPreviews.map(async (src, idx) => {
            if (mediaTypes[idx] !== "image") return null;
            const area = croppedAreaPixelsArr[idx];
            if (!area) return src;
            return cropImageFromPixels(src, area);
          })
        );
        setCroppedMediaPreviews(nextCropped);
        setStep("filter");
        setCurrentIndex(0);
      } catch {
        setCropError("Không thể cắt ảnh. Vui lòng thử lại.");
      } finally {
        cropInFlight.current = false;
        setIsProcessingCrop(false);
      }
    } else if (step === "filter") {
      if (isProcessingEdit) return;
      setIsProcessingEdit(true);
      setCropError("");
      try {
        const nextEdited = await Promise.all(
          mediaPreviews.map(async (src, idx) => {
            if (mediaTypes[idx] !== "image") return null;
            const baseSrc = croppedMediaPreviews[idx] || src;
            return renderEditedImage(
              baseSrc,
              filterIds[idx] || "original",
              filterStrengths[idx] ?? 100,
              adjustmentsArr[idx] || DEFAULT_ADJUSTMENTS
            );
          })
        );
        setEditedMediaPreviews(nextEdited);
        setStep("caption");
        setCurrentIndex(0);
      } catch {
        setCropError("Không thể áp dụng chỉnh sửa ảnh. Vui lòng thử lại.");
      } finally {
        setIsProcessingEdit(false);
      }
    }
  };

  const handleBack = () => {
    if (cropInFlight.current || isProcessingEdit) return;
    setCropError("");
    if (step === "caption") {
      setStep("filter");
      setCurrentIndex(0);
    } else if (step === "filter") {
      setStep("crop");
      setCurrentIndex(0);
    } else {
      setStep("select");
      setMediaPreviews([]);
      setMediaTypes([]);
      filesRef.current = [];
    }
  };

  const handleSubmit = async () => {
    if (!filesRef.current.length) {
      alert("Vui lòng chọn file");
      return;
    }
    try {
      setIsUploading(true);
      setUploadStatus("uploading");
      setShowUi(false);
      setShowLoading(true);
      const formData = new FormData();

      for (let i = 0; i < filesRef.current.length; i++) {
        const rawFile = filesRef.current[i];
        const finalDataUrl =
          mediaTypes[i] === "image"
            ? editedMediaPreviews[i] || croppedMediaPreviews[i]
            : null;
        if (finalDataUrl) {
          const baseName = rawFile.name.replace(/\.[^.]+$/, "") || `photo_${i + 1}`;
          formData.append("files", dataUrlToFile(finalDataUrl, baseName));
        } else {
          formData.append("files", rawFile);
        }
      }

      formData.append("caption", caption);
      formData.append("type", mediaTypes[0] || "image");
      const createdRes = await createPost(formData);
      const createdPost = createdRes?.post as Post | undefined;
      if (createdPost?._id) {
        prependPost(createdPost);
        if (typeof window !== "undefined") {
          window.dispatchEvent(
            new CustomEvent(POST_CREATED_EVENT, { detail: createdPost })
          );
        }
      }
      setUploadStatus("success");
    } catch (error) {
      setUploadStatus("error");
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Đăng bài thất bại. Vui lòng thử lại sau."
      );
      setShowUi(false);
      setShowLoading(true);
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <>
      {showUi && !showLoading && (
        <UploadPostUi
          step={step}
          isVisible={isVisible}
          isClosing={isClosing}
          handleBack={handleBack}
          handleClose={handleClose}
          handleNext={handleNext}
          mediaType={mediaTypes[currentIndex] || null}
          mediaPreview={mediaPreviews[currentIndex] || null}
          mediaPreviews={mediaPreviews}
          mediaTypes={mediaTypes}
          currentIndex={currentIndex}
          onSelectIndex={setCurrentIndex}
          onAddMoreFiles={handleAddMoreFiles}
          onRemoveMedia={handleRemoveMedia}
          onReorderMedia={handleReorderMedia}
          maxItems={MAX_CAROUSEL_ITEMS}
          caption={caption}
          setCaption={setCaption}
          handleSubmit={handleSubmit}
          handleFileChange={handleFileChange}
          isUploading={isUploading}
          fileInputRef={fileInputRef}
          triggerFileInput={triggerFileInput}
          username={username}
          crop={
            step === "crop"
              ? {
                  crop: crops[currentIndex] || { x: 0, y: 0 },
                  zoom: zooms[currentIndex] || 1,
                  aspect: aspects[currentIndex] || 1,
                  aspectKey: aspectKeys[currentIndex] || "1:1",
                  setAspect: handleAspectChange,
                  setCrop: handleCropChange,
                  setZoom: handleZoomChange,
                  setCroppedAreaPixels: handleCroppedAreaPixels,
                }
              : undefined
          }
          croppedAreaPixels={croppedAreaPixelsArr[currentIndex]}
          edit={
            step === "filter" || step === "caption"
              ? {
                  filterId: filterIds[currentIndex] || "original",
                  setFilterId: handleSelectFilter,
                  filterStrength: filterStrengths[currentIndex] ?? 100,
                  setFilterStrength: handleSetFilterStrength,
                  adjustments:
                    adjustmentsArr[currentIndex] || DEFAULT_ADJUSTMENTS,
                  setAdjustment: handleSetAdjustment,
                  resetAdjustments: handleResetAdjustments,
                }
              : undefined
          }
          croppedMediaPreview={croppedMediaPreviews[currentIndex]}
          editedMediaPreview={editedMediaPreviews[currentIndex]}
          isProcessingCrop={isProcessingCrop}
          isProcessingEdit={isProcessingEdit}
          cropError={cropError}
        />
      )}
      {showLoading && (
        <LoadingComponent
          status={uploadStatus}
          errorMessage={errorMessage}
          onClose={uploadStatus === "error" ? handleCloseLoading : undefined}
        />
      )}
    </>
  );
}
