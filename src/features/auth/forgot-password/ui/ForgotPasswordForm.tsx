'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useEffect, useRef } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { ROUTES } from '@/shared/constants';
import { Button } from '@/shared/ui/Button';
import { Input } from '@/shared/ui/Input';
import { ForgotPasswordError } from '../api/requestForgotPassword';
import { RECAPTCHA_SITE_KEY } from '../config/recaptcha';
import { RecaptchaError } from '../lib/recaptcha';
import { useForgotPassword } from '../model/useForgotPassword';
import styles from './ForgotPasswordForm.module.css';
import closeIcon from './assets/close.svg';

const errorMessages = {
  'captcha-failed': 'Verification failed. Please try sending the link again.',
  'rate-limited': 'Too many attempts. Please wait before trying again.',
  'invalid-request': 'Could not process this request. Check your email and try again.',
  'network-error': 'Could not reach the password recovery service. Please try again.',
  unavailable: 'Password recovery is temporarily unavailable. Please try again later.',
};

export function ForgotPasswordForm() {
  const confirmationRef = useRef<HTMLDialogElement>(null);
  const submitRef = useRef<HTMLButtonElement>(null);
  const { sendLink, error, isPending, isSuccess, reset, retryInSeconds } = useForgotPassword(() =>
    confirmationRef.current?.showModal()
  );
  const {
    control,
    handleSubmit,
    formState: { errors, isValid },
  } = useForm<{ email: string }>({
    mode: 'onTouched',
    reValidateMode: 'onChange',
    defaultValues: { email: '' },
  });

  useEffect(() => {
    const confirmation = confirmationRef.current;
    return () => confirmation?.close();
  }, []);

  const errorMessage = !RECAPTCHA_SITE_KEY
    ? errorMessages.unavailable
    : error instanceof RecaptchaError
      ? error.message
      : error instanceof ForgotPasswordError
        ? errorMessages[error.code]
        : undefined;

  return (
    <section className={styles.card} aria-labelledby="forgot-password-title">
      <h1 className={styles.title} id="forgot-password-title">
        Forgot Password
      </h1>
      <form
        className={styles.form}
        onSubmit={handleSubmit(({ email }) => sendLink(email))}
        aria-busy={isPending}
        noValidate
      >
        <Controller
          name="email"
          control={control}
          rules={{
            required: 'Email is required',
            validate: (value) =>
              /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) ||
              'The email must match the format example@example.com',
          }}
          render={({ field }) => (
            <Input
              {...field}
              label="Email"
              type="email"
              autoComplete="email"
              placeholder="Epam@epam.com"
              required
              fullWidth
              disabled={isPending}
              error={errors.email?.message}
              aria-describedby="forgot-password-description"
              onChange={(event) => {
                field.onChange(event);
                reset();
              }}
            />
          )}
        />
        <p className={styles.description} id="forgot-password-description">
          Enter your email address and we will send you further instructions.
        </p>
        {isSuccess && (
          <p className={styles.message} role="status">
            If an account with this email exists, we have sent instructions. You can request a new
            link if needed.
          </p>
        )}
        {(errorMessage || isPending || retryInSeconds > 0) && (
          <div className={styles.feedback} aria-live="polite">
            {errorMessage && (
              <p className={styles.error} role="alert">
                {errorMessage}
              </p>
            )}
            {isPending && <p role="status">Verifying and sending your request…</p>}
            {retryInSeconds > 0 && <p>Try again in {retryInSeconds} seconds.</p>}
          </div>
        )}
        <Button
          ref={submitRef}
          type="submit"
          fullWidth
          className={styles.submit}
          disabled={!isValid || isPending || !RECAPTCHA_SITE_KEY || retryInSeconds > 0}
        >
          {isPending ? 'Sending…' : 'Send Link'}
        </Button>
      </form>
      <Button asChild variant="text" fullWidth className={styles.back}>
        <Link href={ROUTES.signIn}>Back to Sign In</Link>
      </Button>
      <dialog
        ref={confirmationRef}
        className={styles.dialog}
        aria-labelledby="reset-email-sent-title"
        aria-describedby="reset-email-sent-message"
        onClose={() => submitRef.current?.focus()}
        onKeyDown={(event) => {
          if (event.key !== 'Tab') return;
          const buttons = event.currentTarget.querySelectorAll<HTMLButtonElement>('button');
          const first = buttons.item(0);
          const last = buttons.item(buttons.length - 1);
          if (event.shiftKey && event.target === first) {
            event.preventDefault();
            last?.focus();
          } else if (!event.shiftKey && event.target === last) {
            event.preventDefault();
            first?.focus();
          }
        }}
      >
        <div className={styles['dialog-header']}>
          <h2 className={styles.title} id="reset-email-sent-title">
            Email sent
          </h2>
          <button
            className={styles.close}
            type="button"
            aria-label="Close confirmation"
            onClick={() => confirmationRef.current?.close()}
          >
            <Image src={closeIcon} alt="" width={24} height={24} />
          </button>
        </div>
        <div className={styles['dialog-body']}>
          <p id="reset-email-sent-message">
            If an account with this email exists, we have sent instructions to reset its password.
          </p>
          <Button className={styles.ok} onClick={() => confirmationRef.current?.close()}>
            OK
          </Button>
        </div>
      </dialog>
    </section>
  );
}
