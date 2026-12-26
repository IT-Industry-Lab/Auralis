'use client';

import dynamic from 'next/dynamic';

export const ResetPassword = dynamic(
  () => import('@/features/auth').then((auth) => auth.CreateNewPassword),
  { ssr: false, loading: () => <p role="status">Loading password recovery…</p> }
);
