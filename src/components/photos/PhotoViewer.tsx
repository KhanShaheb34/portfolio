'use client';

import Image from 'next/image';
import { type RefObject, useCallback, useEffect } from 'react';
import { type Photo, photoCaption, photoRatio } from '@/lib/photos';

/** How far a finger travels sideways before it counts as a swipe, in px. */
const SWIPE = 48;

const BUTTON =
  'min-h-11 cursor-pointer px-2 phone:first-of-type:-ml-2 underline-offset-4 hover:text-hover hover:underline';

/**
 * One photo as large as the window allows. Closes the way the project
 * screenshots do: Escape, the Close button, a click outside the photo, or
 * leaving the page.
 */
export default function PhotoViewer({
  dialog,
  photos,
  selected,
  onSelect,
}: {
  dialog: RefObject<HTMLDialogElement | null>;
  photos: Photo[];
  selected: number;
  onSelect: (index: number) => void;
}) {
  const photo = photos.at(selected);

  // Round the ends: after the last comes the first.
  const step = useCallback(
    (by: number) => onSelect((selected + by + photos.length) % photos.length),
    [onSelect, photos.length, selected]
  );

  // Next keeps this page alive when the visitor leaves. A photo left enlarged
  // would come back open but no longer on top, and could not be closed.
  useEffect(() => {
    const el = dialog.current;
    return () => el?.close();
  }, [dialog]);

  useEffect(() => {
    const el = dialog.current;
    if (!el) {
      return;
    }
    let from: number | null = null;
    const key = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight') {
        step(1);
      } else if (event.key === 'ArrowLeft') {
        step(-1);
      }
    };
    const click = (event: MouseEvent) => {
      if (
        event.target instanceof Element &&
        !event.target.closest('[data-keep-open]')
      ) {
        el.close();
      }
    };
    const down = (event: PointerEvent) => {
      from =
        event.pointerType === 'touch' && event.isPrimary ? event.clientX : null;
    };
    const up = (event: PointerEvent) => {
      const zoomedIn = (window.visualViewport?.scale ?? 1) > 1;
      if (from === null || !event.isPrimary || zoomedIn) {
        return;
      }
      const moved = event.clientX - from;
      from = null;
      if (Math.abs(moved) > SWIPE) {
        step(moved < 0 ? 1 : -1);
      }
    };
    // The visitor may have moved on from the photo they opened: put them back
    // beside the one they were looking at last.
    const closed = () => {
      const src = photos.at(selected)?.src;
      document.querySelector<HTMLElement>(`[data-photo="${src}"]`)?.focus();
    };
    el.addEventListener('keydown', key);
    el.addEventListener('click', click);
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    el.addEventListener('close', closed);
    return () => {
      el.removeEventListener('keydown', key);
      el.removeEventListener('click', click);
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('close', closed);
    };
  }, [dialog, photos, selected, step]);

  if (!photo) {
    return null;
  }

  return (
    <dialog
      aria-label="Enlarged photo"
      className="m-0 h-dvh max-h-none w-screen max-w-none touch-pan-y touch-pinch-zoom flex-col bg-bg p-[clamp(12px,2.5vw,32px)] pb-[max(12px,env(safe-area-inset-bottom))] text-ink open:flex"
      ref={dialog}
    >
      <div className="flex min-h-0 flex-1 items-center justify-center">
        <Image
          alt={photo.alt}
          className="block h-auto rounded-md"
          data-keep-open
          height={photo.height}
          key={photo.src}
          sizes="100vw"
          src={photo.src}
          style={{
            aspectRatio: photoRatio(photo),
            backgroundColor: photo.tone,
            // As wide as the window, unless that would make it too tall.
            width: `min(100%, calc((100dvh - 8rem) * ${photoRatio(photo)}))`,
          }}
          width={photo.width}
        />
      </div>
      <div
        className="mt-3 flex flex-wrap items-center gap-x-4 text-base"
        data-keep-open
      >
        <p aria-live="polite" className="m-0 mr-auto phone:basis-full">
          <span className="sr-only">{photo.alt}. </span>
          {photoCaption(photo)}{' '}
          <span className="ml-2 text-muted">
            {selected + 1} of {photos.length}
          </span>
        </p>
        <button className={BUTTON} onClick={() => step(-1)} type="button">
          Previous
        </button>
        <button className={BUTTON} onClick={() => step(1)} type="button">
          Next
        </button>
        <button
          className="phone:ml-auto min-h-11 cursor-pointer rounded-full bg-ink px-5 text-bg"
          onClick={() => dialog.current?.close()}
          type="button"
        >
          Close
        </button>
      </div>
    </dialog>
  );
}
