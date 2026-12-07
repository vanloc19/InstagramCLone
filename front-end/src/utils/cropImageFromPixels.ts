import { Area } from "react-easy-crop";

const MAX_UPLOAD_EDGE = 1440;

export async function cropImageFromPixels(
  imageSrc: string,
  pixelCrop: Area
): Promise<string> {
  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new window.Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.crossOrigin = "anonymous";
    img.src = imageSrc;
  });

  // Cap max edge to 1440px and export high-quality JPEG so uploads are 20-50x faster than raw PNG
  const scale = Math.min(
    1,
    MAX_UPLOAD_EDGE / Math.max(pixelCrop.width || 1, pixelCrop.height || 1)
  );
  const outW = Math.max(1, Math.round(pixelCrop.width * scale));
  const outH = Math.max(1, Math.round(pixelCrop.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No 2d context");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(
    image,
    pixelCrop.x,
    pixelCrop.y,
    pixelCrop.width,
    pixelCrop.height,
    0,
    0,
    outW,
    outH
  );
  return canvas.toDataURL("image/jpeg", 0.9);
}
