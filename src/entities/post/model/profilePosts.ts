import { infiniteQueryOptions, type InfiniteData } from '@tanstack/react-query';
import { getUserPosts } from '../api/posts';

type PostsPage = Awaited<ReturnType<typeof getUserPosts>>;
export type ProfilePosts = InfiniteData<PostsPage, number | null>;

export const profileKey = (authorId: string) => ['posts', 'user', authorId] as const;

export function profilePostsOptions(authorId: string) {
  return infiniteQueryOptions<
    PostsPage,
    Error,
    ProfilePosts,
    ReturnType<typeof profileKey>,
    number | null
  >({
    queryKey: profileKey(authorId),
    initialPageParam: null,
    queryFn: ({ signal, pageParam }) => getUserPosts(authorId, pageParam, signal),
    getNextPageParam: ({ nextCursor }, _pages, _cursor, cursors) =>
      cursors.includes(nextCursor) ? null : nextCursor,
    staleTime: 10000,
    retry: false,
  });
}
