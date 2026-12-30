import sharp from "sharp";

// Decode and re-encode even when a caller bypasses the browser compressor.
// Sharp strips metadata by default. Providers receive only the resized JPEG.
export async function photoForAnalysis(file: File) {
  if (file.size > 10 * 1024 * 1024 || !/^image\/(jpeg|png|webp|gif)$/.test(file.type)) {
    throw Error("Unsupported photo");
  }
  return sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 50_000_000 })
    .rotate().resize(1200, 1200, { fit: "inside", withoutEnlargement: true }).jpeg().toBuffer();
}

export function optionalLocation(form: FormData) {
  if (form.get("useGps") !== "true" || !form.get("latitude") || !form.get("longitude")) return null;
  const lat = Number(form.get("latitude"));
  const lng = Number(form.get("longitude"));
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
}
