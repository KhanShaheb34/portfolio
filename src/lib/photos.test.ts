import { expect, test } from 'bun:test';
import { readdirSync } from 'node:fs';
import sharp from 'sharp';
import { formatMonth } from './dates';
import { getAllPhotos, photoCaption } from './photos';

const FOLDER = 'public/photos';
const SAYS_IT_IS_A_PHOTO = /\b(image|picture|photo)/i;
const YEAR_AND_MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

test('every photo file is on the page, and once only', () => {
  const listed = getAllPhotos().map((photo) => photo.src);
  const files = readdirSync(FOLDER).map((file) => `/photos/${file}`);
  expect([...listed].sort()).toEqual(files.sort());
});

test('photo files carry no camera data and have the size the page expects', async () => {
  const found = await Promise.all(
    getAllPhotos().map(async (photo) => {
      const file = await sharp(`public${photo.src}`).metadata();
      return {
        src: photo.src,
        format: file.format,
        width: file.width,
        height: file.height,
        // EXIF is where a camera writes the place. XMP and IPTC can too.
        hidden: Boolean(file.exif ?? file.xmp ?? file.iptc),
      };
    })
  );
  expect(found).toEqual(
    getAllPhotos().map(({ src, width, height }) => ({
      src,
      format: 'webp',
      width,
      height,
      hidden: false,
    }))
  );
});

test('every photo is described and dated', () => {
  const photos = getAllPhotos();
  expect(photos.filter((p) => SAYS_IT_IS_A_PHOTO.test(p.alt))).toEqual([]);
  expect(photos.filter((p) => !YEAR_AND_MONTH.test(p.date))).toEqual([]);
  expect(new Set(photos.map((p) => p.alt)).size).toBe(photos.length);
});

test('a caption gives the place when it is known, and never splits the date', () => {
  const [photo] = getAllPhotos();
  const dated = { ...photo, date: '2026-10' };
  expect(photoCaption({ ...dated, place: undefined })).toBe(
    'October\u00a02026'
  );
  expect(photoCaption({ ...dated, place: 'Sylhet' })).toBe(
    'Sylhet, October\u00a02026'
  );
});

test('a month is read from a date with or without a day', () => {
  expect(formatMonth('2026-10')).toBe('October 2026');
  expect(formatMonth('2026-10-29')).toBe('October 2026');
  expect(formatMonth('soon')).toBe('soon');
});
