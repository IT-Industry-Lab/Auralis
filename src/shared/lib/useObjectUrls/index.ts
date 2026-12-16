import { useMemo, useState, useSyncExternalStore } from 'react';

const empty: string[] = [];

function createUrlStore(files: readonly Blob[]) {
  let urls = empty;
  return {
    snapshot: () => urls,
    subscribe(notify: () => void) {
      urls = files.map((blob) => URL.createObjectURL(blob));
      notify();
      return () => {
        urls.forEach((url) => URL.revokeObjectURL(url));
        urls = empty;
      };
    },
  };
}

// Crop and filter edits keep the same files, so they also keep the same browser URLs.
export function useObjectUrls(blobs: readonly Blob[]) {
  const [files, setFiles] = useState(blobs);
  if (files.length !== blobs.length || files.some((file, i) => file !== blobs[i])) setFiles(blobs);
  const store = useMemo(() => createUrlStore(files), [files]);
  return useSyncExternalStore(store.subscribe, store.snapshot, () => empty);
}
