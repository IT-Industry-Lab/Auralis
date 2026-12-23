import Link from 'next/link';
import { openPost } from '@/widgets/post-viewer';
import { type CSSProperties, useState } from 'react';
import { ROUTES } from '@/shared/constants';
import { formatPostTime, type PublicPost } from '@/entities/post';
import { PhotoCarousel, PhotoImage } from '@/shared/ui/PhotoCarousel';
import { usePostPreview } from '../model/usePostPreview';
import styles from './PostCard.module.css';

export function PostCard({ post, now }: { post: PublicPost; now: number }) {
  const [index, setIndex] = useState(0);
  const { username, avatarUrl } = post.author;
  const initial = username.charAt(0).toUpperCase();
  const { probe, content, layout, expanded, toggle } = usePostPreview(post.description ?? '');
  const sizing: CSSProperties & { '--home-caption-growth': number } = {
    '--home-caption-growth': expanded && layout ? layout.growth : 0,
  };

  return (
    <article className={styles.card} data-expanded={expanded} style={sizing}>
      <PhotoCarousel
        compact
        photoLink={{
          href: ROUTES.post(String(post.authorId), post.id),
          label: `Open post by ${username}`,
          onOpen: () => openPost(String(post.authorId), post.id),
        }}
        slides={post.images.map(({ url }) => ({ src: url }))}
        index={index}
        onSelect={setIndex}
      />
      <div className={styles.author}>
        <span className={styles.avatar} aria-hidden="true">
          {avatarUrl ? (
            <PhotoImage key={avatarUrl} src={avatarUrl} sizes="36px" alt="" fallback={initial} />
          ) : (
            initial
          )}
        </span>
        <h2>
          <Link href={ROUTES.profileById(String(post.authorId))}>{username}</Link>
        </h2>
      </div>
      <time dateTime={post.createdAt}>{formatPostTime(post.createdAt, now)}</time>
      {post.description && (
        <div className={styles.caption} data-scrollable={layout?.scrollable}>
          <span ref={probe} aria-hidden="true" className={styles.probe} />
          <p
            ref={content}
            className={styles.full}
            aria-hidden={Boolean(layout) && !expanded}
            tabIndex={expanded && layout?.scrollable ? 0 : undefined}
          >
            {post.description}
          </p>
          {layout && (
            <>
              <p className={styles.preview} aria-hidden={expanded}>
                {layout.preview}
              </p>
              <button type="button" aria-expanded={expanded} onClick={toggle}>
                <span key={String(expanded)}>{expanded ? 'Hide' : 'Show more'}</span>
              </button>
            </>
          )}
        </div>
      )}
    </article>
  );
}
