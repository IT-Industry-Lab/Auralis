import { useEffect, useRef, useState } from 'react';

const previewLines = 3;
const maxGrowth = 120;

// Measure at the card's actual width, reserving room for the action on the last line.
function fitPreview(probe: HTMLSpanElement, text: string) {
  const maxHeight = previewLines * parseFloat(getComputedStyle(probe).lineHeight);
  probe.textContent = text;
  if (probe.offsetHeight <= maxHeight) return null;

  probe.textContent = text + ' Hide';
  const growth = probe.offsetHeight - maxHeight;

  const chars = Array.from(text);
  let low = 0;
  let high = chars.length;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    probe.textContent = chars.slice(0, middle).join('') + '… Show\u00a0more';
    if (probe.offsetHeight > maxHeight) high = middle - 1;
    else low = middle;
  }
  return {
    preview: chars.slice(0, low).join('').trimEnd() + '…',
    growth: Math.min(growth, maxGrowth),
    scrollable: growth > maxGrowth,
  };
}

export function usePostPreview(text: string) {
  const probe = useRef<HTMLSpanElement>(null);
  const content = useRef<HTMLParagraphElement>(null);
  const [measurement, setMeasurement] = useState<{
    text: string;
    layout: ReturnType<typeof fitPreview>;
  }>();
  const [showFull, setShowFull] = useState(false);

  useEffect(() => {
    const element = probe.current;
    if (!element || !text) return;
    const observer = new ResizeObserver(() => {
      const layout = fitPreview(element, text);
      element.textContent = '';
      setMeasurement({ text, layout });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [text]);

  const layout = measurement?.text === text ? measurement.layout : null;
  const expanded = Boolean(layout) && showFull;
  return {
    probe,
    content,
    layout,
    expanded,
    toggle() {
      if (!expanded) content.current?.scrollTo(0, 0);
      setShowFull(!expanded);
    },
  };
}
