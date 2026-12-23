import { Suspense } from 'react';
import { PublicProfile } from '@/_pages/my-profile/server';

export default function PublicProfilePage({ params }: PageProps<'/profile/[userId]'>) {
  return (
    <Suspense fallback={<p role="status">Loading profile…</p>}>
      <PublicProfile params={params} />
    </Suspense>
  );
}
