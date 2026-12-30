/**
 * Shared client-side utilities for Snap-to-Trip image processing.
 * Used by: landing page, dashboard, snap-trip page.
 */

// ── Client-side image compression (cuts upload size 60-70%) ──────
export async function resizeImage(file: File, maxDim = 800): Promise<File> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      let { width: w, height: h } = img;
      URL.revokeObjectURL(url);
      if (w > maxDim && w >= h) { h = Math.round((h / w) * maxDim); w = maxDim; }
      else if (h > maxDim) { w = Math.round((w / h) * maxDim); h = maxDim; }
      const canvas = document.createElement("canvas");
      canvas.width = w; canvas.height = h;
      canvas.getContext("2d")!.drawImage(img, 0, 0, w, h);
      canvas.toBlob(
        (blob) => blob ? resolve(new File([blob], "photo.jpg", { type: "image/jpeg" }))
          : reject(new Error("Could not prepare the photo. Try JPEG or PNG.")),
        "image/jpeg", 0.75
      );
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Could not read the photo. Try JPEG or PNG.")); };
    img.src = url;
  });
}

// ── Client-side EXIF GPS extraction ──────────────────────────────
async function extractClientGps(file: File): Promise<{ lat: number; lng: number } | null> {
  try {
    const exifr = await import("exifr");
    const gps = await exifr.gps(file);
    return gps?.latitude != null && gps?.longitude != null ? { lat: gps.latitude, lng: gps.longitude } : null;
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

export async function photoForm(file: File, choice: HTMLInputElement | null) {
  const useGps = choice?.checked;
  if (choice) choice.checked = false;
  const form = new FormData();
  if (useGps) {
    const coords = await extractClientGps(file);
    if (coords) {
      form.set("useGps", "true");
      form.set("latitude", String(coords.lat));
      form.set("longitude", String(coords.lng));
    }
  }
  const compressed = await resizeImage(file);
  form.set("image", compressed);
  return { formData: form, compressed };
}
