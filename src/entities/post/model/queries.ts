import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  deletePost,
  publishPost,
  updatePost,
  type getPublicPosts,
  type Publication,
} from '../api/posts';
import { detailKey, postDetailsOptions } from './postDetails';
import { publicPostsKey } from './publicPosts';
import type { Post } from './post';
import { profileKey, profilePostsOptions, type ProfilePosts } from './profilePosts';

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
  return useInfiniteQuery({ ...profilePostsOptions(authorId), select: selectPosts });
}

export function usePost(id: number) {
  // Hydrate the first view, but recheck availability when a closed post is reopened.
  return useQuery({ ...postDetailsOptions(id), gcTime: 0 });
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
      // PUT may omit the public author returned by GET.
      client.setQueryData<Post>(detail, (previous) => ({ ...previous, ...updated }));
      client.setQueryData<Awaited<ReturnType<typeof getPublicPosts>>>(
        publicPostsKey,
        (home) =>
          home && {
            ...home,
            items: home.items.map((item) =>
              item.id === updated.id ? { ...item, ...updated, author: item.author } : item
            ),
          }
      );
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
      client.setQueryData(detailKey(post.id), null);
      void client.invalidateQueries({ queryKey: publicPostsKey });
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
