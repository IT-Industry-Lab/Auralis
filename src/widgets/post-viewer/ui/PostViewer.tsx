import Image from 'next/image';
import { BookmarkOutline } from '@/assets/icons';
import type { Post } from '@/entities/post';
import { getAccessToken } from '@/features/auth';
import { DeletePost } from '@/features/delete-post';
import { EditPost } from '@/features/edit-post';
import { Button } from '@/shared/ui/Button';
import { Modal } from '@/shared/ui/Modal';
import { PhotoCarousel, PhotoImage } from '@/shared/ui/PhotoCarousel';
import { usePostViewer } from '../model/usePostViewer';
import { PostActionsMenu } from './PostActionsMenu';
import styles from './PostViewer.module.css';

type Props = {
  postId: number | null;
  authorId: string;
  preview?: Post;
  viewerId?: string;
  checking: boolean;
  authorName: string;
  avatarUrl?: string;
  onClose: () => void;
};

function ClosePost({ onClose }: Pick<Props, 'onClose'>) {
  return (
    <button type="button" className={styles.close} aria-label="Close post" onClick={onClose}>
      <Image src="/icons/close.svg" width={24} height={24} alt="" />
    </button>
  );
}

function Avatar({ authorName, avatarUrl }: Pick<Props, 'authorName' | 'avatarUrl'>) {
  const initial = authorName.slice(0, 1).toUpperCase();
  return (
    <span className={styles.avatar} aria-hidden="true">
      {avatarUrl ? (
        <PhotoImage key={avatarUrl} src={avatarUrl} sizes="36px" alt="" fallback={initial} />
      ) : (
        initial
      )}
    </span>
  );
}

function MissingPost({ onClose, owner = false }: Pick<Props, 'onClose'> & { owner?: boolean }) {
  return (
    <Modal label={owner ? 'My post' : 'Post'} className={styles.message} onClose={onClose}>
      <ClosePost onClose={onClose} />
      <p role="alert">This post is no longer available.</p>
    </Modal>
  );
}

export function PostViewer(props: Props) {
  if (props.postId === null) return <MissingPost onClose={props.onClose} />;
  return <PostDetails {...props} postId={props.postId} />;
}

function PostDetails({
  postId,
  authorId,
  preview,
  viewerId,
  checking,
  authorName,
  avatarUrl,
  onClose,
}: Props & { postId: number }) {
  const view = usePostViewer(postId, authorId, viewerId, preview);
  const { post, index, setIndex, setAction } = view;
  if (view.missing) return <MissingPost onClose={onClose} owner={view.owner} />;

  if (view.action === 'edit' && post) {
    return (
      <EditPost
        post={post}
        authorName={authorName}
        photoIndex={index}
        getAccessToken={getAccessToken}
        onClose={() => setAction(null)}
      />
    );
  }

  return (
    <>
      <Modal label={view.owner ? 'My post' : 'Post'} onClose={onClose} className={styles.viewer}>
        <ClosePost onClose={onClose} />
        <div className={styles.content}>
          {post ? (
            <PhotoCarousel
              slides={post.images.map(({ url }) => ({ src: url }))}
              index={index}
              onSelect={setIndex}
            />
          ) : (
            <div className={styles.loading} aria-busy={!view.failed}>
              {!view.failed && <span role="status">Loading post…</span>}
            </div>
          )}
          <section className={styles.details}>
            <header className={styles.author}>
              <Avatar authorName={authorName} avatarUrl={avatarUrl} />
              <strong>{authorName}</strong>
              {checking && (
                <span
                  className={styles.pending}
                  role="status"
                  aria-label="Checking post permissions"
                />
              )}
              {view.canManage && (
                <PostActionsMenu
                  onEdit={() => setAction('edit')}
                  onDelete={() => setAction('delete')}
                />
              )}
            </header>
            <div className={styles.discussion}>
              {post?.description && (
                <div className={styles.caption}>
                  <Avatar authorName={authorName} avatarUrl={avatarUrl} />
                  <div>
                    <p>
                      <strong>{authorName}</strong> <span>{post.description}</span>
                    </p>
                    {view.relativeTime && (
                      <time dateTime={post.createdAt}>{view.relativeTime}</time>
                    )}
                  </div>
                </div>
              )}
              {view.failed && (
                <Button variant="text" onClick={view.retry}>
                  Could not refresh post. Try again
                </Button>
              )}
            </div>
            {post && (
              <footer className={styles.footer}>
                {viewerId && (
                  <div className={styles.tools} aria-hidden="true">
                    <svg
                      width="24"
                      height="24"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <path d="M12 21 3.5 12.5C-2 6 6 0 12 6c6-6 14 0 8.5 6.5Z" />
                    </svg>
                    <svg
                      width="24"
                      height="24"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinejoin="round"
                    >
                      <path d="m2 10 20-8-8 20-3-9-9-3Zm9 3L22 2" />
                    </svg>
                    <BookmarkOutline width={24} height={24} />
                  </div>
                )}
                <span>— Likes</span>
                {view.date && <time dateTime={post.createdAt}>{view.date}</time>}
                {viewerId && (
                  <div className={styles.comment}>
                    <input disabled placeholder="Add a Comment..." aria-label="Add a Comment" />
                    <Button disabled variant="text">
                      Publish
                    </Button>
                  </div>
                )}
              </footer>
            )}
          </section>
        </div>
      </Modal>
      {view.action === 'delete' && post && (
        <DeletePost
          post={post}
          getAccessToken={getAccessToken}
          onCancel={() => setAction(null)}
          onDeleted={onClose}
        />
      )}
    </>
  );
}
