import { isServer, useQuery } from '@tanstack/react-query';
import { getPublicPosts, publicPostsKey } from '@/entities/post';

export type HomeData = Awaited<ReturnType<typeof getPublicPosts>>;

export function usePublicHome(initialData: HomeData | null) {
  return useQuery({
    // During prerender Next.js owns freshness. Only the browser checks the query clock.
    enabled: !isServer,
    queryKey: publicPostsKey,
    queryFn: ({ signal }) => getPublicPosts(signal),
    initialData: initialData ?? undefined,
    initialDataUpdatedAt: initialData?.fetchedAt,
    staleTime: 60_000,
    refetchInterval: 60_000,
    retry: 1,
  });
}
