import { dehydrate, HydrationBoundary, QueryClient } from '@tanstack/react-query';
import {
  findPublicAuthor,
  parsePostId,
  PostError,
  postDetailsOptions,
  profilePostsOptions,
} from '@/entities/post';
import { getCachedPublicPosts } from '@/entities/post/server';
import { MyProfile } from './ui/MyProfile';

export async function PublicProfile({ params, searchParams }: PageProps<'/profile/[userId]'>) {
  const [{ userId }, search] = await Promise.all([params, searchParams]);
  if (!/^[1-9]\d*$/.test(userId) || !Number.isSafeInteger(Number(userId))) {
    return <p role="alert">Profile not found.</p>;
  }

  const client = new QueryClient();
  const options = profilePostsOptions(userId);
  const postId = parsePostId(search.postId);
  const [recent] = await Promise.all([
    getCachedPublicPosts(),
    client.prefetchInfiniteQuery(options),
    postId && client.prefetchQuery(postDetailsOptions(postId)),
  ]);
  const error = client.getQueryState(options.queryKey)?.error;
  if (error instanceof PostError && error.status === 404) {
    return <p role="alert">Profile not found.</p>;
  }

  // Only successful public queries are dehydrated. On network failure the browser can retry.
  return (
    <HydrationBoundary state={dehydrate(client)}>
      <MyProfile userId={userId} author={findPublicAuthor(recent?.items ?? [], userId)} />
    </HydrationBoundary>
  );
}
