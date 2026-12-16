import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';
import {
  deletePost,
  getPost,
  getUserPosts,
  publishPost,
  updatePost,
  type Publication,
} from '../api/posts';
import type { Post } from './post';

const profileKey = (authorId: string) => ['posts', 'user', authorId] as const;
const detailKey = (id: number) => ['posts', 'detail', id] as const;

type PostsPage = Awaited<ReturnType<typeof getUserPosts>>;
type ProfilePosts = InfiniteData<PostsPage, number | null>;

function selectPosts({ pages }: ProfilePosts) {
  const unique = new Map<number, Post>();
  for (const page of pages) {
    for (const post of page.items) {
      if (!unique.has(post.id)) unique.set(post.id, post);
    }
  }
  return Array.from(unique.values());
}

export function useUserPosts(authorId: string) {
  return useInfiniteQuery<PostsPage, Error, Post[], ReturnType<typeof profileKey>, number | null>({
    queryKey: profileKey(authorId),
    initialPageParam: null,
    queryFn: ({ signal, pageParam }) => getUserPosts(authorId, pageParam, signal),
    getNextPageParam: ({ nextCursor }, _pages, _cursor, cursors) =>
      cursors.includes(nextCursor) ? null : nextCursor,
    select: selectPosts,
    staleTime: 10000,
    retry: false,
  });
}

export function usePost(post: Post) {
  return useQuery({
    queryKey: detailKey(post.id),
    queryFn: async ({ signal }) => {
      const detail = await getPost(post.id, signal);
      if (detail.authorId !== post.authorId) throw new Error('Unexpected author');
      return detail;
    },
    initialData: post,
    staleTime: 0,
    retry: false,
  });
}

export function useUpdatePost(post: Post, getAccessToken: () => string | null) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (description: string | null) => {
      const updated = await updatePost(post.id, description, getAccessToken());
      if (updated.authorId !== post.authorId) throw new Error('Unexpected author');
      return updated;
    },
    retry: false,
    networkMode: 'always',
    gcTime: 0,
    onSuccess: async (updated) => {
      const detail = detailKey(updated.id);
      const profile = profileKey(String(updated.authorId));
      // Older in-flight reads must not replace the confirmed edit.
      await Promise.all([
        client.cancelQueries({ queryKey: detail }),
        client.cancelQueries({ queryKey: profile }),
      ]);
      client.setQueryData(detail, updated);
      client.setQueryData<ProfilePosts>(
        profile,
        (posts) =>
          posts && {
            ...posts,
            pages: posts.pages.map((page) => ({
              ...page,
              items: page.items.map((item) => (item.id === updated.id ? updated : item)),
            })),
          }
      );
    },
  });
}

export function useDeletePostMutation(post: Post, getAccessToken: () => string | null) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => deletePost(post.id, getAccessToken()),
    retry: false,
    networkMode: 'always',
    gcTime: 0,
    onSuccess: async () => {
      // A 404 also means the cached post is no longer available.
      const profile = profileKey(String(post.authorId));
      await client.cancelQueries({ queryKey: profile });
      client.removeQueries({ queryKey: detailKey(post.id), exact: true });
      const posts = client.getQueryData<ProfilePosts>(profile);
      if (!posts) return;
      client.setQueryData<ProfilePosts>(profile, {
        ...posts,
        pages: posts.pages.map((page) => ({
          ...page,
          items: page.items.filter((item) => item.id !== post.id),
        })),
      });
      if (posts.pages.at(-1)?.nextCursor || posts.pageParams.includes(post.id)) {
        // Refill the grid and rebuild page boundaries if a cursor was deleted.
        void client.invalidateQueries({ queryKey: profile });
      }
    },
  });
}

export function usePublishPost(authorId: string, getAccessToken: () => string | null) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: Publication) => publishPost(input, getAccessToken()),
    retry: false,
    networkMode: 'always',
    gcTime: 0,
    onSuccess: async (created) => {
      const queryKey = profileKey(authorId);
      await client.cancelQueries({ queryKey });
      const posts = client.getQueryData<ProfilePosts>(queryKey);
      if (created && String(created.authorId) === authorId && posts) {
        // Keep every loaded item: trimming the first page would skip its last post.
        const [first, ...rest] = posts.pages;
        client.setQueryData<ProfilePosts>(queryKey, {
          ...posts,
          pages: [
            { ...first, items: [created, ...first.items.filter((p) => p.id !== created.id)] },
            ...rest,
          ],
        });
        return;
      }
      void client.invalidateQueries({ queryKey });
    },
  });
}
