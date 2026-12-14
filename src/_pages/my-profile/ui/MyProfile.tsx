import Link from 'next/link';
import { PhotoImage } from '@/shared/ui/PhotoCarousel';
import { startTransition, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CreatePost } from '@/features/create-post';
import { getAccessToken, useGetMeQuery } from '@/features/auth';
import { useUserPosts, type Post } from '@/entities/post';
import { PostViewer } from './PostViewer';
import { Button } from '@/shared/ui/Button';
import { ROUTES } from '@/shared/constants';
import styles from './MyProfile.module.css';

function PostCover({
  post,
  authorName,
  onOpen,
}: {
  post: Post;
  authorName: string;
  onOpen: () => void;
}) {
  const cover = post.images[0].url;
  return (
    <div className={styles.cover}>
      <PhotoImage
        key={cover}
        src={cover}
        alt={`Open post by ${authorName}: ${post.description || new Date(post.createdAt).toLocaleString()}`}
        sizes="(max-width: 600px) 50vw, 250px"
        onOpen={onOpen}
      />
    </div>
  );
}

function ProfileContent({ id, name, creating }: { id: string; name: string; creating: boolean }) {
  const router = useRouter();
  const posts = useUserPosts(id);
  const [editorSession, setEditorSession] = useState(0);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const selectedPost = posts.data?.find((post) => post.id === selectedId);

  function closeEditor() {
    // The router can keep /create mounted while the profile is visible.
    startTransition(() => {
      setEditorSession((session) => session + 1);
      router.replace(ROUTES.profile);
    });
  }
  return (
    <section className={styles.profile}>
      <header>
        <span className={styles.avatar}>{name.slice(0, 1).toUpperCase()}</span>
        <div>
          <h1>{name}</h1>
          <p>My profile</p>
        </div>
        <Button asChild variant="outline">
          <Link href={ROUTES.create}>Create</Link>
        </Button>
      </header>
      {posts.isPending && <p role="status">Loading posts…</p>}
      {posts.isSuccess && posts.data.length === 0 && <p>No posts yet.</p>}
      {posts.isError && (
        <Button variant="text" onClick={() => void posts.refetch()}>
          Could not load posts. Try again
        </Button>
      )}
      <div className={styles.grid}>
        {posts.data?.map((post) => (
          <PostCover
            key={post.id}
            post={post}
            authorName={name}
            onOpen={() => setSelectedId(post.id)}
          />
        ))}
      </div>
      {selectedPost && !creating && (
        <PostViewer
          key={selectedPost.id}
          post={selectedPost}
          viewerId={id}
          authorName={name}
          onClose={() => setSelectedId(null)}
        />
      )}
      {creating && (
        <CreatePost
          key={editorSession}
          authorId={id}
          authorName={name}
          getAccessToken={getAccessToken}
          onClose={closeEditor}
        />
      )}
    </section>
  );
}
export function MyProfile({ creating = false }: { creating?: boolean }) {
  const router = useRouter();
  const me = useGetMeQuery();
  useEffect(() => {
    if (me.isSuccess && !me.data) router.replace(ROUTES.signIn);
  }, [me.isSuccess, me.data, router]);
  if (me.isError)
    return (
      <Button onClick={() => void me.refetch()}>Could not check your session. Try again</Button>
    );
  if (!me.data) return <p role="status">Checking session…</p>;
  return (
    <ProfileContent
      key={me.data.id}
      id={me.data.id}
      name={me.data.name || me.data.email}
      creating={creating}
    />
  );
}
