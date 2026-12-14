// Same local server and Playwright + Chrome setup as create-post-reopen.mjs.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';

const { chromium } = createRequire(import.meta.url)('playwright');
const origin = 'http://127.0.0.1:3000';

async function setup(t, detailAuthorId = 9) {
  const browser = await chromium.launch({ channel: 'chrome' });
  t.after(() => browser.close());
  const page = await browser.newPage({
    storageState: {
      cookies: [],
      origins: [{ origin, localStorage: [{ name: 'auralis.accessToken', value: 'test-session' }] }],
    },
  });
  page.setDefaultTimeout(6000);
  const post = {
    id: 17,
    authorId: 9,
    description: 'Original',
    images: [0, 1].map((order) => ({ id: order + 1, order, url: origin + '/photo/' + order })),
    createdAt: '2026-01-08T10:00:00Z',
    updatedAt: '2026-01-08T10:00:00Z',
  };
  const api = { writes: [], reads: 0, status: 200, pause: null };
  await page.route('**/*', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.pathname.endsWith('/auth/me')) {
      return route.fulfill({ json: { id: 9, name: 'Author', email: 'a@example.test' } });
    }
    if (url.pathname.startsWith('/photo/')) {
      return route.fulfill({
        contentType: 'image/svg+xml',
        body: '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"/>',
      });
    }
    if (url.pathname === '/api/v1/posts/user/9') {
      api.reads++;
      return route.fulfill({ json: { items: [post] } });
    }
    if (url.pathname === '/api/v1/posts/17') {
      if (request.method() === 'GET') {
        api.reads++;
        return route.fulfill({ json: { ...post, authorId: detailAuthorId } });
      }
      assert.equal(request.method(), 'PUT');
      assert.equal(request.headers().authorization, 'Bearer test-session');
      assert.equal(request.headers()['content-type'], 'application/json');
      const body = request.postDataJSON();
      api.writes.push(body);
      if (api.pause) await api.pause;
      if (api.status === 0) return route.abort('failed');
      if (api.status !== 200) return route.fulfill({ status: api.status, json: {} });
      post.description = body.description;
      return route.fulfill({ json: post });
    }
    return url.origin === origin ? route.continue() : route.abort();
  });

  const button = (name) => page.getByRole('button', { name, exact: true });
  const dialog = (name) => page.getByRole('dialog', { name, exact: true });
  const viewer = dialog('My post');
  const editor = dialog('Edit Post');
  const confirmation = dialog('Close Post');
  const field = editor.getByRole('textbox');
  async function edit() {
    await button('Post actions').click();
    await button('Edit Post').click();
    await field.waitFor();
  }
  await page.goto(origin + '/profile');
  await button('Open post by Author: Original').click();
  await viewer.getByText('Original').waitFor();
  return { page, button, viewer, editor, field, confirmation, edit, api };
}

test('UC-2 hides editing when the loaded post belongs to another author', async (t) => {
  const { button, api } = await setup(t, 22);
  await button('Could not refresh post. Try again').waitFor();
  assert.equal(await button('Post actions').count(), 0);
  assert.equal(api.writes.length, 0);
});

test('UC-2 closes the menu and an unchanged editor without discarding the viewer', async (t) => {
  const { page, button, viewer, field, edit, api } = await setup(t);
  await button('Post actions').click();
  assert.equal(await button('Delete Post').isDisabled(), true);
  await page.keyboard.press('Escape');
  await button('Edit Post').waitFor({ state: 'hidden' });
  await viewer.waitFor();
  await button('Post actions').click();
  await viewer.getByText('Original').click();
  await button('Edit Post').waitFor({ state: 'hidden' });
  await edit();
  assert.equal(await field.inputValue(), 'Original');
  assert.equal(await button('Save Changes').isDisabled(), true);
  await button('Close editor').click();
  await viewer.waitFor();
  await edit();
  await field.fill('Temporary');
  await field.fill('Original');
  await page.mouse.click(4, 4);
  await viewer.waitFor();
  assert.equal(api.writes.length, 0);
});

test('UC-2 confirms unsaved changes and retains the draft until Yes', async (t) => {
  const { page, button, viewer, field, edit, confirmation, api } = await setup(t);
  await edit();
  await field.fill('Draft');
  await button('Close editor').click();
  await confirmation.getByText(/Do you really want to finish editing/).waitFor();
  await button('No').click();
  assert.equal(await field.inputValue(), 'Draft');
  await page.mouse.click(4, 4);
  await button('Close confirmation').click();
  assert.equal(await field.inputValue(), 'Draft');
  await page.keyboard.press('Escape');
  await confirmation.waitFor();
  await page.keyboard.press('Escape');
  await confirmation.waitFor({ state: 'hidden' });
  assert.equal(await field.inputValue(), 'Draft');
  await button('Close editor').click();
  await button('Yes').click();
  await viewer.getByText('Original').waitFor();
  await edit();
  assert.equal(await field.inputValue(), 'Original');
  assert.equal(api.writes.length, 0);
});

test('UC-2 sends one PUT, updates both caches, keeps the selected photo and allows clearing', async (t) => {
  const { page, button, viewer, editor, field, edit, api } = await setup(t);
  await button('Next photo').click();
  await viewer.locator('[aria-label="Show photo 2"][aria-pressed="true"]').waitFor();
  await edit();
  assert.equal(await editor.getByRole('img').getAttribute('src'), origin + '/photo/1');
  await field.fill('x'.repeat(501));
  assert.equal((await field.inputValue()).length, 500);
  await editor.getByText('500/500').waitFor();
  await field.fill('Saved');
  const reads = api.reads;
  const { promise, resolve } = Promise.withResolvers();
  api.pause = promise;
  await button('Save Changes').dblclick();
  assert.equal(await button('Saving…').isDisabled(), true);
  await page.keyboard.press('Escape');
  await editor.waitFor();
  resolve();
  await viewer.getByText('Saved').waitFor();
  await viewer.locator('[aria-label="Show photo 2"][aria-pressed="true"]').waitFor();
  assert.deepEqual(api.writes, [{ description: 'Saved' }]);
  assert.equal(api.reads, reads);
  await button('Close post').click();
  await button('Open post by Author: Saved').waitFor();
  await page.reload();
  await button('Open post by Author: Saved').click();
  await edit();
  assert.equal(await field.inputValue(), 'Saved');
  await field.fill('');
  await button('Save Changes').click();
  await viewer.waitFor();
  assert.equal(await viewer.getByText('Saved').count(), 0);
  assert.deepEqual(api.writes[1], { description: null });
  await edit();
  assert.equal(await field.inputValue(), '');
});

test('UC-2 keeps text on validation, network and server errors and supports retry', async (t) => {
  const { button, viewer, editor, field, edit, api, page } = await setup(t);
  await page.setViewportSize({ width: 375, height: 720 });
  await edit();
  await field.fill('Draft');
  api.status = 400;
  await button('Save Changes').click();
  await editor.getByText(/Invalid description/).waitFor();
  await field.fill('Fixed');
  for (const status of [0, 500]) {
    api.status = status;
    await button('Save Changes').click();
    await editor
      .getByRole('alert')
      .getByText(/Could not save/)
      .waitFor();
    assert.equal(await field.inputValue(), 'Fixed');
  }
  api.status = 200;
  await button('Save Changes').click();
  await viewer.getByText('Fixed').waitFor();
  assert.equal(api.writes.length, 4);
});

for (const [status, pattern] of [
  [401, /session has expired/],
  [403, /Only the owner/],
  [404, /no longer available/],
]) {
  test('UC-2 handles ' + status + ' without overwriting the post', async (t) => {
    const { button, editor, field, edit, api } = await setup(t);
    await edit();
    await field.fill('Draft');
    api.status = status;
    await button('Save Changes').click();
    await editor.getByText(pattern).waitFor();
    assert.equal(await field.inputValue(), 'Draft');
    assert.equal(await button('Save Changes').isDisabled(), true);
    assert.equal(api.writes.length, 1);
  });
}
