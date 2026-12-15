'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import styles from './layout.module.css';

const scrollKeys = new Set(['Home', 'End', 'PageUp', 'PageDown', 'ArrowUp', 'ArrowDown', ' ']);

export function PageContent({ children }: { children: ReactNode }) {
  const main = useRef<HTMLElement>(null);

  useEffect(() => {
    // Route native scroll keys to the viewport only when no control has focus.
    function focusForScroll(event: KeyboardEvent) {
      if (
        event.target === document.body &&
        scrollKeys.has(event.key) &&
        !event.defaultPrevented &&
        !event.altKey &&
        !event.ctrlKey &&
        !event.metaKey
      ) {
        main.current?.focus({ preventScroll: true });
      }
    }

    document.addEventListener('keydown', focusForScroll);
    return () => document.removeEventListener('keydown', focusForScroll);
  }, []);

  return (
    <main ref={main} className={styles.main} tabIndex={0}>
      <div className={styles.content}>{children}</div>
    </main>
  );
}
