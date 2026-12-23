import type { PublicPost } from '@/entities/post';
import { useGetMeQuery } from '@/features/auth';
import { PostViewer, usePostNavigation } from '@/widgets/post-viewer';

export function HomePost({ posts }: { posts: PublicPost[] }) {
  const { authorId, postId, closePost } = usePostNavigation();
  const session = useGetMeQuery();
  if (!authorId || postId === undefined) return null;
  const post = posts.find((item) => item.id === postId && String(item.authorId) === authorId);
  return (
    <PostViewer
      key={postId}
      postId={postId}
      authorId={authorId}
      preview={post}
      viewerId={session.data?.id}
      checking={session.isPending}
      authorName={post?.author.username || `User ${authorId}`}
      avatarUrl={post?.author.avatarUrl ?? undefined}
      onClose={closePost}
    />
  );
}
