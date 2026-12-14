import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  getPost,
  getUserPosts,
  profileLimit,
  publishPost,
  updatePost,
  type Publication,
} from '../api/posts';
import type { Post } from './post';

const profileKey = (authorId: string) => ['posts', 'user', authorId] as const;
const detailKey = (id: number) => ['posts', 'detail', id] as const;

export function useUserPosts(authorId: string) {
  return useQuery({
    queryKey: profileKey(authorId),
    queryFn: ({ signal }) => getUserPosts(authorId, signal),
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
      client.setQueryData<Post[]>(profile, (posts) =>
        posts?.map((item) => (item.id === updated.id ? updated : item))
      );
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
      const posts = client.getQueryData<Post[]>(queryKey);
      if (created && String(created.authorId) === authorId && posts) {
        // The list endpoint can lag behind a successful upload. Use the confirmed post first.
        client.setQueryData(
          queryKey,
          [created, ...posts.filter((post) => post.id !== created.id)].slice(0, profileLimit)
        );
        return;
      }
      void client.invalidateQueries({ queryKey });
    },
  });
}
