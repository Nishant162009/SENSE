export class ImageError extends Error {}

export interface PreparedImage {
  dataUrl: string;
  width: number;
  height: number;
}

// Large photos are shrunk before sending. This keeps requests fast and spends fewer AI credits,
// and 1280 pixels on the long side is enough to read most diagram labels.
const MAX_SIDE = 1280;
const MAX_CHARS = 1_400_000; // the server accepts up to 1,500,000

/** Shrinks an image and returns it as a JPEG data URL. Transparent areas become white. */
export async function prepareImage(blob: Blob): Promise<PreparedImage> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(blob);
  } catch {
    throw new ImageError('This image could not be opened. The file may be damaged, or it may not really be a PNG or JPG.');
  }
  try {
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new ImageError('This browser could not prepare the image.');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(bitmap, 0, 0, width, height);

    let quality = 0.85;
    let dataUrl = canvas.toDataURL('image/jpeg', quality);
    while (dataUrl.length > MAX_CHARS && quality > 0.4) {
      quality -= 0.15;
      dataUrl = canvas.toDataURL('image/jpeg', quality);
    }
    if (dataUrl.length > MAX_CHARS) throw new ImageError('This image is too detailed to send. Try a smaller or simpler picture.');
    return { dataUrl, width, height };
  } finally {
    bitmap.close();
  }
}
