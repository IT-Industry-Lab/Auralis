type RecaptchaV3 = {
  ready: (callback: () => void) => void;
  execute: (siteKey: string, options: { action: string }) => Promise<string>;
};

declare global {
  interface Window {
    grecaptcha?: RecaptchaV3;
  }
}

export class RecaptchaError extends Error {
  constructor() {
    super('Verification is temporarily unavailable. Please try again.');
    this.name = 'RecaptchaError';
  }
}

const VERIFICATION_TIMEOUT_MS = 15000;
let loading: Promise<RecaptchaV3> | undefined;

function loadRecaptcha(siteKey: string): Promise<RecaptchaV3> {
  if (loading) return loading;

  // Keep successful loads across SPA navigation. Failed loads can be retried.
  loading = new Promise<RecaptchaV3>((resolve, reject) => {
    const script = document.createElement('script');
    const timeout = setTimeout(fail, VERIFICATION_TIMEOUT_MS);

    function cleanup() {
      clearTimeout(timeout);
      script.removeEventListener('load', ready);
      script.removeEventListener('error', fail);
    }

    function fail() {
      cleanup();
      script.remove();
      reject(new RecaptchaError());
    }

    function ready() {
      const recaptcha = window.grecaptcha;
      if (!recaptcha) {
        fail();
        return;
      }
      try {
        recaptcha.ready(() => {
          cleanup();
          resolve(recaptcha);
        });
      } catch {
        fail();
      }
    }

    script.src = `https://www.google.com/recaptcha/api.js?render=${encodeURIComponent(siteKey)}`;
    script.async = true;
    script.addEventListener('load', ready);
    script.addEventListener('error', fail);
    document.head.appendChild(script);
  }).catch((error: unknown) => {
    loading = undefined;
    throw error;
  });

  return loading;
}

export async function getPasswordResetToken(siteKey: string, signal: AbortSignal): Promise<string> {
  signal.throwIfAborted();
  if (!siteKey || typeof window === 'undefined') throw new RecaptchaError();

  const recaptcha = await loadRecaptcha(siteKey);
  signal.throwIfAborted();

  return new Promise<string>((resolve, reject) => {
    const timeout = setTimeout(fail, VERIFICATION_TIMEOUT_MS);

    function cleanup() {
      clearTimeout(timeout);
      signal.removeEventListener('abort', fail);
    }

    function fail() {
      cleanup();
      reject(new RecaptchaError());
    }

    signal.addEventListener('abort', fail, { once: true });
    try {
      void recaptcha.execute(siteKey, { action: 'password_reset' }).then((token) => {
        if (typeof token !== 'string' || !token.trim()) {
          fail();
          return;
        }
        cleanup();
        resolve(token);
      }, fail);
    } catch {
      fail();
    }
  });
}
