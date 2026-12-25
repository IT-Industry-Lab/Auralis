import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { invalidatePublicProfile } from '@/entities/user';
import { PostError, usePublishPost } from '@/entities/post';
import { preparePhoto, renderPhoto } from '../lib/images';
import { invalidPhoto, validatePhotos, type Photo, type Step } from './photo';

export function useCreatePost(
  authorId: string,
  getAccessToken: () => string | null,
  close: () => void
) {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [selected, setSelected] = useState(0);
  const [description, setDescription] = useState('');
  const [step, setStep] = useState<Step>('Add Photo');
  const [previews, setPreviews] = useState<Blob[]>([]);
  const [error, setError] = useState('');
  const [confirmClose, setConfirmClose] = useState(false);
  const client = useQueryClient();
  const { mutateAsync, reset, isPending } = usePublishPost(authorId, getAccessToken);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  async function run(task: () => Promise<void>, message: string) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      await task();
    } catch {
      if (mounted.current) setError(message);
    } finally {
      lock.current = false;
      if (mounted.current) setBusy(false);
    }
  }
  async function add(files: File[]) {
    if (!files.length || lock.current) return;
    const message = validatePhotos(files, photos.length);
    if (message) {
      setError(message);
      return;
    }
    await run(async () => {
      const added: Photo[] = [];
      for (const file of files) added.push(await preparePhoto(file));
      if (!mounted.current) return;
      setPhotos([...photos, ...added]);
      setSelected(photos.length);
      setStep('Cropping');
    }, invalidPhoto);
  }
  function update(id: string, patch: Partial<Photo>) {
    setPhotos((current) =>
      current.map((photo) => (photo.id === id ? { ...photo, ...patch } : photo))
    );
  }
  function remove(i: number) {
    const next = photos.filter((_, index) => index !== i);
    setPhotos(next);
    setSelected(Math.max(0, Math.min(next.length - 1, i < selected ? selected - 1 : selected)));
    if (!next.length) setStep('Add Photo');
  }
  async function makePreviews(items: Photo[]) {
    const blobs: Blob[] = [];
    for (const photo of items) blobs.push(await renderPhoto(photo, false));
    return blobs;
  }
  function next() {
    if (step === 'Filters') {
      setStep('Publication');
      return;
    }
    return run(async () => {
      const blobs = await makePreviews(photos);
      if (mounted.current) {
        setPreviews(blobs);
        setStep('Filters');
      }
    }, 'Could not prepare your photos. Please try again.');
  }
  function requestClose() {
    if (lock.current) return;
    if (photos.length) setConfirmClose(true);
    else close();
  }
  function back() {
    if (step === 'Publication') setStep('Filters');
    else if (step === 'Filters') {
      setStep('Cropping');
      setPreviews([]);
    } else requestClose();
  }
  function publish() {
    return run(async () => {
      const exported: Blob[] = [];
      for (const [i, photo] of photos.entries())
        exported.push(photo.filter === 'Normal' ? previews[i] : await renderPhoto(photo, true));
      if (!mounted.current) return;
      const message = validatePhotos(exported, 0);
      if (message || !exported.length || description.length > 500) {
        setError(message || 'Choose a photo and use a description of up to 500 characters.');
        return;
      }
      try {
        await mutateAsync({ photos: exported, description });
        void invalidatePublicProfile(client, authorId);
      } catch (error) {
        if (!mounted.current) return;
        if (error instanceof PostError && error.status === 401) {
          setError('Your session has expired. Please sign in again.');
        } else if (error instanceof PostError && (error.status === 400 || error.status === 413)) {
          setError('Check the file size, photo format and description length.');
        } else {
          setError('Could not confirm publication. Check your profile before trying again.');
        }
        return;
      } finally {
        reset();
      }
      if (mounted.current) close();
    }, 'Could not prepare your photos. Please try again.');
  }
  return {
    photos,
    selected,
    setSelected,
    step,
    description,
    setDescription,
    previews,
    error,
    clearError: () => setError(''),
    busy,
    confirmClose,
    dismissClose: () => setConfirmClose(false),
    closeWithoutSaving: close,
    publishing: isPending,
    add,
    update,
    remove,
    back,
    next,
    requestClose,
    publish,
  };
}
export type CreatePostModel = ReturnType<typeof useCreatePost>;
