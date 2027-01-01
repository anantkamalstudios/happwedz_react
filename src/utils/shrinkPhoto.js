// A phone photo made small enough to send on a weak connection: at most 1800 px and JPEG. Also turns an iPhone's HEIC
// into a JPEG where the browser can open it. Anything that goes wrong sends the original instead.
const MAX_SIDE = 1800;
const QUALITY = 0.82;

/** The size that fits in `max`, never larger than the original. */
export function fitSize(width, height, max = MAX_SIDE) {
  const scale = Math.min(1, max / Math.max(width, height, 1));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

async function openPicture(file) {
  if (typeof createImageBitmap === "function") {
    try {
      return await createImageBitmap(file, { imageOrientation: "from-image" });
    } catch {
      /* older browsers: an <img> can still open it */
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

export default async function shrinkPhoto(file) {
  try {
    const picture = await openPicture(file);
    const size = fitSize(picture.naturalWidth || picture.width, picture.naturalHeight || picture.height);
    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    canvas.getContext("2d").drawImage(picture, 0, 0, size.width, size.height);
    picture.close?.();
    const blob = await new Promise((done) => canvas.toBlob(done, "image/jpeg", QUALITY));
    if (!blob) return file;
    return file.type === "image/jpeg" && blob.size > file.size ? file : blob;
  } catch {
    return file;
  }
}
