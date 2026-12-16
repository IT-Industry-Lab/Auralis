import Image from 'next/image';
import { useRef } from 'react';
import { Button } from '@/shared/ui/Button';
import { TextArea } from '@/shared/ui/TextArea';
import { PhotoCarousel } from '@/shared/ui/PhotoCarousel';
import { useObjectUrls } from '@/shared/lib/useObjectUrls';
import { filters, type Filter } from '../model/photo';
import { useCreatePost } from '../model/useCreatePost';
import { CropStep } from './CropStep';
import { Modal } from '@/shared/ui/Modal';
import { PhotoIcon } from './PhotoIcon';
import styles from './CreatePost.module.css';

export function CreatePost({
  authorId,
  authorName,
  getAccessToken,
  onClose,
}: {
  authorId: string;
  authorName: string;
  getAccessToken: () => string | null;
  onClose: () => void;
}) {
  const model = useCreatePost(authorId, getAccessToken, onClose);
  const urls = useObjectUrls(model.photos.map((photo) => photo.file));
  const previews = useObjectUrls(model.previews);
  const input = useRef<HTMLInputElement>(null);
  const choose = () => input.current?.click();
  const { step, selected, busy } = model;
  const first = step === 'Add Photo',
    last = step === 'Publication',
    wide = last || step === 'Filters';
  return (
    <>
      <Modal label={step} wide={wide} onClose={model.requestClose}>
        <header className={styles.header}>
          {!first && (
            <button aria-label="Back" onClick={model.back} disabled={busy}>
              ‹
            </button>
          )}
          <h2>{step}</h2>
          {first ? (
            <button aria-label="Close" onClick={model.requestClose} disabled={busy}>
              ×
            </button>
          ) : (
            <Button variant="text" disabled={busy} onClick={last ? model.publish : model.next}>
              {model.publishing ? 'Publishing…' : last ? 'Publish' : 'Next'}
            </Button>
          )}
        </header>
        <input
          hidden
          ref={input}
          aria-label="Choose photos"
          type="file"
          multiple
          accept="image/jpeg,image/png"
          onChange={(e) => {
            const files = Array.from(e.currentTarget.files ?? []);
            e.currentTarget.value = '';
            void model.add(files);
          }}
        />
        <fieldset className={styles.body} disabled={busy} aria-busy={busy}>
          {first && (
            <div className={styles.upload}>
              <div className={styles.placeholder} aria-hidden="true">
                <PhotoIcon size={48} />
              </div>
              <Button onClick={choose}>Select from Computer</Button>
            </div>
          )}
          {step === 'Cropping' && <CropStep model={model} urls={urls} choose={choose} />}
          {wide && (
            <div className={styles.columns}>
              <PhotoCarousel
                slides={previews.map((src, i) => ({
                  src,
                  filter: filters[model.photos[i].filter],
                }))}
                index={selected}
                onSelect={model.setSelected}
              />
              {last ? (
                <div className={styles.details}>
                  <div className={styles.author}>
                    <span>{authorName.slice(0, 1).toUpperCase()}</span>
                    {authorName}
                  </div>
                  <TextArea
                    label="Add publication descriptions"
                    maxLength={500}
                    placeholder="Text-area"
                    value={model.description}
                    onChange={(e) => model.setDescription(e.target.value)}
                  />
                  <small>{model.description.length}/500</small>
                </div>
              ) : (
                <div className={styles.filters}>
                  {(Object.keys(filters) as Filter[]).map((name) => (
                    <button
                      key={name}
                      aria-pressed={model.photos[selected].filter === name}
                      onClick={() => model.update(model.photos[selected].id, { filter: name })}
                    >
                      {previews[selected] && (
                        <Image
                          src={previews[selected]}
                          width={104}
                          height={104}
                          style={{ filter: filters[name] }}
                          alt=""
                        />
                      )}
                      {name}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </fieldset>
      </Modal>
      {model.confirmClose && (
        <Modal label="Close" small className={styles.confirmation} onClose={model.dismissClose}>
          <header className={styles.header}>
            <h2>Close</h2>
            <button aria-label="Close confirmation" onClick={model.dismissClose}>
              <Image src="/icons/close.svg" width={24} height={24} alt="" />
            </button>
          </header>
          <div className={styles.message}>
            <p>Do you really want to close the creation of a publication?</p>
            <p>If you close everything will be deleted</p>
            <div className={styles.actions}>
              <Button
                variant="outline"
                disabled={busy}
                onClick={model.dismissClose}
                title="Return to editing"
              >
                Discard
              </Button>
              <Button disabled={busy} onClick={model.closeWithoutSaving}>
                Close without saving
              </Button>
            </div>
          </div>
        </Modal>
      )}
      {model.error && (
        <Modal label="Error" small onClose={model.clearError}>
          <header className={styles.header}>
            <h2>Error</h2>
            <button aria-label="Close error" onClick={model.clearError}>
              ×
            </button>
          </header>
          <div className={styles.message} role="alert">
            <p>{model.error}</p>
            <div className={styles.actions}>
              <Button onClick={model.clearError}>OK</Button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
