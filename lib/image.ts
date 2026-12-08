/** Resize + JPEG-compress an image file in the browser. Returns a data URL. */
export async function compressImage(file: File, maxSide = 1600, quality = 0.8): Promise<string> {
  const bitmap = await loadBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas not supported");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bitmap, 0, 0, w, h);
  if ("close" in bitmap && typeof bitmap.close === "function") bitmap.close();
  return canvas.toDataURL("image/jpeg", quality);
}

/** Shrinks an image (e.g. a logo) to fit maxSide, keeping transparency. Returns a PNG data URL. */
export async function resizeToPng(file: File, maxSide = 512): Promise<string> {
  const bitmap = await loadBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas not supported");
  ctx.drawImage(bitmap, 0, 0, w, h);
  if ("close" in bitmap && typeof bitmap.close === "function") bitmap.close();
  return canvas.toDataURL("image/png");
}

/** Re-compress an existing data URL smaller (used for the copy kept in storage). */
export async function shrinkDataUrl(dataUrl: string, maxSide: number, quality: number): Promise<string> {
  const blob = dataUrlToBlob(dataUrl);
  return compressImage(new File([blob], "r.jpg", { type: blob.type }), maxSide, quality);
}

/** Decodes a data URL (base64 or URL-encoded) to a Blob without fetch(). */
export function dataUrlToBlob(dataUrl: string): Blob {
  const comma = dataUrl.indexOf(",");
  const head = dataUrl.slice(0, comma);
  const body = dataUrl.slice(comma + 1);
  const type = /data:([^;,]+)/.exec(head)?.[1] ?? "application/octet-stream";
  // Plain-text data URLs (e.g. the sample receipts' SVGs) are URL-encoded, not base64.
  if (!/;base64$/i.test(head)) return new Blob([decodeURIComponent(body)], { type });
  const bin = atob(body);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type });
}

async function loadBitmap(file: File): Promise<ImageBitmap | HTMLImageElement> {
  if (typeof createImageBitmap === "function") {
    try {
      // imageOrientation honors EXIF rotation from phone cameras
      return await createImageBitmap(file, { imageOrientation: "from-image" });
    } catch {
      // fall back below (e.g. HEIC on some browsers)
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}
