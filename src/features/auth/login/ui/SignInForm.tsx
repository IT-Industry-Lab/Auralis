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
import { authApiBaseUrl } from '../api/requestLogin';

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
  const oauthError = typeof window !== 'undefined' && window.location.search.includes('oauth_error');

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
        <a className={styles.provider} href={`${authApiBaseUrl}/auth/google`} aria-label="Continue with Google">
          <Image src={googleIcon} alt="" width={36} height={36} />
        </a>
        <a className={styles.provider} href={`${authApiBaseUrl}/auth/github`} aria-label="Continue with GitHub">
          <Image src={githubIcon} alt="" width={36} height={36} />
        </a>
      </div>
      {oauthError && <p className={styles['form-error']} role="alert">OAuth sign-in failed. Please try again.</p>}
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
