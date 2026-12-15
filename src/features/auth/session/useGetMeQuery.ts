'use client';

import { useEffect } from 'react';
import { matchQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import { AUTH_API_BASE_URL } from './apiBaseUrl';
import { ACCESS_TOKEN_KEY, clearAccessToken, getAccessToken } from './session';

type Me = {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
  aboutMe?: string;
};

const AUTH_ME_QUERY_KEY = ['auth', 'me'];

async function getCurrentUser(signal: AbortSignal): Promise<Me | null> {
  const token = getAccessToken();
  if (!token) return null;

  const response = await fetch(`${AUTH_API_BASE_URL}/auth/me`, {
    method: 'GET',
    headers: { Authorization: `Bearer ${token}` },
    credentials: 'omit',
    cache: 'no-store',
    redirect: 'error',
    signal,
  });

  if (response.status === 401) {
    clearAccessToken();
    return null;
  }
  if (!response.ok) throw new Error('Could not load the current user.');

  const user: unknown = await response.json();
  if (typeof user !== 'object' || user === null || !('id' in user)) {
    throw new Error('Invalid user response.');
  }

  const id = user.id;
  const name = 'name' in user ? user.name : 'username' in user ? user.username : undefined;
  const email = 'email' in user ? user.email : undefined;
  if (
    (typeof id !== 'string' && typeof id !== 'number') ||
    typeof email !== 'string' ||
    (name !== undefined && typeof name !== 'string')
  ) {
    throw new Error('Invalid user response.');
  }

  const avatarUrl = 'avatarUrl' in user && typeof user.avatarUrl === 'string' ? user.avatarUrl : '';
  return {
    id: String(id),
    name: name ?? '',
    email,
    avatarUrl: /^https?:\/\//i.test(avatarUrl) && URL.canParse(avatarUrl) ? avatarUrl : undefined,
    aboutMe: 'aboutMe' in user && typeof user.aboutMe === 'string' ? user.aboutMe : undefined,
  };
}

export const useGetMeQuery = () => {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: AUTH_ME_QUERY_KEY,
    queryFn: ({ signal }) => getCurrentUser(signal),
    retry: false,
    staleTime: 0,
  });
  const { refetch } = query;

  useEffect(() => {
    // Logout clears the cache while the layout stays mounted with its last result.
    return queryClient.getQueryCache().subscribe((event) => {
      if (
        event.type === 'removed' &&
        matchQuery({ queryKey: AUTH_ME_QUERY_KEY, exact: true }, event.query)
      ) {
        void refetch();
      }
    });
  }, [queryClient, refetch]);

  useEffect(() => {
    function onStorage(event: StorageEvent) {
      if (event.key === ACCESS_TOKEN_KEY || event.key === null) {
        void queryClient.invalidateQueries({ queryKey: AUTH_ME_QUERY_KEY });
      }
    }

    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [queryClient]);

  return query;
};
