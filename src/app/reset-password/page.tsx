import type { Metadata } from 'next';
import { ResetPassword } from './ResetPassword';

export const metadata: Metadata = {
  title: 'Create New Password',
  referrer: 'no-referrer',
  robots: { index: false, follow: false },
};

export default function ResetPasswordPage() {
  return <ResetPassword />;
}
