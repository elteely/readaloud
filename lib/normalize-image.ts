// Produces ONE upright, EXIF-free JPEG that is used BOTH for display and for
// OCR. Because the exact same pixels go to the screen and to Google Vision,
// the bounding boxes always line up — regardless of the device's camera
// orientation quirks (this is the cross-device fix).
//
// We let the browser apply EXIF orientation during decode (imageOrientation:
// 'from-image'), then bake those pixels into a canvas and re-export. The
// canvas output has no EXIF, so the <img> tag can't re-rotate it.

const MAX_DIMENSION = 2000;

export async function normalizeImage(file: File): Promise<Blob> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    // Older browsers without the option: decode without it (still consistent).
    bitmap = await createImageBitmap(file);
  }

  let w = bitmap.width;
  let h = bitmap.height;
  const scale = Math.min(1, MAX_DIMENSION / Math.max(w, h));
  w = Math.round(w * scale);
  h = Math.round(h * scale);

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    bitmap.close();
    return file;
  }
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();

  return new Promise<Blob>((resolve) => {
    canvas.toBlob((blob) => resolve(blob ?? file), 'image/jpeg', 0.9);
  });
}
