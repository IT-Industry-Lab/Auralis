import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('./requestResetPassword.ts', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2019, module: ts.ModuleKind.ESNext },
});
const { requestResetPassword } = await import(
  `data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`
);
const fields = { newPassword: ' Test value ', confirmPassword: ' Test value ' };
const request = (token = 'fixture', signal = new AbortController().signal) =>
  requestResetPassword(token, fields, 'https://api.example.test/api/v1/', signal);

test('posts the reset DTO without cookies, redirects or a referrer', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 201 }));
  await request();
  assert.equal(fetch.mock.callCount(), 1);
  const [url, options] = fetch.mock.calls[0].arguments;
  assert.equal(url, 'https://api.example.test/api/v1/auth/reset-password');
  assert.equal(options.method, 'POST');
  assert.equal(options.credentials, 'omit');
  assert.equal(options.cache, 'no-store');
  assert.equal(options.redirect, 'error');
  assert.equal(options.referrerPolicy, 'no-referrer');
  assert.deepEqual(JSON.parse(options.body), { token: 'fixture', ...fields });
});

test('never posts missing tokens or cancelled submissions', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', () => assert.fail('unexpected request'));
  await assert.rejects(request('  '), { code: 'invalid-link' });
  await assert.rejects(request('fixture', AbortSignal.abort()), { name: 'AbortError' });
  assert.equal(fetch.mock.callCount(), 0);
});

test('separates invalid links, ambiguous responses, validation and service errors', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch');
  for (const [status, payload, code] of [
    [400, { message: 'Invalid or expired reset token' }, 'invalid-link'],
    [401, { code: 'token_already_used' }, 'invalid-link'],
    [410, {}, 'invalid-link'],
    [400, { message: 'Internal server error' }, 'unconfirmed-link'],
    [400, { message: ['Passwords do not match'] }, 'invalid-password'],
    [429, {}, 'rate-limited'],
    [503, { message: 'Internal server error' }, 'unavailable'],
  ]) {
    fetch.mock.mockImplementation(async () => Response.json(payload, { status }));
    await assert.rejects(request(), { code, message: code });
  }
});

test('reports a network failure without retrying', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => {
    throw new TypeError('Failed to fetch');
  });
  await assert.rejects(request(), { code: 'network-error' });
  assert.equal(fetch.mock.callCount(), 1);
});
