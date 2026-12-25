// Run against the local server with Playwright and Chrome, as in auth-layout.mjs.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { origin } from './post-viewer.mjs';
import { publicProfile } from './profile-fixture.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');

function post(id) {
  const date = new Date(Date.UTC(2025, 0, id)).toISOString();
  return {
    id,
    authorId: id,
    author: {
      id,
      username: 'Author' + id,
      avatarUrl: id === 5 ? 'https://avatar.example.test/fail' : null,
    },
    description:
      {
        5: 'A long description of this public photo. '.repeat(12),
        4: 'First line\nSecond line\nThird line\nFourth line',
        3: 'Short description',
      }[id] ?? null,
    images: (id === 5 ? [2, 1] : [1]).map((order) => ({
      id: id * 10 + order,
      order,
      url: 'https://images.example.test/' + id + '/' + order,
    })),
    createdAt: date,
    updatedAt: date,
  };
}

async function openHome(t) {
  const browser = await chromium.launch({ channel: 'chrome' });
  t.after(() => browser.close());
  const page = await browser.newPage();
  page.setDefaultTimeout(10000);
  // Start with a stale snapshot regardless of whether the build had API access.
  await page.clock.install({ time: new Date(Date.now() + 120_000) });
  let requests = 0;
  await page.route('**/*', (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.pathname === '/api/v1/users/5/profile') {
      return route.fulfill({ json: publicProfile(5, 'UpdatedProfileName', 0) });
    }
    if (url.pathname === '/api/v1/posts/5') {
      assert.equal(request.headers().authorization, undefined);
      return route.fulfill({
        json: { ...post(5), author: { id: 5, username: 'CurrentAuthor', avatarUrl: null } },
      });
    }
    if (url.pathname.endsWith('/posts/public')) {
      assert.equal(url.searchParams.get('limit'), '4');
      assert.equal(request.headers().authorization, undefined);
      requests++;
      return route.fulfill({
        json: { totalUsers: 41 + requests, items: requests === 1 ? [1, 5, 3, 4, 2].map(post) : [] },
      });
    }
    if (url.hostname === 'images.example.test') {
      return route.fulfill({
        contentType: 'image/svg+xml',
        body: '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240"/>',
      });
    }
    return url.origin === origin ? route.continue() : route.abort();
  });
  await page.goto(origin);
  await page.getByText('Author5').waitFor();
  return { page, requestCount: () => requests };
}

test('UC-1 opens the public profile from the author link', async (t) => {
  const { page } = await openHome(t);
  const link = page.getByRole('link', { name: 'Author5', exact: true });
  assert.equal(await link.getAttribute('href'), '/profile/5');
  await link.click();
  await page.waitForURL(origin + '/profile/5');
  await page.getByRole('heading', { name: 'UpdatedProfileName', level: 1 }).waitFor();
  assert.equal(await page.getByText('Profile Settings').count(), 0);
});

test('UC-2 opens a gallery from home and returns to the same card on close', async (t) => {
  const { page } = await openHome(t);
  const link = page.getByRole('link', { name: 'Open post by Author5' }).first();
  assert.equal(await link.getAttribute('href'), '/profile/5?postId=5');
  await link.click();
  await page.waitForURL(origin + '/profile/5?postId=5');
  const dialog = page.getByRole('dialog', { name: 'Post', exact: true });
  await dialog.locator('header').getByText('CurrentAuthor').waitFor();
  await dialog.getByRole('button', { name: 'Next photo' }).click();
  await dialog.getByRole('button', { name: 'Close post' }).click();
  await page.waitForURL(origin + '/');
  await link.waitFor();
  await page.goForward();
  await dialog.waitFor();
  await page.keyboard.press('Escape');
  await page.waitForURL(origin + '/');
});

test('A single photo stays still during a drag while a gallery can be swiped', async (t) => {
  const { page } = await openHome(t);
  const cards = page.getByRole('article');
  const single = cards.nth(1).getByAltText('Photo 1 of 1');
  const gallery = cards.first();
  async function drag(photo) {
    await photo.evaluate((img) => img.decode());
    const box = await photo.boundingBox();
    const y = box.y + box.height / 2;
    await page.mouse.move(box.x + box.width * 0.8, y);
    await page.mouse.down();
    try {
      await page.mouse.move(box.x + box.width * 0.2, y, { steps: 10 });
      // Check while held down, before Embla can snap the photo back into place.
      return (await photo.boundingBox()).x - box.x;
    } finally {
      await page.mouse.up();
    }
  }
  assert.equal(await drag(single), 0);
  assert.equal(await single.evaluate((img) => img.draggable), false);
  assert.ok((await drag(gallery.getByAltText('Photo 1 of 2'))) < 0);
  await gallery.locator('[aria-label="Show photo 2"][aria-pressed="true"]').waitFor();
  await gallery.getByRole('button', { name: 'Show photo 1' }).click();
  await gallery.locator('[aria-label="Show photo 1"][aria-pressed="true"]').waitFor();
});

test('Home refreshes public data, limits results and keeps each card independent', async (t) => {
  const { page, requestCount } = await openHome(t);
  assert.equal(await page.locator('output').textContent(), '000042');
  assert.deepEqual(await page.locator('article h2').allTextContents(), [
    'Author5',
    'Author4',
    'Author3',
    'Author2',
  ]);
  const cards = page.getByRole('article');
  const first = cards.first();
  const second = cards.nth(1);
  const short = cards.nth(2);
  const photo = (card) => card.locator('img[alt^="Photo"]').first();
  const photoHeight = (card) => photo(card).evaluate((image) => image.clientHeight);
  const finishAnimation = (card) =>
    card.evaluate((element) =>
      Promise.all(
        element
          .getAnimations({ subtree: true })
          .filter((animation) => animation.effect.getTiming().iterations === 1)
          .map((animation) => animation.finished)
      )
    );
  const bottom = (button) => button.evaluate((element) => element.getBoundingClientRect().bottom);
  await first.getByText('A', { exact: true }).waitFor();
  assert.equal(await short.getByRole('button', { name: 'Show more' }).count(), 0);
  const more = second.getByRole('button', { name: 'Show more' });
  const baseline = await bottom(more);
  await more.click();
  await finishAnimation(second);
  const hide = second.getByRole('button', { name: 'Hide' });
  assert.equal(await bottom(hide), baseline);
  assert.equal(await photoHeight(second), 216);
  assert.equal(await photoHeight(short), 240);
  await hide.click();
  await finishAnimation(second);
  assert.equal(await photoHeight(second), 240);
  const show = first.getByRole('button', { name: 'Show more' });
  await show.click();
  await finishAnimation(first);
  assert.equal(await photoHeight(first), 120);
  const longText = first.locator('p[tabindex="0"]');
  assert.ok(
    await longText.evaluate((node) => {
      node.scrollTop = node.scrollHeight;
      return node.scrollTop > 0;
    })
  );
  assert.equal(await bottom(first.getByRole('button', { name: 'Hide' })), baseline);
  assert.equal(await cards.nth(1).getByRole('button', { name: 'Show more' }).count(), 1);
  await first.getByRole('button', { name: 'Hide' }).click();
  await finishAnimation(first);
  assert.equal(await photoHeight(first), 240);
  await show.waitFor();
  assert.equal(
    await first.getByAltText('Photo 1 of 2').getAttribute('src'),
    'https://images.example.test/5/1'
  );
  await first.getByRole('button', { name: 'Next photo' }).click();
  await first.locator('[aria-label="Show photo 2"][aria-pressed="true"]').waitFor();
  assert.equal(await cards.nth(1).getByRole('button', { name: 'Next photo' }).count(), 0);
  await page.setViewportSize({ width: 360, height: 800 });
  assert.ok(await page.locator('main').evaluate((main) => main.scrollWidth <= main.clientWidth));
  assert.equal(requestCount(), 1);
  await page.clock.fastForward(60_000);
  await page.getByText('No public posts yet.').waitFor();
  assert.equal(await page.locator('output').textContent(), '000043');
});
