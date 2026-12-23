import { queryOptions } from '@tanstack/react-query';
import { getPost, PostError } from '../api/posts';

export function parsePostId(value: string | string[] | undefined) {
  if (value === undefined) return undefined;
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) return null;
  return Number.isSafeInteger(Number(value)) ? Number(value) : null;
}

export const detailKey = (id: number) => ['posts', 'detail', id] as const;

export function postDetailsOptions(id: number) {
  return queryOptions({
    queryKey: detailKey(id),
    queryFn: async ({ signal }) => {
      try {
        return await getPost(id, signal);
      } catch (error) {
        // A missing post is a public result that can also be hydrated.
        if (error instanceof PostError && error.status === 404) return null;
        throw error;
      }
    },
    staleTime: 10_000,
    retry: false,
  });
}
