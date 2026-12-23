'use client';

import { Button } from '@/shared/ui/Button';
import { Suspense } from 'react';
import { HomePost } from './HomePost';
import { type HomeData, usePublicHome } from '../model/usePublicHome';
import { PostCard } from './PostCard';
import styles from './PublicHome.module.css';

function UsersCounter({ count }: { count: number }) {
  const digits = String(count).padStart(6, '0');
  return (
    <div className={styles.counter}>
      <h1>Registered users:</h1>
      <output aria-label={String(count)} className={styles.digits}>
        {Array.from(digits, (digit, index) => (
          <span key={index} aria-hidden="true">
            {digit}
          </span>
        ))}
      </output>
    </div>
  );
}

export function PublicHome({ initialData }: { initialData: HomeData | null }) {
  const { data, isPending, refetch } = usePublicHome(initialData);
  if (isPending) return <p role="status">Loading public posts…</p>;
  if (!data) {
    return (
      <div role="alert" className={styles.error}>
        <p>Could not load public posts.</p>
        <Button variant="secondary" onClick={() => refetch()}>
          Try again
        </Button>
      </div>
    );
  }

  return (
    <div className={styles.home}>
      <UsersCounter count={data.totalUsers} />
      <Suspense fallback={null}>
        <HomePost posts={data.items} />
      </Suspense>
      {data.items.length ? (
        <section className={styles.posts} aria-label="Latest posts">
          {data.items.map((post) => (
            <PostCard key={post.id} post={post} now={data.fetchedAt} />
          ))}
        </section>
      ) : (
        <p>No public posts yet.</p>
      )}
    </div>
  );
}
