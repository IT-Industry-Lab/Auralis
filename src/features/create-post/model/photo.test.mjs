import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('./photo.ts', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
});
const { invalidPhoto, validatePhotos } = await import(
  `data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`
);

test('accepts both formats at the exact 20 MiB boundary', () => {
  for (const type of ['image/png', 'image/jpeg']) {
    assert.equal(validatePhotos([{ type, size: 20 * 1024 ** 2 }], 9), '');
  }
});

test('rejects the whole selection if one file is oversized or unsupported', () => {
  const valid = { type: 'image/png', size: 100 };
  for (const file of [
    { ...valid, size: 20 * 1024 ** 2 + 1 },
    { ...valid, type: 'image/gif' },
  ]) {
    assert.equal(validatePhotos([valid, file], 0), invalidPhoto);
  }
});

test('counts existing and newly selected photos together', () => {
  const pair = Array(2).fill({ type: 'image/jpeg', size: 100 });
  assert.equal(validatePhotos(pair, 8), '');
  assert.equal(validatePhotos(pair, 9), 'You can add up to 10 photos.');
});
