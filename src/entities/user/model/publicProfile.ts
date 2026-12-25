import { queryOptions, type QueryClient } from '@tanstack/react-query';
import { getPublicProfile } from '../api/publicProfile';

export function publicProfileOptions(userId: string) {
  return queryOptions({
    queryKey: ['users', 'profile', userId],
    queryFn: ({ signal }) => getPublicProfile(userId, signal),
    staleTime: 10_000,
    retry: false,
  });
}

export async function invalidatePublicProfile(client: QueryClient, userId: string) {
  const { queryKey } = publicProfileOptions(userId);
  // An initial read started before publication/deletion may still have the old count.
  await client.cancelQueries({ queryKey });
  await client.invalidateQueries({ queryKey });
}
