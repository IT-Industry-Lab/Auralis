import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('./requestForgotPassword.ts', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2017, module: ts.ModuleKind.ESNext },
});
const { requestForgotPassword, ForgotPasswordError } = await import(
  `data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`
);
const credentials = { email: 'tester@example.test', recaptchaToken: 'fixture-token' };
const apiBaseUrl = 'https://api.example.test/api/v1/';
const request = (values = credentials, signal = new AbortController().signal) =>
  requestForgotPassword(values, apiBaseUrl, signal);
const matchesError = (code) => (error) =>
  error instanceof ForgotPasswordError && error.code === code;

test('posts email and token without cookies, caching, or redirects', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 201 }));
  assert.equal(await request(), undefined);
  assert.equal(fetch.mock.callCount(), 1);
  const [url, options] = fetch.mock.calls[0].arguments;
  assert.equal(url, 'https://api.example.test/api/v1/auth/forgot-password');
  assert.equal(options.method, 'POST');
  assert.equal(options.credentials, 'omit');
  assert.equal(options.cache, 'no-store');
  assert.equal(options.redirect, 'error');
  assert.equal(new Headers(options.headers).get('Content-Type'), 'application/json');
  assert.deepEqual(JSON.parse(options.body), credentials);
  assert.ok(options.signal instanceof AbortSignal);
});

test('never posts an empty token', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', () => assert.fail('unexpected request'));
  await assert.rejects(
    request({ ...credentials, recaptchaToken: '  ' }),
    matchesError('captcha-failed')
  );
  assert.equal(fetch.mock.callCount(), 0);
});

test('a cancelled form never posts', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', () => assert.fail('unexpected request'));
  await assert.rejects(request(credentials, AbortSignal.abort()), { name: 'AbortError' });
  assert.equal(fetch.mock.callCount(), 0);
});

test('successful responses do not expose account existence or server messages', async (t) => {
  for (const payload of [{ exists: true }, { exists: false }, { message: 'private details' }]) {
    const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json(payload));
    assert.equal(await request(), undefined);
    fetch.mock.restore();
  }
});

for (const [status, body, code] of [
  [400, { code: 'captcha_failed' }, 'captcha-failed'],
  [400, { message: 'captcha_failed' }, 'captcha-failed'],
  [400, { message: 'reCAPTCHA verification failed' }, 'captcha-failed'],
  [403, {}, 'captcha-failed'],
  [400, { code: 'rate_limited' }, 'rate-limited'],
  [429, {}, 'rate-limited'],
  [400, { message: "User with this email doesn't exist" }, 'invalid-request'],
  [422, {}, 'invalid-request'],
  [404, { message: 'private account details' }, 'unavailable'],
  [500, { code: 'captcha_failed' }, 'unavailable'],
  [503, {}, 'unavailable'],
]) {
  test(`maps HTTP ${status} / ${JSON.stringify(body)} to ${code}`, async (t) => {
    t.mock.method(globalThis, 'fetch', async () => Response.json(body, { status }));
    await assert.rejects(request(), (error) => {
      assert.ok(matchesError(code)(error));
      assert.equal(error.message, code);
      return true;
    });
  });
}

test('handles a non-JSON error response', async (t) => {
  t.mock.method(
    globalThis,
    'fetch',
    async () => new Response('<html>Error</html>', { status: 400 })
  );
  await assert.rejects(request(), matchesError('invalid-request'));
});

test('respects Retry-After seconds and HTTP dates without trusting malformed values', async (t) => {
  t.mock.method(Date, 'now', () => Date.UTC(2026, 11, 4, 10));
  for (const [value, expected] of [
    ['30', 30],
    ['Fri, 04 Dec 2026 10:01:00 GMT', 60],
    ['Fri, 04 Dec 2026 09:59:00 GMT', undefined],
    ['invalid', undefined],
    ['0', undefined],
    ['', undefined],
  ]) {
    const fetch = t.mock.method(
      globalThis,
      'fetch',
      async () => new Response(null, { status: 429, headers: { 'Retry-After': value } })
    );
    await assert.rejects(request(), (error) => {
      assert.ok(matchesError('rate-limited')(error));
      assert.equal(error.retryAfterSeconds, expected);
      return true;
    });
    fetch.mock.restore();
  }
});

test('a network failure is reported without automatic retries', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => {
    throw new TypeError('Failed to fetch');
  });
  await assert.rejects(request(), matchesError('network-error'));
  assert.equal(fetch.mock.callCount(), 1);
});

test('aborting the page also aborts the API request', async (t) => {
  const controller = new AbortController();
  t.mock.method(globalThis, 'fetch', async (_, options) => {
    controller.abort();
    options.signal.throwIfAborted();
  });
  await assert.rejects(request(credentials, controller.signal), matchesError('network-error'));
});
