'use client';

import dynamic from 'next/dynamic';

const MyProfile = dynamic(() => import('@/_pages/my-profile').then((module) => module.MyProfile), {
  ssr: false,
});

export default function CreatePage() {
  return <MyProfile creating />;
}
