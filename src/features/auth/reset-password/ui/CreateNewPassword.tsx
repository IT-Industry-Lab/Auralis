'use client';

import Image from 'next/image';
import Link from 'next/link';
import { ROUTES } from '@/shared/constants';
import { Button } from '@/shared/ui/Button';
import { Input } from '@/shared/ui/Input';
import { Modal } from '@/shared/ui/Modal';
import expiredIllustration from '../../register/ui/VerificationLinkExpired/verification-link-expired.svg';
import { passwordHint, useCreateNewPassword, useResetToken } from '../model/useCreateNewPassword';
import styles from './CreateNewPassword.module.css';

const errorMessages = {
  'invalid-password': 'Check your new password and try again.',
  'rate-limited': 'Too many attempts. Please wait before trying again.',
  unavailable: 'Password recovery is temporarily unavailable. Please try again later.',
  'network-error': 'Could not reach the password recovery service. Please try again.',
};

function RecoveryLinkError({ onRetry }: { onRetry?: () => void }) {
  return (
    <section className={styles.expired} aria-labelledby="expired-title">
      <h1 className={styles.title} id="expired-title">
        {onRetry ? 'Could not verify the reset link' : 'Email verification link expired'}
      </h1>
      <p className={styles.description} role="alert">
        {onRetry
          ? 'The link may have expired. Try again or request a new link.'
          : 'Looks like the verification link has expired. Not to worry, we can send the link again'}
      </p>
      <Button asChild fullWidth className={styles.resend}>
        <Link href={ROUTES.forgotPassword} replace>
          Resend link
        </Link>
      </Button>
      {onRetry && (
        <Button variant="text" onClick={onRetry}>
          Try again
        </Button>
      )}
      <Image
        src={expiredIllustration}
        alt=""
        width={473}
        height={352}
        className={styles.illustration}
      />
    </section>
  );
}

function PasswordChangedModal({ onClose }: { onClose: () => void }) {
  return (
    <Modal label="Password changed" small onClose={onClose}>
      <div className={styles['modal-header']}>
        <h2 className={styles.title}>Password changed</h2>
        <button
          type="button"
          className={styles.close}
          aria-label="Close confirmation"
          onClick={onClose}
        >
          <Image src="/icons/close.svg" alt="" width={24} height={24} />
        </button>
      </div>
      <div className={styles['modal-body']}>
        <p>Your password has been changed. You can now sign in with your new password.</p>
        <Button className={styles.ok} onClick={onClose}>
          OK
        </Button>
      </div>
    </Modal>
  );
}

function PasswordForm({ token }: { token: string }) {
  const {
    password,
    confirmation,
    busy,
    isPending,
    canSubmit,
    submit,
    error,
    clearError,
    isSuccess,
    goToSignIn,
  } = useCreateNewPassword(token);

  if (error === 'invalid-link') return <RecoveryLinkError />;
  if (error === 'unconfirmed-link') return <RecoveryLinkError onRetry={clearError} />;

  return (
    <section className={styles.card} aria-labelledby="new-password-title">
      <h1 className={styles.title} id="new-password-title">
        Create New Password
      </h1>
      <form
        className={styles.form}
        onSubmit={submit}
        onChange={error ? clearError : undefined}
        aria-busy={isPending}
        noValidate
      >
        <Input
          {...password}
          type="password"
          label="New password"
          autoComplete="new-password"
          aria-describedby="password-hint"
          required
          fullWidth
          disabled={busy}
        />
        <Input
          {...confirmation}
          className={styles.confirmation}
          type="password"
          label="Password confirmation"
          autoComplete="new-password"
          required
          fullWidth
          disabled={busy}
        />
        <p id="password-hint" className={styles.hint}>
          {passwordHint}
        </p>
        {error && (
          <p className={styles.error} role="alert">
            {errorMessages[error]}
          </p>
        )}
        <Button type="submit" fullWidth className={styles.submit} disabled={!canSubmit}>
          {isPending ? 'Saving…' : 'Create new password'}
        </Button>
      </form>
      {isSuccess && <PasswordChangedModal onClose={goToSignIn} />}
    </section>
  );
}

export function CreateNewPassword() {
  const token = useResetToken();
  return token ? <PasswordForm key={token} token={token} /> : <RecoveryLinkError />;
}
