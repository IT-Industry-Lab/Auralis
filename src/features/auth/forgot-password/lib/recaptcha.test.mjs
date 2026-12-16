import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { afterEach, beforeEach, test } from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('./recaptcha.ts', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2017, module: ts.ModuleKind.ESNext },
});
let moduleVersion = 0;
let scripts;
const siteKey = 'fixture-site-key';

async function loadModule() {
  return import(
    `data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}#${moduleVersion++}`
  );
}

function loaded(script, execute = async () => 'fresh-token', ready = (callback) => callback()) {
  window.grecaptcha = { ready, execute };
  script.dispatchEvent(new Event('load'));
}

beforeEach(() => {
  scripts = [];
  globalThis.window = {};
  globalThis.document = {
    createElement: () =>
      Object.assign(new EventTarget(), {
        remove() {
          this.removed = true;
        },
      }),
    head: { appendChild: (script) => scripts.push(script) },
  };
});

afterEach(() => {
  delete globalThis.window;
  delete globalThis.document;
});

test('loading the module is safe without browser globals', async () => {
  delete globalThis.window;
  delete globalThis.document;
  const { getPasswordResetToken, RecaptchaError } = await loadModule();
  await assert.rejects(
    getPasswordResetToken(siteKey, new AbortController().signal),
    RecaptchaError
  );
});

test('missing configuration never loads Google', async () => {
  const { getPasswordResetToken, RecaptchaError } = await loadModule();
  await assert.rejects(getPasswordResetToken('', new AbortController().signal), RecaptchaError);
  assert.equal(scripts.length, 0);
});

test('loads the script once and obtains a fresh password_reset token per attempt', async (t) => {
  const { getPasswordResetToken } = await loadModule();
  const execute = t.mock.fn(async (_, options) => {
    assert.equal(options.action, 'password_reset');
    return `fresh-token-${execute.mock.callCount() + 1}`;
  });
  const first = getPasswordResetToken(siteKey, new AbortController().signal);
  assert.equal(scripts.length, 1);
  assert.equal(scripts[0].src, `https://www.google.com/recaptcha/api.js?render=${siteKey}`);
  assert.equal(scripts[0].async, true);
  loaded(scripts[0], execute);
  assert.equal(await first, 'fresh-token-1');
  assert.equal(await getPasswordResetToken(siteKey, new AbortController().signal), 'fresh-token-2');
  assert.equal(execute.mock.calls[0].arguments[0], siteKey);
  assert.equal(scripts.length, 1);
});

test('concurrent callers share the script but never share tokens', async (t) => {
  const { getPasswordResetToken } = await loadModule();
  const first = getPasswordResetToken(siteKey, new AbortController().signal);
  const second = getPasswordResetToken(siteKey, new AbortController().signal);
  const execute = t.mock.fn(async () => `token-${execute.mock.callCount() + 1}`);
  loaded(scripts[0], execute);
  assert.deepEqual(await Promise.all([first, second]), ['token-1', 'token-2']);
  assert.equal(scripts.length, 1);
});

test('a blocked Google script fails closed and can be loaded again', async () => {
  const { getPasswordResetToken, RecaptchaError } = await loadModule();
  const first = getPasswordResetToken(siteKey, new AbortController().signal);
  scripts[0].dispatchEvent(new Event('error'));
  await assert.rejects(first, RecaptchaError);
  assert.equal(scripts[0].removed, true);
  const second = getPasswordResetToken(siteKey, new AbortController().signal);
  assert.equal(scripts.length, 2);
  loaded(scripts[1]);
  assert.equal(await second, 'fresh-token');
});

for (const stage of ['script', 'ready', 'execute']) {
  test(`a stalled ${stage} cannot leave the form pending indefinitely`, async (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const { getPasswordResetToken, RecaptchaError } = await loadModule();
    const pending = getPasswordResetToken(siteKey, new AbortController().signal);
    if (stage === 'ready') loaded(scripts[0], undefined, () => {});
    if (stage === 'execute') {
      loaded(scripts[0], () => new Promise(() => {}));
      await Promise.resolve();
      await Promise.resolve();
    }
    const rejected = assert.rejects(pending, RecaptchaError);
    t.mock.timers.tick(15000);
    await rejected;
  });
}

test('empty or rejected tokens cannot be used and a new execute can recover', async () => {
  const { getPasswordResetToken, RecaptchaError } = await loadModule();
  const pending = getPasswordResetToken(siteKey, new AbortController().signal);
  loaded(scripts[0], async () => ' ');
  await assert.rejects(pending, RecaptchaError);
  window.grecaptcha.execute = async () => {
    throw new Error('Google unavailable');
  };
  await assert.rejects(
    getPasswordResetToken(siteKey, new AbortController().signal),
    RecaptchaError
  );
  window.grecaptcha.execute = () => {
    throw new Error('Invalid site key');
  };
  await assert.rejects(
    getPasswordResetToken(siteKey, new AbortController().signal),
    RecaptchaError
  );
  window.grecaptcha.execute = async () => 'recovered-token';
  assert.equal(
    await getPasswordResetToken(siteKey, new AbortController().signal),
    'recovered-token'
  );
});

test('leaving the page before Google loads prevents token execution', async (t) => {
  const { getPasswordResetToken } = await loadModule();
  const controller = new AbortController();
  const pending = getPasswordResetToken(siteKey, controller.signal);
  const execute = t.mock.fn(async () => 'unexpected-token');
  controller.abort();
  loaded(scripts[0], execute);
  await assert.rejects(pending, { name: 'AbortError' });
  assert.equal(execute.mock.callCount(), 0);
});

test('leaving the page during execute stops waiting for Google', async () => {
  const { getPasswordResetToken, RecaptchaError } = await loadModule();
  const controller = new AbortController();
  const pending = getPasswordResetToken(siteKey, controller.signal);
  loaded(scripts[0], () => new Promise(() => {}));
  await Promise.resolve();
  await Promise.resolve();
  controller.abort();
  await assert.rejects(pending, RecaptchaError);
});
