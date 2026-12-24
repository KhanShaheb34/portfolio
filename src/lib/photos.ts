import photosData from '@/data/photos.json' with { type: 'json' };
import { formatMonth } from './dates';

export type Photo = {
  src: string;
  /** What is in it, for someone who cannot see it. */
  alt: string;
  /** Where it was taken: a town, or an area of one. Left out when not known. */
  place?: string;
  /** Year and month: "2026-10". */
  date: string;
  width: number;
  height: number;
  /** Its average colour, shown while it loads. */
  tone: string;
};

/** One question on the photography page, answered in rows of photos. */
export type PhotoGroup = { question: string; rows: Photo[][] };

const groups: PhotoGroup[] = photosData;

export function getPhotoGroups(): PhotoGroup[] {
  return groups;
}

const photos = groups.flatMap((group) => group.rows.flat());

/** Every photo in the order of the page, which is also the enlarged order. */
export function getAllPhotos(): Photo[] {
  return photos;
}

/** "Sylhet, October 2026", or only the month when the place is not known. */
export function photoCaption(photo: Photo): string {
  // Month and year stay together when a narrow caption wraps.
  const month = formatMonth(photo.date).replace(' ', '\u00a0');
  return photo.place ? `${photo.place}, ${month}` : month;
}

export function photoRatio(photo: Photo): number {
  return photo.width / photo.height;
}
