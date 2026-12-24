import Image from 'next/image';
import Link from 'next/link';
import { PhotoImage } from './PhotoImage';
import useEmblaCarousel from 'embla-carousel-react';
import { useEffect, useRef } from 'react';
import styles from './PhotoCarousel.module.css';

type Props = {
  photoLink?: { href: string; label: string; onOpen: () => void };
  compact?: boolean;
  slides: { src: string; filter?: string }[];
  index: number;
  onSelect: (index: number) => void;
};
export function PhotoCarousel({ slides, index, onSelect, compact = false, photoLink }: Props) {
  const start = useRef<{ x: number; y: number } | null>(null);
  const canSlide = slides.length > 1;
  const [ref, api] = useEmblaCarousel({ loop: compact });
  useEffect(() => {
    if (!api) return;
    const select = () => onSelect(api.selectedScrollSnap());
    api.on('select', select);
    return () => {
      api.off('select', select);
    };
  }, [api, onSelect]);
  useEffect(() => {
    if (!api) return;
    const syncIndex = () => {
      if (api.selectedScrollSnap() !== index) api.scrollTo(index, true);
    };
    syncIndex();
    api.on('reInit', syncIndex);
    return () => {
      api.off('reInit', syncIndex);
    };
  }, [api, index]);
  return (
    <div className={styles.carousel} data-compact={compact} aria-label="Photos">
      <div ref={canSlide ? ref : undefined} className={styles.viewport}>
        <div className={styles.track}>
          {slides.map(({ src, filter }, i) => (
            <div className={styles.slide} key={src}>
              {photoLink && i === index && (
                <Link
                  className={styles['photo-link']}
                  href={photoLink.href}
                  aria-label={photoLink.label}
                  aria-haspopup="dialog"
                  draggable={false}
                  prefetch={false}
                  onPointerDown={(event) => {
                    start.current = { x: event.clientX, y: event.clientY };
                  }}
                  onClick={(event) => {
                    const point = start.current;
                    if (
                      event.detail &&
                      point &&
                      Math.hypot(event.clientX - point.x, event.clientY - point.y) > 6
                    ) {
                      event.preventDefault();
                    }
                  }}
                  onNavigate={(event) => {
                    event.preventDefault();
                    photoLink.onOpen();
                  }}
                />
              )}
              <PhotoImage
                draggable={canSlide ? undefined : false}
                sizes={
                  compact
                    ? '(max-width: 460px) 100vw, (max-width: 980px) 50vw, 234px'
                    : '(max-width: 700px) 90vw, 490px'
                }
                src={src}
                alt={`Photo ${i + 1} of ${slides.length}`}
                filter={filter}
              />
            </div>
          ))}
        </div>
      </div>
      {canSlide && (
        <>
          {(compact || index > 0) && (
            <button
              type="button"
              className={styles.prev}
              aria-label="Previous photo"
              onClick={() => api?.scrollPrev()}
            >
              <Image src="/icons/date-picker/chevron.svg" width={24} height={24} alt="" />
            </button>
          )}
          {(compact || index < slides.length - 1) && (
            <button
              type="button"
              className={styles.next}
              aria-label="Next photo"
              onClick={() => api?.scrollNext()}
            >
              <Image src="/icons/date-picker/chevron.svg" width={24} height={24} alt="" />
            </button>
          )}
          <div className={styles.dots}>
            {slides.map(({ src }, i) => (
              <button
                type="button"
                key={src}
                aria-label={`Show photo ${i + 1}`}
                aria-pressed={i === index}
                onClick={() => api?.scrollTo(i)}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
