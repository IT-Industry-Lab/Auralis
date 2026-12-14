import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getPost, getUserPosts, profileLimit, publishPost, type Publication } from '../api/posts';
import type { Post } from './post';

const profileKey = (authorId: string) => ['posts', 'user', authorId] as const;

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
    queryKey: ['posts', 'detail', post.id],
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
