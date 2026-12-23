import { dehydrate, HydrationBoundary, QueryClient } from '@tanstack/react-query';
import { findPublicAuthor, PostError, profilePostsOptions } from '@/entities/post';
import { getCachedPublicPosts } from '@/entities/post/server';
import { MyProfile } from './ui/MyProfile';

export async function PublicProfile({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  if (!/^[1-9]\d*$/.test(userId) || !Number.isSafeInteger(Number(userId))) {
    return <p role="alert">Profile not found.</p>;
  }

  const client = new QueryClient();
  const options = profilePostsOptions(userId);
  const [recent] = await Promise.all([
    getCachedPublicPosts(),
    client.prefetchInfiniteQuery(options),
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
