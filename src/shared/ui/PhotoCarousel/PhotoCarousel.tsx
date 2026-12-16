import Image from 'next/image';
import { PhotoImage } from './PhotoImage';
import useEmblaCarousel from 'embla-carousel-react';
import { useEffect } from 'react';
import styles from './PhotoCarousel.module.css';

type Props = {
  slides: { src: string; filter?: string }[];
  index: number;
  onSelect: (index: number) => void;
};
export function PhotoCarousel({ slides, index, onSelect }: Props) {
  const [ref, api] = useEmblaCarousel({ loop: false });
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
    <div className={styles.carousel} aria-label="Photos">
      <div ref={ref} className={styles.viewport}>
        <div className={styles.track}>
          {slides.map(({ src, filter }, i) => (
            <div className={styles.slide} key={src}>
              <PhotoImage
                sizes="(max-width: 700px) 90vw, 490px"
                src={src}
                alt={`Photo ${i + 1} of ${slides.length}`}
                filter={filter}
              />
            </div>
          ))}
        </div>
      </div>
      {slides.length > 1 && (
        <>
          {index > 0 && (
            <button
              type="button"
              className={styles.prev}
              aria-label="Previous photo"
              onClick={() => api?.scrollPrev()}
            >
              <Image src="/icons/date-picker/chevron.svg" width={24} height={24} alt="" />
            </button>
          )}
          {index < slides.length - 1 && (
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
