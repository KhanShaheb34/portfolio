'use client';

import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';

function caption(src: string) {
  return src.split('/').at(-1)?.replace('.webp', '').replaceAll('-', ' ');
}

export default function Gallery({
  title,
  images,
}: {
  title: string;
  images: string[];
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [selected, setSelected] = useState(0);
  // Next keeps this page alive when the visitor leaves. A screenshot left
  // enlarged would come back open but no longer on top, and could not be
  // closed or opened again.
  useEffect(() => {
    const el = dialog.current;
    // A click on the backdrop reports the dialog itself, outside its box.
    // Escape and the Close button already cover the keyboard.
    const dismiss = (event: MouseEvent) => {
      const box = el?.getBoundingClientRect();
      if (
        box &&
        event.target === el &&
        (event.clientX < box.left ||
          event.clientX > box.right ||
          event.clientY < box.top ||
          event.clientY > box.bottom)
      ) {
        el?.close();
      }
    };
    el?.addEventListener('click', dismiss);
    return () => {
      el?.removeEventListener('click', dismiss);
      el?.close();
    };
  }, []);
  if (!images.length) {
    return null;
  }
  const portrait = images.every((src) =>
    src.startsWith('/projects/claudebar/')
  );
  return (
    <div>
      <h2 className="lab mb-3">Screenshots</h2>
      <div className="flex gap-2">
        {images.map((src, index) => (
          <a
            aria-label={`Enlarge ${title} ${caption(src)}`}
            className="group min-w-0 flex-1 no-underline"
            href={src}
            key={src}
            onClick={(event) => {
              if (
                event.metaKey ||
                event.ctrlKey ||
                event.shiftKey ||
                event.altKey
              ) {
                return;
              }
              event.preventDefault();
              setSelected(index);
              dialog.current?.showModal();
            }}
          >
            <span
              className={`relative block cursor-zoom-in overflow-hidden rounded-lg border border-hair bg-panel group-hover:border-ink ${portrait ? 'aspect-[41/51]' : 'aspect-[16/10]'}`}
            >
              <Image
                alt={`${title} ${caption(src)}`}
                className="object-contain"
                fill
                // The first one is the largest thing above the fold.
                preload={index === 0}
                sizes={
                  images.length === 1
                    ? '(max-width:760px) 95vw, 660px'
                    : '(max-width:760px) 48vw, 330px'
                }
                src={src}
              />
            </span>
            {images.length > 1 && (
              <span className="mt-1.5 block text-sm capitalize">
                {caption(src)}
              </span>
            )}
          </a>
        ))}
      </div>
      <dialog
        aria-label={`${title} screenshots`}
        className="m-auto max-h-[96dvh] w-[min(95vw,1280px)] max-w-none rounded-xl bg-bg p-3 text-ink backdrop:bg-black/70"
        ref={dialog}
      >
        <div className="relative h-[73dvh]">
          <Image
            alt={`${title} ${caption(images[selected])}`}
            className="object-contain"
            fill
            src={images[selected]}
            unoptimized
          />
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-x-4">
          {images.map((src, index) => (
            <button
              aria-pressed={selected === index}
              className="min-h-11 cursor-pointer capitalize underline-offset-4 aria-pressed:underline"
              key={src}
              onClick={() => setSelected(index)}
              type="button"
            >
              {caption(src)}
            </button>
          ))}
          <button
            className="ml-auto min-h-11 cursor-pointer rounded-full bg-ink px-5 text-bg"
            onClick={() => dialog.current?.close()}
            type="button"
          >
            Close
          </button>
        </div>
      </dialog>
    </div>
  );
}
