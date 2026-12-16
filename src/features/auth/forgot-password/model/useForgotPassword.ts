'use client';

import { useMutation } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { AUTH_API_BASE_URL } from '../../session/apiBaseUrl';
import { requestForgotPassword, ForgotPasswordError } from '../api/requestForgotPassword';
import { RECAPTCHA_SITE_KEY } from '../config/recaptcha';
import { getPasswordResetToken, type RecaptchaError } from '../lib/recaptcha';

export function useForgotPassword(onSuccess: () => void) {
  const activeRequest = useRef<AbortController | null>(null);
  const [retryAt, setRetryAt] = useState(0);
  const [retryInSeconds, setRetryInSeconds] = useState(0);
  const mutation = useMutation<
    void,
    ForgotPasswordError | RecaptchaError,
    { email: string; signal: AbortSignal }
  >({
    mutationFn: async ({ email, signal }) => {
      const recaptchaToken = await getPasswordResetToken(RECAPTCHA_SITE_KEY, signal);
      await requestForgotPassword({ email, recaptchaToken }, AUTH_API_BASE_URL, signal);
    },
    retry: false,
    gcTime: 0,
    networkMode: 'always',
    onSuccess: () => {
      if (activeRequest.current && !activeRequest.current.signal.aborted) onSuccess();
    },
    onError: (error) => {
      if (error instanceof ForgotPasswordError && error.retryAfterSeconds) {
        setRetryAt(Date.now() + error.retryAfterSeconds * 1000);
        setRetryInSeconds(error.retryAfterSeconds);
      }
    },
    onSettled: () => {
      activeRequest.current = null;
    },
  });

  useEffect(() => () => activeRequest.current?.abort(), []);

  useEffect(() => {
    if (!retryAt) return;
    const interval = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((retryAt - Date.now()) / 1000));
      setRetryInSeconds(remaining);
      if (remaining === 0) clearInterval(interval);
    }, 1000);
    return () => clearInterval(interval);
  }, [retryAt]);

  function sendLink(email: string) {
    // Guard the token request as well as the HTTP request against rapid submits.
    if (activeRequest.current || Date.now() < retryAt) return;
    const controller = new AbortController();
    activeRequest.current = controller;
    mutation.mutate({ email: email.trim(), signal: controller.signal });
  }

  return { ...mutation, sendLink, retryInSeconds };
}
