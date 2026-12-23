import { useCallback } from 'react';
import { PostError, useUserPosts } from '@/entities/post';

export function useProfilePosts(id: string, paused: boolean) {
  const query = useUserPosts(id);
  const { fetchNextPage, hasNextPage, isFetching, isError, isPaused } = query;
  const autoLoad = hasNextPage && !isFetching && !isError && !isPaused && !paused;

  const sentinel = useCallback(
    (element: HTMLDivElement | null) => {
      if (!autoLoad || !element || !('IntersectionObserver' in window)) return;
      const observer = new IntersectionObserver(([entry]) => {
        if (entry.isIntersecting) void fetchNextPage({ cancelRefetch: false });
      });
      observer.observe(element);
      return () => observer.disconnect();
    },
    [autoLoad, fetchNextPage]
  );

  return {
    posts: query.data,
    publicationCount: query.isSuccess && !hasNextPage ? query.data.length : undefined,
    missing: !query.data && query.error instanceof PostError && query.error.status === 404,
    isPending: query.isPending,
    offline: isPaused,
    loadingMore: query.isFetchingNextPage,
    hasNextPage,
    isFetching,
    isError,
    retry: () =>
      query.isFetchNextPageError ? fetchNextPage({ cancelRefetch: false }) : query.refetch(),
    loadMore: () => fetchNextPage({ cancelRefetch: false }),
    sentinel,
  };
}
