'use client';

import dynamic from 'next/dynamic';

const ForgotPasswordForm = dynamic(
  () => import('@/features/auth').then((auth) => auth.ForgotPasswordForm),
  { ssr: false, loading: () => <p role="status">Loading password recovery…</p> }
);

export default function ForgotPasswordPage() {
  return <ForgotPasswordForm />;
}
