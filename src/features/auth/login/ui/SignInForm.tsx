'use client';

import Image from 'next/image';
import Link from 'next/link';
import { ROUTES } from '@/shared/constants';
import { Button } from '@/shared/ui/Button';
import { Input } from '@/shared/ui/Input';
import { useSignInForm } from '../model/useSignInForm';
import googleIcon from './assets/google.svg';
import githubIcon from './assets/github.svg';
import styles from './SignInForm.module.css';

export function SignInForm() {
  const {
    emailField,
    passwordField,
    formError,
    isSubmitting,
    isOpeningProfile,
    isCheckingSession,
    hasSessionError,
    retrySession,
    handleSubmit,
  } = useSignInForm();

  if (isOpeningProfile) return <p role="status">Opening profile…</p>;
  if (isCheckingSession) return <p role="status">Checking session…</p>;

  if (hasSessionError) {
    return (
      <div className={styles.card}>
        <p role="alert">Could not check your session. Please try again.</p>
        <Button type="button" onClick={retrySession}>
          Try again
        </Button>
      </div>
    );
  }

  return (
    <form
      className={styles.card}
      aria-labelledby="sign-in-title"
      aria-busy={isSubmitting}
      onSubmit={handleSubmit}
      noValidate
    >
      <h1 className={styles.title} id="sign-in-title">
        Sign In
      </h1>
      <div className={styles.providers}>
        <Image src={googleIcon} alt="Google" width={36} height={36} />
        <Image src={githubIcon} alt="GitHub" width={36} height={36} />
      </div>
      <div className={styles.fields} aria-live="polite">
        <Input
          type="email"
          name="email"
          pattern=".+@.+[.].+"
          label="Email"
          placeholder="Epam@epam.com"
          autoComplete="username"
          required
          fullWidth
          disabled={isSubmitting}
          {...emailField}
        />
        <Input
          type="password"
          name="password"
          label="Password"
          placeholder="**********"
          autoComplete="current-password"
          required
          minLength={8}
          maxLength={128}
          fullWidth
          disabled={isSubmitting}
          {...passwordField}
        />
      </div>
      <Link className={styles.recovery} href={ROUTES.forgotPassword}>
        Forgot Password
      </Link>
      <Button type="submit" fullWidth disabled={isSubmitting}>
        {isSubmitting ? 'Signing in…' : 'Sign In'}
      </Button>
      {formError && (
        <p className={styles['form-error']} role="alert">
          {formError}
        </p>
      )}
      <p className={styles.prompt}>Don’t have an account?</p>
      <Link className={styles.register} href="/register">
        Sign Up
      </Link>
    </form>
  );
}
