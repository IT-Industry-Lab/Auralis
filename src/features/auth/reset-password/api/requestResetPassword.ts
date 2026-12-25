export type NewPasswordFields = {
  newPassword: string;
  confirmPassword: string;
};

type ResetErrorCode =
  | 'invalid-link'
  | 'unconfirmed-link'
  | 'invalid-password'
  | 'rate-limited'
  | 'unavailable'
  | 'network-error';

export class ResetPasswordError extends Error {
  constructor(readonly code: ResetErrorCode) {
    super(code);
  }
}

function classifyError(status: number, body: unknown): ResetErrorCode {
  if (status === 410) return 'invalid-link';
  if (status === 429) return 'rate-limited';
  if (status >= 500) return 'unavailable';

  if (body && typeof body === 'object') {
    const message = 'message' in body ? body.message : undefined;
    const code = 'code' in body ? body.code : undefined;
    const details = [code, message]
      .flat()
      .filter((value) => typeof value === 'string')
      .join(' ');
    if (/token|link/i.test(details) && /invalid|expired|used|not found/i.test(details)) {
      return 'invalid-link';
    }
    // The deployed API also returns this generic 400 for nonexistent tokens.
    if (status === 400 && message === 'Internal server error') return 'unconfirmed-link';
  }
  if (status === 400 || status === 422) return 'invalid-password';
  return 'unavailable';
}

export async function requestResetPassword(
  token: string,
  { newPassword, confirmPassword }: NewPasswordFields,
  apiBaseUrl: string,
  signal: AbortSignal
): Promise<void> {
  signal.throwIfAborted();
  if (!token.trim()) throw new ResetPasswordError('invalid-link');

  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl.replace(/\/$/, '')}/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      credentials: 'omit',
      cache: 'no-store',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
      signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
      body: JSON.stringify({ token, newPassword, confirmPassword }),
    });
  } catch {
    throw new ResetPasswordError('network-error');
  }

  if (response.ok) return;
  const body: unknown = await response.json().catch(() => null);
  throw new ResetPasswordError(classifyError(response.status, body));
}
