'use client';

import Link from 'next/link';
import { PhotoImage } from '@/shared/ui/PhotoCarousel';
import { CreatePost } from '@/features/create-post';
import { getAccessToken } from '@/features/auth';
import { Button } from '@/shared/ui/Button';
import { ROUTES } from '@/shared/constants';
import { useProfile } from '../model/useProfile';
import { useProfilePosts } from '../model/useProfilePosts';
import { openPost, PostViewer, usePostNavigation } from '@/widgets/post-viewer';
import styles from './MyProfile.module.css';

type ProfileProps = {
  id: string;
  name: string;
  viewerId: string | undefined;
  checking: boolean;
  profile: ReturnType<typeof useProfile>['profile'];
  creating: boolean;
};

function ProfileContent({ id, name, viewerId, checking, profile, creating }: ProfileProps) {
  const { postId, closePost } = usePostNavigation();
  const { sentinel, ...grid } = useProfilePosts(id, creating || postId !== undefined);
  const { avatarUrl, aboutMe } = profile.data ?? {};

  return (
    <section className={styles.profile}>
      <header className={styles.header}>
        <div className={styles.avatar}>
          {avatarUrl ? (
            <PhotoImage
              key={avatarUrl}
              src={avatarUrl}
              sizes="204px"
              alt={name}
              fallback={name.slice(0, 1).toUpperCase()}
            />
          ) : (
            <span aria-hidden="true">{name.slice(0, 1).toUpperCase()}</span>
          )}
        </div>
        <div className={styles.info}>
          <h1>{name}</h1>
          {viewerId === id && (
            <Button asChild variant="secondary">
              <Link href={ROUTES.profileSettings(id)}>Profile Settings</Link>
            </Button>
          )}
          <dl className={styles.stats}>
            <div>
              <dt>Following</dt>
              <dd>{profile.data?.followingCount ?? '—'}</dd>
            </div>
            <div>
              <dt>Followers</dt>
              <dd>{profile.data?.followersCount ?? '—'}</dd>
            </div>
            <div>
              <dt>Publications</dt>
              <dd>{profile.data?.publicationsCount ?? '—'}</dd>
            </div>
          </dl>
          {profile.data && (
            <p className={aboutMe ? undefined : styles.placeholder}>
              {aboutMe || 'No description available.'}
            </p>
          )}
          {profile.isPending && <p role="status">Loading profile…</p>}
          {profile.isError && (
            <Button
              variant="text"
              disabled={profile.isFetching}
              onClick={() => void profile.refetch()}
            >
              Could not load profile. Try again
            </Button>
          )}
        </div>
      </header>
      {grid.isPending && !grid.offline && (
        <div className={styles.grid} role="status" aria-label="Loading posts">
          {Array.from({ length: 8 }, (_, index) => (
            <div className={styles.cover} key={index} />
          ))}
        </div>
      )}
      {grid.posts?.length === 0 && <p>No posts yet.</p>}
      <div className={styles.grid}>
        {grid.posts?.map((post) => (
          <div className={styles.cover} key={post.id}>
            <PhotoImage
              key={post.images[0].url}
              src={post.images[0].url}
              alt={`Open post by ${name}: ${post.description || post.createdAt.slice(0, 10)}`}
              sizes="(max-width: 600px) 50vw, 234px"
              onOpen={() => openPost(id, post.id)}
            />
          </div>
        ))}
      </div>
      <div ref={sentinel} className={styles.pagination}>
        {grid.offline ? (
          <p role="status">Offline. Waiting for a connection…</p>
        ) : grid.loadingMore ? (
          <p role="status">Loading more posts…</p>
        ) : grid.isError ? (
          <Button variant="text" disabled={grid.isFetching} onClick={grid.retry}>
            Could not load posts. Try again
          </Button>
        ) : (
          grid.hasNextPage && (
            <Button variant="text" disabled={grid.isFetching} onClick={grid.loadMore}>
              Load more posts
            </Button>
          )
        )}
      </div>
      {postId !== undefined && !creating && (
        <PostViewer
          key={postId}
          postId={postId}
          authorId={id}
          preview={grid.posts?.find((post) => post.id === postId)}
          viewerId={viewerId}
          checking={checking}
          authorName={name}
          avatarUrl={avatarUrl ?? undefined}
          onClose={closePost}
        />
      )}
    </section>
  );
}

export function MyProfile({ userId, creating = false }: { userId?: string; creating?: boolean }) {
  const {
    session,
    checking,
    id,
    invalidId,
    viewerId,
    owner,
    name,
    profile,
    editorSession,
    closeEditor,
  } = useProfile(userId, creating);
  if (invalidId) return <p role="alert">Profile not found.</p>;
  if (!id && session.isError)
    return (
      <Button onClick={() => void session.refetch()}>
        Could not check your session. Try again
      </Button>
    );
  if (!id) return <p role="status">Checking session…</p>;
  if (profile.data === null && !creating) return <p role="alert">Profile not found.</p>;
  return (
    <>
      <ProfileContent
        key={`profile-${id}`}
        id={id}
        viewerId={viewerId}
        checking={checking}
        name={name}
        profile={profile}
        creating={creating}
      />
      {creating && owner && (
        <CreatePost
          key={`create-post-${id}-${editorSession}`}
          authorId={id}
          authorName={name}
          getAccessToken={getAccessToken}
          onClose={closeEditor}
        />
      )}
    </>
  );
}
