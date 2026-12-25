// Run with the local dev server on port 3000 and Playwright + Chrome available to Node.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { publicProfile } from './profile-fixture.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const origin = process.env.AURALIS_ORIGIN ?? 'http://127.0.0.1:3000';

async function setup(t, authorId = 9) {
  const browser = await chromium.launch({ channel: 'chrome' });
  t.after(() => browser.close());
  const page = await browser.newPage({
    storageState: {
      cookies: [],
      origins: [{ origin, localStorage: [{ name: 'auralis.accessToken', value: 'test-session' }] }],
    },
  });
  page.setDefaultTimeout(10000);
  const items = [];
  const files = new Map();
  const api = {
    failedPhotoRequests: 0,
    postStatus: 201,
    detailStatus: 200,
    attempts: 0,
    details: 0,
  };
  await page.route('**/*', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (files.has(url.href)) {
      if (api.failedPhotoRequests > 0 && url.pathname === '/testing/2-1.png') {
        api.failedPhotoRequests--;
        return route.abort('failed');
      }
      return route.fulfill(files.get(url.href));
    }
    if (url.pathname === '/api/v1/users/' + authorId + '/profile') {
      return route.fulfill({ json: publicProfile(authorId, 'Author', items.length) });
    }
    if (url.pathname === '/api/v1/posts/user/' + authorId) {
      assert.equal(url.search, '?limit=8');
      assert.equal(req.headers().authorization, undefined);
      return route.fulfill({ json: { items, nextCursor: null, hasMore: false } });
    }
    if (url.pathname === '/api/v1/posts' && req.method() === 'POST') {
      api.attempts++;
      assert.equal(req.headers().authorization, 'Bearer test-session');
      const type = req.headers()['content-type'];
      assert.match(type, /^multipart\/form-data; boundary=/);
      const form = await new Response(req.postDataBuffer(), {
        headers: { 'Content-Type': type },
      }).formData();
      const photos = form.getAll('files');
      assert.ok(photos.length);
      const description = form.get('description');
      if (api.postStatus !== 201) return route.fulfill({ status: api.postStatus, json: {} });
      const id = items.length + 1;
      const images = [];
      for (const [order, file] of photos.entries()) {
        assert.ok(['image/png', 'image/jpeg'].includes(file.type));
        assert.ok(file.size);
        const ext = file.type === 'image/png' ? 'png' : 'jpg';
        assert.equal(file.name, 'photo-' + (order + 1) + '.' + ext);
        const url = origin + '/testing/' + id + '-' + order + '.' + ext;
        files.set(url, { contentType: file.type, body: Buffer.from(await file.arrayBuffer()) });
        images.unshift({ id: order + 1, order, url });
      }
      const now = new Date().toISOString();
      const post = { id, authorId, description, images, createdAt: now, updatedAt: now };
      items.unshift(post);
      return route.fulfill({ status: 201, json: post });
    }
    if (url.pathname.startsWith('/api/v1/posts/')) {
      api.details++;
      assert.equal(req.headers().authorization, undefined);
      const post = items.find((item) => item.id === Number(url.pathname.split('/').pop()));
      assert.ok(post);
      return route.fulfill({
        status: api.detailStatus,
        json: api.detailStatus === 200 ? post : {},
      });
    }
    if (url.pathname.endsWith('/auth/me')) {
      return route.fulfill({
        json: { id: authorId, name: 'Author', email: 'a@example.test' },
      });
    }
    return url.origin === origin ? route.continue() : route.abort();
  });
  const button = (name) => page.getByRole('button', { name, exact: true });
  const dialog = (name) => page.getByRole('dialog', { name, exact: true });
  async function openCreate() {
    // A hard navigation would discard the route cache and mask the regression.
    await page.getByRole('link', { name: 'Create', exact: true }).first().click();
    await dialog('Add Photo').waitFor();
    assert.equal(await button('Publish').count(), 0);
  }
  async function makePhoto(color, mimeType = 'image/png') {
    const data = await page.evaluate(
      ([fill, type]) => {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = fill;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        return canvas.toDataURL(type).split(',')[1];
      },
      [color, mimeType]
    );
    return {
      name: color + (mimeType === 'image/png' ? '.png' : '.jpg'),
      mimeType,
      buffer: Buffer.from(data, 'base64'),
    };
  }
  async function selectPhotos(files) {
    const chooser = page.waitForEvent('filechooser');
    await button('Select from Computer').click();
    await (await chooser).setFiles(files);
  }
  async function addPhotos(description, colors) {
    await selectPhotos(await Promise.all(colors.map((color) => makePhoto(color))));
    await dialog('Cropping').getByRole('button', { name: 'Next', exact: true }).click();
    await dialog('Filters').getByRole('button', { name: 'Next', exact: true }).click();
    const text = dialog('Publication').getByRole('textbox');
    assert.equal(await text.inputValue(), '');
    await text.fill(description);
  }
  await page.goto(origin + '/profile');
  await page.waitForURL(origin + '/profile/' + authorId);
  await openCreate();
  return { page, dialog, button, makePhoto, selectPhotos, addPhotos, openCreate, items, api };
}

async function checkWarning(dialog, button) {
  const confirm = dialog('Close');
  await confirm
    .getByText('Do you really want to close the creation of a publication?', { exact: true })
    .waitFor();
  await confirm.getByText('If you close everything will be deleted', { exact: true }).waitFor();
  assert.equal(await button('Save draft').count(), 0);
}

test('UC-1 reopens Create without duplicate keys when the editor session matches the author ID', async (t) => {
  const { page, addPhotos, button, openCreate, api } = await setup(t, 1);
  const warnings = [];
  page.on('console', (message) => {
    if (message.text().includes('two children with the same key')) warnings.push(message.text());
  });
  await addPhotos('First post', ['green']);
  await button('Publish').click();
  await page.waitForURL(origin + '/profile/1');
  await page.locator('main dl:visible dd').last().filter({ hasText: /^1$/ }).waitFor();
  await openCreate();
  assert.equal(api.attempts, 1);
  assert.deepEqual(warnings, []);
});

test('UC-1 rejects invalid selections and allows returning to the crop without losing photos', async (t) => {
  const app = await setup(t);
  const { selectPhotos, makePhoto, dialog, button, page, api } = app;
  const invalidMessage = 'The photo must be less than 20 Mb and have JPEG or PNG format';
  for (const invalid of [
    { name: 'wrong.gif', mimeType: 'image/gif', buffer: Buffer.from('GIF89a') },
    { name: 'wrong.png', mimeType: 'image/png', buffer: Buffer.from('not a PNG') },
    { name: 'large.jpg', mimeType: 'image/jpeg', buffer: Buffer.alloc(20 * 1024 * 1024 + 1) },
  ]) {
    await selectPhotos([invalid]);
    await dialog('Error').getByText(invalidMessage, { exact: true }).waitFor();
    await button(invalid.name === 'wrong.png' ? 'Close error' : 'OK').click();
    await dialog('Add Photo').waitFor();
  }
  const photo = await makePhoto('green');
  await selectPhotos(Array(11).fill(photo));
  await dialog('Error').getByText('You can add up to 10 photos.').waitFor();
  await button('OK').click();
  await selectPhotos([photo]);
  for (const action of ['Discard', 'Close confirmation', 'Close without saving']) {
    await button('Back').click();
    await checkWarning(dialog, button);
    await button(action).click();
    if (action !== 'Close without saving') await dialog('Cropping').waitFor();
  }
  await page.waitForURL(origin + '/profile/9');
  assert.equal(api.attempts, 0);
});

test('UC-1 publishes multipart photos, displays API posts and always reopens an empty editor', async (t) => {
  const app = await setup(t);
  const { page, dialog, button, addPhotos, openCreate, items, api } = app;
  await addPhotos('First post', ['green']);
  await button('Publish').click();
  await page.waitForURL(origin + '/profile/9');
  await openCreate();
  await addPhotos('Second post', ['red', 'blue']);
  const description = dialog('Publication').getByRole('textbox');
  await description.fill('a'.repeat(501));
  assert.equal((await description.inputValue()).length, 500);
  await description.fill('Second post');
  await button('Back').click();
  await dialog('Filters').waitFor();
  await button('Next').click();
  for (const action of ['Discard', 'Close confirmation']) {
    await page.mouse.click(5, 5);
    await checkWarning(dialog, button);
    await button(action).click();
    assert.equal(await description.inputValue(), 'Second post');
    assert.equal(api.attempts, 1);
  }
  for (const [status, message] of [
    [400, 'Check the file size'],
    [401, 'Your session has expired'],
    [500, 'Could not confirm publication'],
  ]) {
    api.postStatus = status;
    await button('Publish').click();
    await dialog('Error').getByText(new RegExp(message)).waitFor();
    await button('OK').click();
    assert.equal(items.length, 1);
  }
  api.postStatus = 201;
  assert.equal(await dialog('Publication').getByRole('textbox').inputValue(), 'Second post');
  await button('Publish').click();
  await page.waitForURL(origin + '/profile/9');
  assert.equal(api.attempts, 5);
  assert.equal(items[0].images.length, 2);
  const covers = page.getByRole('button', { name: /^Open post by Author:/ });
  await covers.nth(1).waitFor();
  assert.match(await covers.first().getAttribute('aria-label'), /Second post/);
  await page.reload();
  await covers.nth(1).waitFor();
  assert.equal(await covers.count(), 2);
  assert.match(await covers.first().getAttribute('aria-label'), /Second post/);
  assert.equal(await covers.first().locator('img').count(), 1);
  assert.equal(await page.getByText('Second post', { exact: true }).count(), 0);
  const pixel = async (image) =>
    image.evaluate(async (img) => {
      await img.decode();
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, 1, 1);
      return Array.from(ctx.getImageData(0, 0, 1, 1).data);
    });
  assert.deepEqual(await pixel(covers.first().locator('img')), [255, 0, 0, 255]);
  api.failedPhotoRequests = 2;
  await covers.first().press('Enter');
  const viewer = dialog('My post');
  await viewer.locator('header').getByText('Author', { exact: true }).waitFor();
  await viewer.locator('p').getByText('Author', { exact: true }).waitFor();
  await viewer.getByText('Second post', { exact: true }).waitFor();
  const firstDot = button('Show photo 1');
  assert.equal(await firstDot.getAttribute('aria-pressed'), 'true');
  await button('Next photo').click();
  await viewer.locator('button[aria-label="Show photo 2"][aria-pressed="true"]').waitFor();
  await button('Retry photo').click();
  assert.equal(api.failedPhotoRequests, 0);
  assert.deepEqual(
    await pixel(viewer.getByRole('img', { name: 'Photo 2 of 2' })),
    [0, 0, 255, 255]
  );
  await page.keyboard.press('Escape');
  await viewer.waitFor({ state: 'hidden' });
  await covers.first().click();
  assert.equal(await firstDot.getAttribute('aria-pressed'), 'true');
  await button('Close post').click();
  await covers.nth(1).click();
  await viewer.getByText('First post', { exact: true }).waitFor();
  assert.equal(await button('Next photo').count(), 0);
  await page.mouse.click(5, 5);
  await viewer.waitFor({ state: 'hidden' });
  await openCreate();
  assert.equal(await button('Open Draft').count(), 0);
  await addPhotos('Discard this', ['blue']);
  await page.keyboard.press('Escape');
  await checkWarning(dialog, button);
  await button('Close without saving').click();
  await page.waitForURL(origin + '/profile/9');
  assert.equal(api.attempts, 5);
  api.detailStatus = 500;
  await covers.first().click();
  await button('Could not refresh post. Try again').waitFor();
  await viewer.getByText('Second post', { exact: true }).waitFor();
  api.detailStatus = 404;
  await button('Could not refresh post. Try again').click();
  await viewer.getByText('This post is no longer available.').waitFor();
  assert.ok(api.details >= 2);
  await button('Close post').click();
  await openCreate();
  await addPhotos('', ['green']);
  await button('Publish').click();
  await page.waitForURL(origin + '/profile/9');
  await covers.nth(2).waitFor();
  assert.equal(items[0].description, null);
  assert.equal(api.attempts, 6);
  assert.equal(
    await page.evaluate(async () =>
      (await indexedDB.databases()).some((db) => db.name === 'auralis-local-posts')
    ),
    false
  );
});

test('UC-1 shows a skeleton and retries only the failed cover before opening the post', async (t) => {
  const { page, button, dialog, addPhotos, api } = await setup(t);
  await addPhotos('Cover retry', ['red']);
  await button('Publish').click();
  await page.waitForURL(origin + '/profile/9');
  const cover = button('Open post by Author: Cover retry');
  await cover.locator('img').evaluate((img) => img.decode());
  let requests = 0;
  await page.route('**/testing/1-0.png', (route) => {
    requests++;
    return requests <= 2 ? route.abort('failed') : route.fallback();
  });
  await page.reload();
  const loading = page.getByRole('status', { name: 'Loading photo' });
  await loading.waitFor();
  const retry = button('Retry photo');
  await retry.waitFor();
  assert.equal(requests, 2);
  assert.equal(await page.getByText('Open post', { exact: true }).count(), 0);
  await retry.click();
  await cover.locator('img').evaluate((img) => img.decode());
  await loading.waitFor({ state: 'hidden' });
  assert.equal(requests, 3);
  assert.equal(api.attempts, 1);
  assert.equal(api.details, 0);
  assert.equal(await dialog('My post').count(), 0);
  await cover.click();
  await dialog('My post').waitFor();
});

test('UC-1 waits 45 seconds before offering to retry a slow cover', async (t) => {
  const { page, button, addPhotos } = await setup(t);
  await addPhotos('Slow cover', ['blue']);
  await button('Publish').click();
  await page.waitForURL(origin + '/profile/9');
  const cover = button('Open post by Author: Slow cover');
  await cover.locator('img').evaluate((img) => img.decode());

  await page.clock.install();
  const { promise, resolve } = Promise.withResolvers();
  await page.route('**/testing/1-0.png', async (route) => {
    await promise;
    await route.fallback();
  });
  await page.reload({ waitUntil: 'domcontentloaded' });
  const loading = page.getByRole('status', { name: 'Loading photo' });
  await loading.waitFor();
  const retry = button('Retry photo');
  await page.clock.fastForward(43_000);
  assert.equal(await loading.isVisible(), true);
  assert.equal(await retry.count(), 0);
  await page.clock.fastForward(2_000);
  await retry.waitFor();
  resolve();
  await cover.locator('img').evaluate((img) => img.decode());
  await retry.waitFor({ state: 'hidden' });
});

test('UC-1 uploads ten photos in order with independent crops and filters across sign-ins', async (t) => {
  const { page, dialog, button, selectPhotos, makePhoto, items, api } = await setup(t);
  await selectPhotos([
    await makePhoto('red', 'image/jpeg'),
    ...Array(9).fill(await makePhoto('blue')),
  ]);
  await button('Photo gallery').click();
  assert.equal(await button('Add photos').count(), 0);
  await button('Remove photo 10').click();
  const chooser = page.waitForEvent('filechooser');
  await button('Add photos').click();
  await (await chooser).setFiles([await makePhoto('green')]);
  await button('Select photo 1').click();
  for (const ratio of ['4:5', '16:9', '1:1']) {
    await button('Aspect ratio').click();
    await button(ratio).click();
  }
  await button('Zoom').click();
  const zoom = page.getByRole('slider', { name: 'Photo zoom' });
  await zoom.press('ArrowRight');
  assert.equal(await zoom.inputValue(), '1.05');
  await button('Next').click();
  await button('Moon').click();
  await button('Next photo').click();
  await button('Lark').click();
  await button('Next').click();
  await dialog('Publication').getByRole('textbox').fill('Ten photos');
  await button('Back').click();
  assert.equal(await button('Lark').getAttribute('aria-pressed'), 'true');
  await button('Previous photo').click();
  assert.equal(await button('Moon').getAttribute('aria-pressed'), 'true');
  await button('Next').click();
  await button('Publish').click();
  await page.waitForURL(origin + '/profile/9');
  assert.equal(api.attempts, 1);
  assert.equal(items[0].images.length, 10);
  const cover = page.getByRole('button', { name: 'Open post by Author: Ten photos' });
  await cover.waitFor();
  const result = await cover.locator('img').evaluate(async (img) => {
    await img.decode();
    const ctx = document.createElement('canvas').getContext('2d');
    ctx.drawImage(img, 0, 0, 1, 1);
    return {
      width: img.naturalWidth,
      height: img.naturalHeight,
      rgb: [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3),
    };
  });
  assert.equal(result.width, result.height);
  assert.ok(result.width < 150);
  assert.equal(new Set(result.rgb).size, 1);
  await page.evaluate(() => localStorage.removeItem('auralis.accessToken'));
  await page.reload();
  await button('Open post by Author: Ten photos').waitFor();
  await page.goto(origin + '/profile');
  await page.waitForURL(origin + '/sign-in');
  await page.evaluate(() => localStorage.setItem('auralis.accessToken', 'test-session'));
  await page.goto(origin + '/profile');
  await cover.click();
  await dialog('My post')
    .getByRole('img', { name: 'Photo 10 of 10' })
    .waitFor({ state: 'attached' });
  assert.equal(api.attempts, 1);
});
