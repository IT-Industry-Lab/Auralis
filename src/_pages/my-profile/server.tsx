import { dehydrate, HydrationBoundary, QueryClient } from '@tanstack/react-query';
import { notFound } from 'next/navigation';
import { parsePostId, postDetailsOptions, profilePostsOptions } from '@/entities/post';
import { publicProfileOptions } from '@/entities/user';
import { MyProfile } from './ui/MyProfile';

export async function PublicProfile({ params, searchParams }: PageProps<'/profile/[userId]'>) {
  const [{ userId }, search] = await Promise.all([params, searchParams]);
  if (!/^[1-9]\d*$/.test(userId) || !Number.isSafeInteger(Number(userId))) {
    notFound();
  }

  const client = new QueryClient();
  const profile = publicProfileOptions(userId);
  const postId = parsePostId(search.postId);
  await Promise.all([
    client.prefetchQuery(profile),
    client.prefetchInfiniteQuery(profilePostsOptions(userId)),
    postId && client.prefetchQuery(postDetailsOptions(postId)),
  ]);
  if (client.getQueryData(profile.queryKey) === null) notFound();

  // Only successful public queries are dehydrated. On network failure the browser can retry.
  return (
    <HydrationBoundary state={dehydrate(client)}>
      <MyProfile userId={userId} />
    </HydrationBoundary>
  );
}
