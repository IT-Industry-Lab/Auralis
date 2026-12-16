import { Suspense } from 'react';
import OAuthCallback from '../../sign-in/OAuthCallback';

export default function GitHubOAuthCallbackPage() {
  return (
    <Suspense fallback={<p role="status">Completing sign-in…</p>}>
      <OAuthCallback />
    </Suspense>
  );
}
