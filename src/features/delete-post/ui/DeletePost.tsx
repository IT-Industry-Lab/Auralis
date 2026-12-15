import Image from 'next/image';
import { Button } from '@/shared/ui/Button';
import { Modal } from '@/shared/ui/Modal';
import { useDeletePost, type DeletePostOptions } from '../model/useDeletePost';
import styles from './DeletePost.module.css';

export function DeletePost(props: DeletePostOptions) {
  const { cancel, confirm, isPending, canConfirm, error } = useDeletePost(props);

  return (
    <Modal small label="Delete Post" onClose={cancel}>
      <header className={styles.header}>
        <h2>Delete Post</h2>
        <button type="button" onClick={cancel} disabled={isPending} aria-label="Close confirmation">
          <Image src="/icons/close.svg" width={24} height={24} alt="" />
        </button>
      </header>
      <div className={styles.content}>
        <p>Are you sure you want to delete this post?</p>
        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
        <div className={styles.actions} aria-busy={isPending}>
          <Button variant="outline" onClick={confirm} disabled={!canConfirm}>
            {isPending ? 'Deleting…' : 'Yes'}
          </Button>
          <Button onClick={cancel} disabled={isPending}>
            No
          </Button>
        </div>
      </div>
    </Modal>
  );
}
