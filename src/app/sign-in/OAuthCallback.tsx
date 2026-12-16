'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { ROUTES } from '@/shared/constants';
import { authApiBaseUrl } from '@/features/auth/login/api/requestLogin';
import { storeAccessToken } from '@/features/auth/session/session';

export default function OAuthCallback() {
  const params = useSearchParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const code = params.get('code');
    const providerError = params.get('error');
    if (!code || providerError) {
      router.replace(`${ROUTES.signIn}?oauth_error=missing_code`);
      return;
    }

    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 15000);
    void fetch(`${authApiBaseUrl}/auth/oauth/exchange`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      cache: 'no-store',
      signal: controller.signal,
      body: JSON.stringify({ code }),
    })
      .then(async (response) => {
        if (!response.ok) throw new Error('OAuth exchange failed');
        const data: unknown = await response.json();
        if (!data || typeof data !== 'object' || !('accessToken' in data) ||
          typeof data.accessToken !== 'string' || !data.accessToken.trim()) {
          throw new Error('Invalid OAuth response');
        }
        storeAccessToken(data.accessToken);
        await queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
        router.replace(ROUTES.profile);
      })
      .catch(() => router.replace(`${ROUTES.signIn}?oauth_error=exchange_failed`))
      .finally(() => window.clearTimeout(timeout));

    return () => {
      controller.abort();
      window.clearTimeout(timeout);
    };
  }, [params, queryClient, router]);

  return <p role="status">Completing sign-in…</p>;
}
