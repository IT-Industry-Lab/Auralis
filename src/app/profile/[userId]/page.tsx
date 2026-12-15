'use client';

import dynamic from 'next/dynamic';
import { Suspense } from 'react';
import { useParams } from 'next/navigation';

const MyProfile = dynamic(() => import('@/_pages/my-profile').then((module) => module.MyProfile), {
  ssr: false,
});

export default function PublicProfilePage() {
  return (
    <Suspense fallback={null}>
      <ProfileById />
    </Suspense>
  );
}

function ProfileById() {
  const { userId } = useParams<{ userId: string }>();
  return <MyProfile userId={userId} />;
}
