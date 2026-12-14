import Image from 'next/image';
import type { Post } from '@/entities/post';
import { Button } from '@/shared/ui/Button';
import { Modal } from '@/shared/ui/Modal';
import { PhotoImage } from '@/shared/ui/PhotoCarousel';
import { TextArea } from '@/shared/ui/TextArea';
import { useEditPost } from '../model/useEditPost';
import styles from './EditPost.module.css';

type Props = {
  post: Post;
  authorName: string;
  photoIndex: number;
  getAccessToken: () => string | null;
  onClose: () => void;
};

export function EditPost({ post, authorName, photoIndex, getAccessToken, onClose }: Props) {
  const model = useEditPost(post, getAccessToken, onClose);
  const photo = post.images[photoIndex] ?? post.images[0];
  return (
    <>
      <Modal wide label="Edit Post" onClose={model.requestClose}>
        <header className={styles.header}>
          <h2>Edit Post</h2>
          <button
            type="button"
            onClick={model.requestClose}
            disabled={model.isPending}
            aria-label="Close editor"
          >
            <Image src="/icons/close.svg" width={24} height={24} alt="" />
          </button>
        </header>
        <div className={styles.columns}>
          <div className={styles.photo}>
            <PhotoImage src={photo.url} alt="Post photo" sizes="(max-width: 680px) 94vw, 490px" />
          </div>
          <form className={styles.form} onSubmit={model.save} aria-busy={model.isPending}>
            <div className={styles.author}>
              <span aria-hidden="true">{authorName.slice(0, 1).toUpperCase()}</span>
              <strong>{authorName}</strong>
            </div>
            <TextArea
              label="Add publication descriptions"
              className={styles.description}
              value={model.description}
              maxLength={model.descriptionLimit}
              onChange={(event) => model.changeDescription(event.target.value)}
              readOnly={model.isPending}
              error={model.fieldError}
            />
            <small>
              {model.description.length}/{model.descriptionLimit}
            </small>
            {model.formError && <p role="alert">{model.formError}</p>}
            <Button className={styles.save} type="submit" disabled={!model.canSave}>
              {model.isPending ? 'Saving…' : 'Save Changes'}
            </Button>
          </form>
        </div>
      </Modal>
      {model.confirmClose && (
        <CloseEditPost onDiscard={model.discard} onCancel={model.keepEditing} />
      )}
    </>
  );
}

function CloseEditPost({ onDiscard, onCancel }: { onDiscard: () => void; onCancel: () => void }) {
  return (
    <Modal label="Close Post" onClose={onCancel} className={styles.prompt}>
      <header className={styles.header}>
        <h2>Close Post</h2>
        <button type="button" onClick={onCancel} aria-label="Close confirmation">
          <Image src="/icons/close.svg" width={24} height={24} alt="" />
        </button>
      </header>
      <div className={styles.confirmation}>
        <p>
          Do you really want to finish editing? If you close the changes you have made will not be
          saved
        </p>
        <div className={styles.actions}>
          <Button variant="outline" onClick={onDiscard}>
            Yes
          </Button>
          <Button onClick={onCancel}>No</Button>
        </div>
      </div>
    </Modal>
  );
}
