import type { Area, Point } from 'react-easy-crop';

export const filters = {
  Normal: 'none',
  Clarendon: 'contrast(1.2) saturate(1.25)',
  Lark: 'brightness(1.12) saturate(.85)',
  Gingham: 'contrast(.85) sepia(.18)',
  Moon: 'grayscale(1) contrast(1.15)',
};
export type Filter = keyof typeof filters;
export type Step = 'Add Photo' | 'Cropping' | 'Filters' | 'Publication';
export type Photo = {
  id: string;
  file: File;
  width: number;
  height: number;
  aspect: number;
  crop: Point;
  zoom: number;
  area: Area;
  filter: Filter;
};
export const invalidPhoto = 'The photo must be less than 20 Mb and have JPEG or PNG format';
export const maxPhotos = 10;
export function validatePhotos(files: Blob[], existing: number) {
  if (
    files.some(
      (file) => !['image/png', 'image/jpeg'].includes(file.type) || file.size > 20 * 1024 * 1024
    )
  )
    return invalidPhoto;
  if (existing + files.length > maxPhotos) return 'You can add up to 10 photos.';
  return '';
}
