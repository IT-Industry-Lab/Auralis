'use client';

import Image from 'next/image';
import Cropper, { type Area, type Point } from 'react-easy-crop';
import { useEffect, useRef, useState } from 'react';
import { deleteProfileAvatar, ProfileApiError, uploadProfileAvatar } from '@/entities/profile';
import { getAccessToken } from '@/features/auth';
import { Account } from '@/assets/icons';
import { Button } from '@/shared/ui/Button';
import { Modal } from '@/shared/ui/Modal';
import styles from './ProfileAvatar.module.css';

const maxAvatarSize = 10 * 1024 * 1024;

async function cropImage(imageUrl: string, area: Area) {
  const image = new window.Image();
  image.src = imageUrl;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = area.width;
  canvas.height = area.height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Image processing is unavailable.');
  context.drawImage(image, area.x, area.y, area.width, area.height, 0, 0, area.width, area.height);
  try {
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error('Could not prepare the photo.'))),
        'image/jpeg',
        0.92
      )
    );
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

function errorMessage(error: unknown) {
  if (error instanceof ProfileApiError && (error.status === 400 || error.status === 413))
    return ' The photo must be less than 10 MB and have JPEG or PNG format.';
  if (error instanceof ProfileApiError && error.status === 401)
    return 'Your session has expired. Please sign in again.';
  return 'Could not update your profile photo. Please try again.';
}

export function ProfileAvatar({
  avatarUrl,
  onChanged,
}: {
  avatarUrl?: string;
  onChanged: () => Promise<void>;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [sourceUrl, setSourceUrl] = useState('');
  const [crop, setCrop] = useState<Point>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [cropArea, setCropArea] = useState<Area | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    return () => {
      if (sourceUrl) URL.revokeObjectURL(sourceUrl);
    };
  }, [sourceUrl]);

  function closeUpload(force = false) {
    if (busy && !force) return;
    setUploadOpen(false);
    setSourceUrl('');
    setError('');
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setCropArea(null);
    if (inputRef.current) inputRef.current.value = '';
  }

  function selectFile(file?: File) {
    if (!file) return;
    if (inputRef.current) inputRef.current.value = '';
    setError('');
    if (!['image/jpeg', 'image/png'].includes(file.type)) {
      setSourceUrl('');
      setError('The format of the uploaded photo must be\nPNG and JPEG');
      return;
    }
    if (file.size >= maxAvatarSize) {
      setSourceUrl('');
      setError(' Photo size must be less than 10 MB!');
      return;
    }
    setSourceUrl(URL.createObjectURL(file));
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setCropArea(null);
  }

  async function saveAvatar() {
    if (!sourceUrl || !cropArea || busy) return;
    setBusy(true);
    setError('');
    try {
      const blob = await cropImage(sourceUrl, cropArea);
      const file = new File([blob], 'avatar.jpg', { type: 'image/jpeg' });
      await uploadProfileAvatar(file, getAccessToken());
      await onChanged();
      setBusy(false);
      closeUpload(true);
    } catch (saveError) {
      setError(errorMessage(saveError));
    } finally {
      setBusy(false);
    }
  }

  async function confirmDelete() {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await deleteProfileAvatar(getAccessToken());
      await onChanged();
      setDeleteOpen(false);
    } catch (deleteError) {
      setError(errorMessage(deleteError));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className={styles.avatar}>
        {avatarUrl ? (
          <Image
            key={avatarUrl}
            src={avatarUrl}
            alt="Profile photo"
            fill
            unoptimized
            sizes="192px"
          />
        ) : (
          <Account aria-hidden="true" />
        )}
        {avatarUrl && (
          <button
            className={styles['remove-photo']}
            type="button"
            aria-label="Delete profile photo"
            onClick={() => {
              setError('');
              setDeleteOpen(true);
            }}
          >
            <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true">
              <path
                d="M9 1L1 9M1 1L9 9"
                stroke="currentColor"
                strokeWidth="1.3"
                strokeLinecap="round"
              />
            </svg>
          </button>
        )}
      </div>
      <Button
        type="button"
        variant="outline"
        onClick={() => {
          setError('');
          setUploadOpen(true);
        }}
      >
        Select Profile Photo
      </Button>
      <input
        ref={inputRef}
        className={styles['file-input']}
        type="file"
        accept="image/jpeg,image/png"
        aria-label="Select a profile photo"
        onChange={(event) => selectFile(event.currentTarget.files?.[0])}
      />

      {uploadOpen && (
        <Modal
          label="Add a Profile Photo"
          onClose={() => closeUpload()}
          className={styles['upload-dialog']}
        >
          <header className={styles.header}>
            <h2>Add a Profile Photo</h2>
            <button type="button" aria-label="Close" onClick={() => closeUpload()} disabled={busy}>
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                <path
                  d="M13 1L1 13M1 1L13 13"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          </header>
          <div className={`${styles['upload-content']} ${sourceUrl ? styles['has-photo'] : ''}`}>
            {error && (
              <div className={styles.error} role="alert">
    <span>
      <strong>Error!</strong> {error}
    </span>
              </div>
            )}
            {sourceUrl ? (
              <div className={styles['crop-area']}>
                <Cropper
                  image={sourceUrl}
                  crop={crop}
                  zoom={zoom}
                  aspect={1}
                  cropShape="round"
                  showGrid={false}
                  cropSize={{ width: 292, height: 292 }}
                  objectFit="cover"
                  onCropChange={setCrop}
                  onZoomChange={setZoom}
                  onCropComplete={(_, area) => setCropArea(area)}
                />
              </div>
            ) : (
              <div className={styles['empty-photo']} aria-hidden="true">
                <Account />
              </div>
            )}
            {sourceUrl && (
              <label className={styles['zoom-control']}>
                <span>Zoom</span>
                <input
                  type="range"
                  min="1"
                  max="3"
                  step="0.05"
                  value={zoom}
                  onChange={(event) => setZoom(Number(event.currentTarget.value))}
                />
              </label>
            )}
            {!sourceUrl && (
              <Button type="button" disabled={busy} onClick={() => inputRef.current?.click()}>
                Select from Computer
              </Button>
            )}
            {sourceUrl && (
              <Button type="button" disabled={busy || !cropArea} onClick={() => void saveAvatar()}>
                {busy ? 'Saving…' : 'Save'}
              </Button>
            )}
          </div>
        </Modal>
      )}

      {deleteOpen && (
        <Modal
          small
          label="Delete Photo"
          onClose={() => !busy && setDeleteOpen(false)}
          className={styles['delete-dialog']}
        >
          <header className={styles.header}>
            <h2>Delete Photo</h2>
            <button
              type="button"
              aria-label="Close"
              onClick={() => setDeleteOpen(false)}
              disabled={busy}
            >
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                <path
                  d="M13 1L1 13M1 1L13 13"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          </header>
          <div className={styles['delete-content']}>
            <p>Are you sure you want to delete the photo?</p>
            {error && (
              <div className={styles.error} role="alert">
    <span>
      <strong>Error!</strong> {error}
    </span>
              </div>
            )}
            <div className={styles.actions}>
              <Button variant="outline" disabled={busy} onClick={() => setDeleteOpen(false)}>
                No
              </Button>
              <Button disabled={busy} onClick={() => void confirmDelete()}>
                Yes
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
