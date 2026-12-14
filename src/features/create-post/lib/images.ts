import { filters, invalidPhoto, type Photo } from '../model/photo';

async function readImage(file: Blob) {
  const url = URL.createObjectURL(file);
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function preparePhoto(file: File): Promise<Photo> {
  const header = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  const signature = file.type === 'image/png' ? [137, 80, 78, 71, 13, 10, 26, 10] : [255, 216, 255];
  if (!signature.every((byte, i) => header[i] === byte)) throw new Error(invalidPhoto);
  const image = await readImage(file);
  const width = image.naturalWidth,
    height = image.naturalHeight;
  return {
    id: crypto.randomUUID(),
    file,
    width,
    height,
    aspect: width / height,
    crop: { x: 0, y: 0 },
    zoom: 1,
    area: { x: 0, y: 0, width, height },
    filter: 'Normal',
  };
}

export async function renderPhoto(photo: Photo, applyFilter: boolean) {
  const image = await readImage(photo.file);
  const { x, y, width, height } = photo.area;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Image processing unavailable');
  if (applyFilter) ctx.filter = filters[photo.filter];
  ctx.drawImage(image, x, y, width, height, 0, 0, width, height);
  try {
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error('Could not export image'))),
        photo.file.type,
        0.92
      )
    );
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}
