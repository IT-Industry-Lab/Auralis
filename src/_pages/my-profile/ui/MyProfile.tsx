import { PhotoImage } from '@/shared/ui/PhotoCarousel';
import Link from 'next/link';
import { CreatePost } from '@/features/create-post';
import { getAccessToken } from '@/features/auth';
import { Button } from '@/shared/ui/Button';
import { ROUTES } from '@/shared/constants';
import { useProfile } from '../model/useProfile';
import { useProfilePosts } from '../model/useProfilePosts';
import { PostViewer } from './PostViewer';
import styles from './MyProfile.module.css';

type ProfileProps = {
  id: string;
  name: string;
  viewerId: string | undefined;
  avatarUrl?: string;
  aboutMe?: string;
  publicationsCount?: number;
  followersCount?: number;
  followingCount?: number;
  creating: boolean;
};

function ProfileContent({
  id,
  name,
  viewerId,
  avatarUrl,
  aboutMe,
  publicationsCount,
  followersCount,
  followingCount,
  creating,
}: ProfileProps) {
  const { sentinel, ...grid } = useProfilePosts(id, creating);
  if (grid.missing) return <p role="alert">Profile not found.</p>;

  return (
    <section className={styles.profile}>
      <header className={styles.header}>
        <div className={styles.avatar}>
          {avatarUrl ? (
            <PhotoImage key={avatarUrl} src={avatarUrl} sizes="204px" alt={name} />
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
          {aboutMe && <p>{aboutMe}</p>}
          {publicationsCount !== undefined &&
            followersCount !== undefined &&
            followingCount !== undefined && (
              <dl className={styles.statistics} aria-label="Profile statistics">
                <div>
                  <dt>Publications</dt>
                  <dd>{publicationsCount}</dd>
                </div>
                <div>
                  <dt>Followers</dt>
                  <dd>{followersCount}</dd>
                </div>
                <div>
                  <dt>Following</dt>
                  <dd>{followingCount}</dd>
                </div>
              </dl>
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
              alt={`Open post by ${name}: ${post.description || new Date(post.createdAt).toLocaleString()}`}
              sizes="(max-width: 600px) 50vw, 234px"
              onOpen={() => grid.selectPost(post.id)}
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
      {grid.selectedPost && !creating && (
        <PostViewer
          key={`${viewerId}-${grid.selectedPost.id}`}
          post={grid.selectedPost}
          viewerId={viewerId}
          authorName={name}
          onClose={() => grid.selectPost(null)}
        />
      )}
    </section>
  );
}

export function MyProfile({ userId, creating = false }: { userId?: string; creating?: boolean }) {
  const {
    session,
    profile,
    id,
    invalidId,
    viewerId,
    owner,
    name,
    aboutMe,
    avatarUrl,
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
  if (userId && profile.isError && !creating) {
    if ('status' in profile.error && profile.error.status === 404)
      return <p role="alert">Profile not found.</p>;
    return (
      <Button onClick={() => void profile.refetch()}>Could not load profile. Try again</Button>
    );
  }
  return (
    <>
      <ProfileContent
        key={`profile-${id}`}
        id={id}
        viewerId={viewerId}
        name={name}
        avatarUrl={avatarUrl}
        aboutMe={aboutMe}
        publicationsCount={profile.data?.publicationsCount}
        followersCount={profile.data?.followersCount}
        followingCount={profile.data?.followingCount}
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
