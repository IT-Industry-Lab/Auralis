import Image from 'next/image';
import Cropper from 'react-easy-crop';
import { Search } from '@/assets/icons';
import { PhotoIcon } from './PhotoIcon';
import { maxPhotos } from '../model/photo';
import { useState } from 'react';
import type { CreatePostModel } from '../model/useCreatePost';
import styles from './CreatePost.module.css';

export function CropStep({
  model,
  urls,
  choose,
}: {
  model: CreatePostModel;
  urls: string[];
  choose: () => void;
}) {
  const [tool, setTool] = useState<'aspect' | 'zoom' | 'photos' | null>(null);
  const { photos, selected, update } = model;
  const photo = photos[selected];
  if (!photo || !urls[selected]) return null;
  const toggle = (value: NonNullable<typeof tool>) => setTool(tool === value ? null : value);
  return (
    <div className={styles.crop}>
      <Cropper
        key={photo.id}
        image={urls[selected]}
        aspect={photo.aspect}
        crop={photo.crop}
        zoom={photo.zoom}
        showGrid={false}
        onCropChange={(crop) => update(photo.id, { crop })}
        onZoomChange={(zoom) => update(photo.id, { zoom })}
        onCropComplete={(_, area) => update(photo.id, { area })}
      />
      {selected > 0 && (
        <button
          className={styles.left}
          aria-label="Previous photo"
          onClick={() => model.setSelected(selected - 1)}
        >
          <Image src="/icons/date-picker/chevron.svg" width={24} height={24} alt="" />
        </button>
      )}
      {selected < photos.length - 1 && (
        <button
          className={styles.right}
          aria-label="Next photo"
          onClick={() => model.setSelected(selected + 1)}
        >
          <Image src="/icons/date-picker/chevron.svg" width={24} height={24} alt="" />
        </button>
      )}
      <div className={styles.tools}>
        <div className={styles.controls}>
          {tool === 'aspect' && (
            <div className={styles.pop}>
              {Object.entries({
                Original: photo.width / photo.height,
                '1:1': 1,
                '4:5': 0.8,
                '16:9': 16 / 9,
              }).map(([label, aspect]) => (
                <button
                  key={label}
                  aria-pressed={aspect === photo.aspect}
                  onClick={() => {
                    update(photo.id, { aspect, crop: { x: 0, y: 0 }, zoom: 1 });
                    setTool(null);
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
          {tool === 'zoom' && (
            <div className={styles.pop}>
              <input
                aria-label="Photo zoom"
                type="range"
                min="1"
                max="3"
                step=".05"
                value={photo.zoom}
                onChange={(e) => update(photo.id, { zoom: Number(e.target.value) })}
              />
            </div>
          )}
          <button
            aria-label="Aspect ratio"
            aria-expanded={tool === 'aspect'}
            onClick={() => toggle('aspect')}
          >
            ⤢
          </button>
          <button aria-label="Zoom" aria-expanded={tool === 'zoom'} onClick={() => toggle('zoom')}>
            <Search aria-hidden="true" width={22} height={22} />
          </button>
        </div>
        {photos.length > 1 && (
          <div className={styles.indicators}>
            {photos.map((item, i) => (
              <button
                key={item.id}
                aria-label={`Select photo ${i + 1}`}
                aria-pressed={i === selected}
                onClick={() => model.setSelected(i)}
              >
                •
              </button>
            ))}
          </div>
        )}
        <div className={styles.controls}>
          {tool === 'photos' && (
            <div className={styles.tray}>
              {photos.map((item, i) => (
                <div key={item.id} className={styles.thumb}>
                  <button
                    aria-label={`Edit photo ${i + 1}`}
                    aria-pressed={selected === i}
                    onClick={() => model.setSelected(i)}
                  >
                    {urls[i] && <Image src={urls[i]} width={64} height={64} alt="" />}
                  </button>
                  <button aria-label={`Remove photo ${i + 1}`} onClick={() => model.remove(i)}>
                    ×
                  </button>
                </div>
              ))}
              {photos.length < maxPhotos && (
                <button aria-label="Add photos" onClick={choose}>
                  ＋
                </button>
              )}
            </div>
          )}
          <button
            aria-label="Photo gallery"
            aria-expanded={tool === 'photos'}
            onClick={() => toggle('photos')}
          >
            <PhotoIcon />
          </button>
        </div>
      </div>
    </div>
  );
}
