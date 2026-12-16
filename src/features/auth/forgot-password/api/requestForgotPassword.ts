export type ForgotPasswordCredentials = {
  email: string;
  recaptchaToken: string;
};

type ForgotPasswordErrorCode =
  'captcha-failed' | 'rate-limited' | 'invalid-request' | 'network-error' | 'unavailable';

export class ForgotPasswordError extends Error {
  constructor(
    readonly code: ForgotPasswordErrorCode,
    readonly retryAfterSeconds?: number
  ) {
    super(code);
    this.name = 'ForgotPasswordError';
  }
}

function getRetryAfter(value: string | null): number | undefined {
  if (!value?.trim()) return undefined;
  const seconds = /^\d+$/.test(value) ? Number(value) : (Date.parse(value) - Date.now()) / 1000;
  return Number.isFinite(seconds) && seconds > 0 ? Math.ceil(seconds) : undefined;
}

export async function requestForgotPassword(
  credentials: ForgotPasswordCredentials,
  apiBaseUrl: string,
  signal: AbortSignal
): Promise<void> {
  signal.throwIfAborted();
  if (!credentials.recaptchaToken.trim()) throw new ForgotPasswordError('captcha-failed');

  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl.replace(/\/$/, '')}/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      credentials: 'omit',
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
      body: JSON.stringify(credentials),
    });
  } catch {
    throw new ForgotPasswordError('network-error');
  }

  if (response.ok) return;
  if (response.status === 429) {
    throw new ForgotPasswordError(
      'rate-limited',
      getRetryAfter(response.headers.get('Retry-After'))
    );
  }
  if (response.status >= 500) throw new ForgotPasswordError('unavailable');

  const payload: unknown = await response.json().catch(() => null);
  const code =
    typeof payload === 'object' && payload !== null
      ? 'code' in payload
        ? payload.code
        : 'message' in payload
          ? payload.message
          : undefined
      : undefined;

  if (code === 'rate_limited') {
    throw new ForgotPasswordError(
      'rate-limited',
      getRetryAfter(response.headers.get('Retry-After'))
    );
  }
  if (
    code === 'captcha_failed' ||
    code === 'reCAPTCHA verification failed' ||
    response.status === 403
  ) {
    throw new ForgotPasswordError('captcha-failed');
  }
  if (response.status === 400 || response.status === 422) {
    throw new ForgotPasswordError('invalid-request');
  }
  throw new ForgotPasswordError('unavailable');
}
