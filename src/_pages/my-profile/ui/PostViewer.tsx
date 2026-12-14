import Image from 'next/image';
import { useState } from 'react';
import { usePost, PostError, type Post } from '@/entities/post';
import { Button } from '@/shared/ui/Button';
import { Modal } from '@/shared/ui/Modal';
import { PhotoCarousel } from '@/shared/ui/PhotoCarousel';
import styles from './PostViewer.module.css';

export function PostViewer({
  post,
  authorName,
  onClose,
}: {
  post: Post;
  authorName: string;
  onClose: () => void;
}) {
  const detail = usePost(post);
  const missing = detail.error instanceof PostError && detail.error.status === 404;
  const [index, setIndex] = useState(0);

  return (
    <Modal label="My post" onClose={onClose} className={styles.viewer}>
      <button type="button" className={styles.close} aria-label="Close post" onClick={onClose}>
        <Image src="/icons/close.svg" width={24} height={24} alt="" />
      </button>
      {missing ? (
        <p role="alert">This post is no longer available.</p>
      ) : (
        <div className={styles.content}>
          <PhotoCarousel
            slides={detail.data.images.map(({ url }) => ({ src: url }))}
            index={index}
            onSelect={setIndex}
          />
          <section className={styles.details}>
            <header className={styles.author}>
              <span aria-hidden="true">{authorName.slice(0, 1).toUpperCase()}</span>
              <strong>{authorName}</strong>
            </header>
            {detail.data.description && <p>{detail.data.description}</p>}
            {detail.isError && (
              <Button variant="text" onClick={() => void detail.refetch()}>
                Could not refresh post. Try again
              </Button>
            )}
          </section>
        </div>
      )}
    </Modal>
  );
}
