import Image from 'next/image';
import { type ReactNode, useEffect, useState } from 'react';
import { Button } from '@/shared/ui/Button';
import styles from './PhotoCarousel.module.css';

type Props = {
  src: string;
  alt: string;
  sizes: string;
  draggable?: boolean;
  filter?: string;
  fallback?: ReactNode;
  onOpen?: () => void;
};

export function PhotoImage({ src, alt, sizes, draggable, filter, fallback, onOpen }: Props) {
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<'loading' | 'slow' | 'failed' | 'loaded'>('loading');

  function retry() {
    setStatus('loading');
    setAttempt((current) => current + 1);
  }

  useEffect(() => {
    if (status === 'failed' && attempt === 0 && fallback === undefined) {
      const timer = setTimeout(retry, 1000);
      return () => clearTimeout(timer);
    }
    if (status === 'loading' && !src.startsWith('blob:')) {
      const timer = setTimeout(() => setStatus('slow'), 45_000);
      return () => clearTimeout(timer);
    }
  }, [status, attempt, src, fallback]);

  if (fallback !== undefined && (status === 'failed' || status === 'slow')) return fallback;

  const canRetry = status === 'slow' || (status === 'failed' && attempt > 0);
  const photo = status !== 'failed' && (
    <Image
      key={attempt}
      fill
      unoptimized
      draggable={draggable}
      sizes={sizes}
      src={src}
      alt={onOpen ? '' : alt}
      style={{ filter }}
      onLoad={() => setStatus('loaded')}
      onError={() => setStatus('failed')}
    />
  );

  return (
    <>
      {onOpen ? (
        <button
          type="button"
          className={styles.open}
          aria-haspopup="dialog"
          aria-label={alt}
          onClick={onOpen}
          disabled={status !== 'loaded'}
        >
          {photo}
        </button>
      ) : (
        photo
      )}
      {status !== 'loaded' && !canRetry && (
        <span className={styles.skeleton} role="status" aria-label="Loading photo" />
      )}
      {canRetry && (
        <span className={styles.unavailable}>
          <Button
            className={styles.retry}
            variant="text"
            onClick={retry}
            aria-label="Retry photo"
            title="Retry photo"
          >
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M20 5v6h-6" />
              <path d="M20 11a8 8 0 1 0-2 6" />
            </svg>
          </Button>
        </span>
      )}
    </>
  );
}
