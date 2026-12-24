'use client';

import Image from 'next/image';
import {
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
  useRef,
  useState,
} from 'react';
import {
  getAllPhotos,
  getPhotoGroups,
  type Photo,
  photoCaption,
  photoRatio,
} from '@/lib/photos';
import PhotoViewer from './PhotoViewer';

/** The content column at its widest, in px. */
const COLUMN = 1036;
/** The window width at which the column stops growing. */
const COLUMN_FULL_AT = 1180;
/** The same column on a phone, as a percentage of the window. */
const PHONE_COLUMN = 95;
const PERCENT = 100;

const isUpright = (photo: Photo) => photo.height > photo.width;

/**
 * On a phone a wide photo takes the whole width and uprights share a line in
 * twos, split so that both come out the same height. An upright with no
 * partner takes the whole width as well. Returns its part of the line, 0 to 1.
 */
function phoneShare(row: Photo[], photo: Photo): number {
  const uprights = row.filter(isUpright);
  const at = uprights.indexOf(photo);
  if (at < 0 || uprights.length % 2 === 1) {
    return 1;
  }
  const partner = uprights.at(at % 2 === 0 ? at + 1 : at - 1) ?? photo;
  return photoRatio(photo) / (photoRatio(photo) + photoRatio(partner));
}

/** That part as a width, less its half of the gap between the two. */
function phoneWidth(share: number): string {
  // A pixel short, so that rounding never pushes the second to a new line.
  return share === 1 ? '100%' : `calc(${share} * (100% - 12px) - 1px)`;
}

/** How wide the browser should expect it to be, so it fetches no more. */
function sizesFor(row: Photo[], photo: Photo): string {
  const all = row.reduce((sum, item) => sum + photoRatio(item), 0);
  const share = photoRatio(photo) / all;
  const phone = `${Math.ceil(phoneShare(row, photo) * PHONE_COLUMN)}vw`;
  return `(max-width:760px) ${phone}, (max-width:${COLUMN_FULL_AT}px) ${Math.ceil(share * PERCENT)}vw, ${Math.ceil(share * COLUMN)}px`;
}

/** Every photo at its own shape, in rows of one height, and one enlarged. */
export default function PhotoWall() {
  const dialog = useRef<HTMLDialogElement>(null);
  // Nothing until a photo is opened, so nothing large is fetched before.
  const [selected, setSelected] = useState<number | null>(null);
  const photos = getAllPhotos();
  const first = photos.at(0)?.src;

  const enlarge = (event: ReactMouseEvent<HTMLAnchorElement>, photo: Photo) => {
    // A new tab or window was asked for: let the link do that.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return;
    }
    event.preventDefault();
    setSelected(photos.indexOf(photo));
    dialog.current?.showModal();
  };

  return (
    <>
      {getPhotoGroups().map((group) => (
        <section className="flex flex-col gap-4" key={group.question}>
          <h2 className="m-0 font-normal text-[0.9375rem] text-muted leading-[1.375rem]">
            {group.question}
          </h2>
          <div className="flex flex-col gap-6 phone:gap-5">
            {group.rows.map((row) => (
              <div
                className="flex phone:flex-wrap gap-4 phone:gap-x-3 phone:gap-y-5"
                data-photo-row
                key={row.at(0)?.src}
              >
                {row.map((photo) => (
                  // Growing in proportion to its shape is what gives every
                  // photo in the row the same height without cropping any.
                  <figure
                    className="m-0 min-w-0 basis-0 phone:basis-(--phone)"
                    key={photo.src}
                    style={
                      {
                        flexGrow: photoRatio(photo),
                        '--phone': phoneWidth(phoneShare(row, photo)),
                      } as CSSProperties
                    }
                  >
                    <a
                      aria-label={`Enlarge: ${photo.alt}`}
                      className="block cursor-zoom-in overflow-hidden rounded-md"
                      data-photo={photo.src}
                      href={photo.src}
                      onClick={(event) => enlarge(event, photo)}
                      style={{ backgroundColor: photo.tone }}
                    >
                      <Image
                        alt={photo.alt}
                        className="block h-auto w-full"
                        height={photo.height}
                        // The first one is the largest thing above the fold.
                        preload={photo.src === first}
                        sizes={sizesFor(row, photo)}
                        src={photo.src}
                        width={photo.width}
                      />
                    </a>
                    <figcaption className="mt-2 text-muted text-sm">
                      {photoCaption(photo)}
                    </figcaption>
                  </figure>
                ))}
              </div>
            ))}
          </div>
        </section>
      ))}
      <PhotoViewer
        dialog={dialog}
        onSelect={setSelected}
        photos={photos}
        selected={selected}
      />
    </>
  );
}
