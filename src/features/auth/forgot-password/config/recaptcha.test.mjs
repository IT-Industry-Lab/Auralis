import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';

const source = await readFile(new URL('./recaptcha.ts', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2017, module: ts.ModuleKind.CommonJS },
});

function readKey(env) {
  const config = {};
  runInNewContext(outputText, { exports: config, process: { env } });
  return config.RECAPTCHA_SITE_KEY;
}

test('prefers the trimmed site key from the build environment', () => {
  assert.equal(readKey({ NEXT_PUBLIC_RECAPTCHA_SITE_KEY: '  custom-key  ' }), 'custom-key');
});

test('uses the public fallback when the site key is absent or blank', () => {
  const fallback = readKey({});
  assert.match(fallback, /^[A-Za-z0-9_-]{40}$/);
  assert.equal(readKey({ NEXT_PUBLIC_RECAPTCHA_SITE_KEY: '' }), fallback);
  assert.equal(readKey({ NEXT_PUBLIC_RECAPTCHA_SITE_KEY: '   ' }), fallback);
});
