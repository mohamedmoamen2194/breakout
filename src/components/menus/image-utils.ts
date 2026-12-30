export const MAX_MENU_PHOTOS = 12;
const MAX_IMAGE_DIMENSION = 1600;
const MAX_INPUT_BYTES = 25 * 1024 * 1024;

export type PreparedMenuPhoto = {
  id: string;
  name: string;
  dataUrl: string;
  width: number;
  height: number;
};

function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function loadImage(file: File): Promise<{
  image: HTMLImageElement;
  objectUrl: string;
}> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => resolve({ image, objectUrl });
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("This image could not be opened. Try JPG, PNG, or WebP."));
    };
    image.src = objectUrl;
  });
}

export async function prepareMenuPhoto(file: File): Promise<PreparedMenuPhoto> {
  if (!file.type.startsWith("image/")) {
    throw new Error(`${file.name} is not an image.`);
  }
  if (file.size > MAX_INPUT_BYTES) {
    throw new Error(`${file.name} is larger than 25 MB.`);
  }

  const { image, objectUrl } = await loadImage(file);
  try {
    const width = image.naturalWidth || image.width;
    const height = image.naturalHeight || image.height;
    if (!width || !height) {
      throw new Error(`${file.name} has no readable image data.`);
    }

    const scale = Math.min(
      1,
      MAX_IMAGE_DIMENSION / Math.max(width, height),
    );
    const outputWidth = Math.max(1, Math.round(width * scale));
    const outputHeight = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = outputWidth;
    canvas.height = outputHeight;
    const context = canvas.getContext("2d");
    if (!context) {
      throw new Error("Your browser could not prepare this image.");
    }
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, outputWidth, outputHeight);
    context.drawImage(image, 0, 0, outputWidth, outputHeight);

    let dataUrl = canvas.toDataURL("image/jpeg", 0.84);
    if (dataUrl.length > 3_000_000) {
      dataUrl = canvas.toDataURL("image/jpeg", 0.72);
    }
    if (dataUrl.length > 5_000_000) {
      throw new Error(`${file.name} is too detailed to scan. Try a smaller photo.`);
    }

    return {
      id: newId(),
      name: file.name,
      dataUrl,
      width: outputWidth,
      height: outputHeight,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
