'use client';

import dynamic from 'next/dynamic';
import { Suspense } from 'react';
import { useParams } from 'next/navigation';

const ProfileSettings = dynamic(
  () => import('@/_pages/profile-settings').then((module) => module.ProfileSettings),
  { ssr: false }
);

export default function ProfileSettingsPage() {
  return (
    <Suspense fallback={<p role="status">Loading profile settings…</p>}>
      <ProfileSettingsRoute />
    </Suspense>
  );
}

function ProfileSettingsRoute() {
  const { userId } = useParams<{ userId: string }>();
  return <ProfileSettings userId={userId} />;
}
