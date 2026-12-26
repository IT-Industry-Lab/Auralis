import assert from 'node:assert/strict';
import { test } from 'node:test';
import { origin, setup } from './post-viewer.mjs';

async function openPost(t, count = 1) {
  const context = await setup(t, 9, count);
  const { page, button, api } = context;
  api.status = 204;
  const dialog = page.getByRole('dialog', { name: 'Delete Post' });
  async function requestDelete() {
    await button('Post actions').click();
    await button('Delete Post').click();
    await dialog.getByText('Are you sure you want to delete this post?').waitFor();
  }
  return { ...context, dialog, requestDelete };
}

test('UC-3 keeps the post and current photo on No, close, Escape and backdrop click', async (t) => {
  const { page, button, viewer, requestDelete, api } = await openPost(t);
  const second = viewer.locator('[aria-label="Show photo 2"][aria-pressed="true"]');
  await button('Next photo').click();
  await second.waitFor();
  for (const cancel of [
    () => button('No').click(),
    () => button('Close confirmation').click(),
    () => page.keyboard.press('Escape'),
    () => page.mouse.click(3, 3),
  ]) {
    await requestDelete();
    await cancel();
    await viewer.getByText('Original').waitFor();
    await second.waitFor();
    assert.equal(api.deletes, 0);
  }
});

test('UC-3 sends one authenticated DELETE and only removes the selected post after 204', async (t) => {
  const { page, button, dialog, requestDelete, api } = await openPost(t, 2);
  await requestDelete();
  const { promise, resolve } = Promise.withResolvers();
  api.pause = promise;
  await button('Yes').dblclick();
  await button('Deleting…').waitFor();
  assert.equal(await button('No').isDisabled(), true);
  assert.equal(await button('Close confirmation').isDisabled(), true);
  await page.keyboard.press('Escape');
  await page.mouse.click(3, 3);
  await dialog.waitFor();
  assert.equal(await button('Open post by Author: Original').count(), 1);
  resolve();
  await dialog.waitFor({ state: 'hidden' });
  await button('Open post by Author: Other 1').waitFor();
  await page.locator('main dl dd').last().filter({ hasText: /^1$/ }).waitFor();
  assert.equal(await page.getByRole('dialog').count(), 0);
  assert.equal(await button('Open post by Author: Original').count(), 0);
  assert.equal(page.url(), origin + '/profile/9');
  assert.equal(api.deletes, 1);
  assert.equal(api.writes.length, 0);
  await page.reload();
  await button('Open post by Author: Other 1').waitFor();
  assert.equal(await button('Open post by Author: Original').count(), 0);
});

test('UC-3 refills a full profile grid after deletion', async (t) => {
  const { button, requestDelete, api } = await openPost(t, 9);
  await requestDelete();
  await button('Yes').click();
  await button('Open post by Author: Other 8').waitFor();
  assert.equal(await button('Open post by Author: Original').count(), 0);
  assert.equal(api.deletes, 1);
});

test('UC-3 keeps the last post on failed requests and allows retry on mobile', async (t) => {
  const { page, button, viewer, dialog, requestDelete, api } = await openPost(t);
  await page.setViewportSize({ width: 375, height: 720 });
  await requestDelete();
  api.status = 0;
  await button('Yes').click();
  await dialog.getByText(/Could not delete/).waitFor();
  await button('No').click();
  await viewer.getByText('Original').waitFor();
  await requestDelete();
  api.status = 500;
  await button('Yes').click();
  await dialog.getByText(/Could not delete/).waitFor();
  api.status = 204;
  await button('Yes').click();
  await page.getByText('No posts yet.').waitFor();
  assert.equal(api.deletes, 3);
});

for (const [status, message] of [
  [401, /session has expired/],
  [403, /Only the owner/],
]) {
  test('UC-3 blocks another delete after ' + status, async (t) => {
    const { button, viewer, dialog, requestDelete, api } = await openPost(t);
    api.status = status;
    await requestDelete();
    await button('Yes').click();
    await dialog.getByText(message).waitFor();
    assert.equal(await button('Yes').isDisabled(), true);
    await button('No').click();
    await viewer.getByText('Original').waitFor();
    assert.equal(api.deletes, 1);
  });
}

test('UC-3 removes a stale cover and reports an already missing post on 404', async (t) => {
  const { page, button, requestDelete, api } = await openPost(t);
  api.status = 404;
  await requestDelete();
  await button('Yes').click();
  await page.getByText('This post is no longer available.').waitFor();
  await page.getByText('No posts yet.').waitFor();
  assert.equal(api.deletes, 1);
});
