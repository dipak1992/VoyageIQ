/**
 * Shared client-side utilities for Snap-to-Trip image processing.
 * Used by: landing page, dashboard, snap-trip page.
 */

// ── Client-side image compression (cuts upload size 60-70%) ──────
export async function resizeImage(file: File, maxDim = 800): Promise<File> {
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      let { width: w, height: h } = img;
      URL.revokeObjectURL(url);
      if (w <= maxDim && h <= maxDim) { resolve(file); return; }
      if (w > h) { h = Math.round((h / w) * maxDim); w = maxDim; }
      else { w = Math.round((w / h) * maxDim); h = maxDim; }
      const canvas = document.createElement("canvas");
      canvas.width = w; canvas.height = h;
      canvas.getContext("2d")!.drawImage(img, 0, 0, w, h);
      canvas.toBlob(
        (blob) => resolve(blob ? new File([blob], file.name.replace(/\.[^.]+$/, ".jpg"), { type: "image/jpeg" }) : file),
        "image/jpeg", 0.75
      );
    };
    img.onerror = () => { URL.revokeObjectURL(url); resolve(file); };
    img.src = url;
  });
}

// ── Client-side EXIF GPS extraction ──────────────────────────────
export async function extractClientGps(file: File): Promise<{ lat: number; lng: number } | null> {
  try {
    const exifr = await import("exifr");
    const gps = await exifr.gps(file);
    return gps?.latitude && gps?.longitude ? { lat: gps.latitude, lng: gps.longitude } : null;
  } catch { return null; }
}

// ── Read file as data URL (for preview persistence) ──────────────
export function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => resolve("");
    reader.readAsDataURL(file);
  });
}
