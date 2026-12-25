// Run against Auralis on port 3000 with the same Chrome setup as the post editor tests.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRequire } from 'node:module';
import { origin } from './post-viewer.mjs';
import { publicProfile } from './profile-fixture.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');

async function open(t, { viewer, count = 17, path = '/profile/9', failOnce = false } = {}) {
  const browser = await chromium.launch({ channel: 'chrome' });
  t.after(() => browser.close());
  const page = await browser.newPage({
    viewport: { width: 1280, height: 600 },
    storageState: {
      cookies: [],
      origins: viewer
        ? [{ origin, localStorage: [{ name: 'auralis.accessToken', value: 'test-session' }] }]
        : [],
    },
  });
  page.setDefaultTimeout(10000);
  const requests = [];
  // Strict Mode can cancel the initial request during its development remount.
  page.on('response', (response) => {
    const url = new URL(response.url());
    if (url.pathname === '/api/v1/posts/user/9') requests.push(url.searchParams.get('cursor'));
  });
  const posts = Array.from({ length: count }, (_, index) => ({
    id: 100 - index * 2,
    authorId: 9,
    description: 'Post ' + (index + 1),
    createdAt: new Date(2026, 1, 25 - index).toISOString(),
    updatedAt: new Date(2026, 1, 25 - index).toISOString(),
    images: [{ id: index + 1, order: 0, url: origin + '/photo/' + index }],
  }));
  await page.route('**/*', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.pathname.endsWith('/auth/me')) {
      assert.ok(viewer);
      return route.fulfill({
        json: {
          id: viewer,
          name: 'Private name',
          email: 'private@example.test',
          aboutMe: 'Private biography',
          avatarUrl: origin + '/photo/avatar',
        },
      });
    }
    if (url.pathname === '/api/v1/users/9/profile') {
      assert.equal(req.headers().authorization, undefined);
      return route.fulfill({
        json: {
          ...publicProfile(9, 'Alice', count),
          aboutMe: 'About Alice',
          followingCount: 3,
          followersCount: 7,
        },
      });
    }
    if (url.pathname === '/api/v1/users/11/profile') {
      return route.fulfill({ json: publicProfile(11, 'Bob', 0) });
    }
    if (url.pathname.startsWith('/photo/')) {
      return route.fulfill({
        contentType: 'image/svg+xml',
        body: '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"/>',
      });
    }
    if (url.pathname.startsWith('/api/v1/posts/')) {
      assert.equal(req.headers().authorization, undefined);
      assert.equal(req.method(), 'GET');
      if (url.pathname.endsWith('/posts/100')) return route.fulfill({ json: posts[0] });
      assert.equal(url.pathname, '/api/v1/posts/user/9');
      assert.equal(url.searchParams.get('limit'), '8');
      const cursor = url.searchParams.get('cursor');
      if (failOnce && cursor) {
        failOnce = false;
        return route.fulfill({ status: 500, json: {} });
      }
      const remaining = cursor ? posts.filter((post) => post.id < Number(cursor)) : posts;
      const items = remaining.slice(0, 8);
      const hasMore = remaining.length > 8;
      return route.fulfill({
        json: { items, hasMore, nextCursor: hasMore ? items.at(-1).id : null },
      });
    }
    return url.origin === origin ? route.continue() : route.abort();
  });
  await page.goto(origin + path);
  const covers = page.getByRole('button', { name: /^Open post by/ });
  return { page, requests, covers };
}

test('Profile scrolls independently and keeps its position across the post dialog', async (t) => {
  const { page, covers } = await open(t, { viewer: 9, count: 16 });
  await page.setViewportSize({ width: 1280, height: 720 });
  await covers.nth(7).waitFor();
  const header = page.getByRole('banner');
  const sidebar = page.getByRole('complementary');
  const logout = page.getByRole('button', { name: 'Log Out' });
  const main = page.getByRole('main');
  const positions = () => Promise.all([header, sidebar, logout].map((el) => el.boundingBox()));
  const initial = await positions();
  assert.equal(initial[1].y, initial[0].height);
  assert.ok(initial[2].y + initial[2].height < 720);

  await page.mouse.move(600, 460);
  await page.mouse.wheel(0, 240);
  await covers.nth(15).waitFor();
  assert.deepEqual(await positions(), initial);
  assert.equal(await page.evaluate(() => window.scrollY), 0);
  const scrollTop = await main.evaluate((el) => el.scrollTop);
  assert.ok(scrollTop > 0);
  await covers.first().click();
  await page.waitForURL(origin + '/profile/9?postId=100');
  await page.getByRole('dialog', { name: 'My post', exact: true }).waitFor();
  assert.equal(await main.evaluate((el) => getComputedStyle(el).overflowY), 'hidden');
  await page.getByRole('button', { name: 'Close post' }).click();
  await page.waitForURL(origin + '/profile/9');
  await page.goForward();
  await page.getByRole('dialog', { name: 'My post' }).waitFor();
  await page.goBack();
  await page.getByRole('dialog').waitFor({ state: 'hidden' });
  assert.equal(await main.evaluate((el) => el.scrollTop), scrollTop);
});

test('Header and navigation stay aligned on wide screens and fit narrow screens', async (t) => {
  const { page, covers } = await open(t, { viewer: 9, count: 1 });
  await covers.first().waitFor();
  const logo = page.getByRole('link', { name: 'Inctagram home' });
  const feed = page.getByRole('link', { name: 'Feed' });
  const main = page.getByRole('main');
  for (const width of [1920, 1280, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 840 });
    const brand = await logo.boundingBox();
    const menu = await feed.boundingBox();
    if (width >= 768) {
      assert.equal(brand.x, menu.x);
    } else {
      const viewport = await main.boundingBox();
      assert.ok(menu.y >= viewport.y + viewport.height);
    }
    assert.ok(await main.evaluate((el) => el.scrollWidth === el.clientWidth));
    assert.ok(await page.getByRole('banner').evaluate((el) => el.scrollWidth === el.clientWidth));
    assert.equal(await page.evaluate(() => document.documentElement.scrollHeight), 840);
  }
});

test('UC-4 opens the owner profile by ID, loads 8 + 8 + 1 and stops', async (t) => {
  const { page, requests, covers } = await open(t, { viewer: 9, path: '/profile' });
  await page.waitForURL(origin + '/profile/9');
  await page.getByRole('heading', { name: 'Alice' }).waitFor();
  await page.getByText('About Alice').waitFor();
  await page.getByRole('button', { name: 'Profile Settings' }).waitFor();
  assert.equal(
    await page.getByRole('link', { name: 'My profile' }).getAttribute('href'),
    '/profile/9'
  );
  await covers.nth(7).waitFor();
  assert.equal(await covers.count(), 8);
  const stats = page.locator('main dl dd');
  assert.deepEqual(await stats.allTextContents(), ['3', '7', '17']);
  await page.keyboard.press('End');
  await covers.nth(15).waitFor();
  await page.keyboard.press('End');
  await covers.nth(16).waitFor();
  assert.deepEqual(await stats.allTextContents(), ['3', '7', '17']);
  assert.deepEqual(requests, [null, '86', '70']);
  assert.equal(await page.getByText('Load more posts').count(), 0);
  assert.deepEqual(
    await covers.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('aria-label'))),
    Array.from({ length: 17 }, (_, i) => 'Open post by Alice: Post ' + (i + 1))
  );
});

for (const viewer of [undefined, 11]) {
  test('UC-4 read-only profile for ' + (viewer ? 'another user' : 'a guest'), async (t) => {
    const { page, covers, requests } = await open(t, { viewer, count: 8 });
    await covers.first().click();
    await page.getByRole('dialog', { name: 'Post', exact: true }).getByText('Post 1').waitFor();
    assert.equal(await page.getByRole('button', { name: 'Post actions' }).count(), 0);
    await page.getByRole('button', { name: 'Close post' }).click();
    assert.equal(await page.getByText('Profile Settings').count(), 0);
    await page.getByText('About Alice').waitFor();
    assert.equal(await page.getByText('Private biography').count(), 0);
    assert.equal(await page.getByRole('main').getByText('private@example.test').count(), 0);
    assert.deepEqual(requests, [null]);
  });
}

test('UC-4 keeps previous posts on failure and retries the same cursor', async (t) => {
  const { page, requests, covers } = await open(t, { count: 9, failOnce: true });
  await covers.nth(7).waitFor();
  await page.keyboard.press('End');
  const retry = page.getByRole('button', { name: 'Could not load posts. Try again' });
  await retry.waitFor();
  assert.equal(await covers.count(), 8);
  await retry.click();
  await covers.nth(8).waitFor();
  assert.deepEqual(requests, [null, '86', '86']);
});

test('UC-4 handles empty profiles and rejects invalid IDs before fetching', async (t) => {
  const { page, requests } = await open(t, { count: 0 });
  await page.getByText('No posts yet.').waitFor();
  assert.equal(await page.locator('main dl dd').last().textContent(), '0');
  await page.goto(origin + '/profile/invalid');
  await page.getByText('Profile not found.').waitFor();
  assert.deepEqual(requests, [null]);
});

test('UC-4 handles overlapping pages and stops on a repeated cursor', async (t) => {
  const { page, covers } = await open(t, { count: 18 });
  await covers.nth(7).waitFor();
  let attempts = 0;
  await page.route('**/posts/user/9?*cursor=*', async (route) => {
    const cursor = Number(new URL(route.request().url()).searchParams.get('cursor'));
    attempts++;
    const items = [cursor, cursor - 2].map((id) => ({
      id,
      authorId: 9,
      description: 'Extra ' + id,
      createdAt: '2026-01-10T10:00:00Z',
      updatedAt: '2026-01-10T10:00:00Z',
      images: [{ id, order: 0, url: origin + '/photo/' + id }],
    }));
    await route.fulfill({
      json: { items, hasMore: true, nextCursor: attempts === 1 ? cursor - 2 : cursor },
    });
  });
  await page.keyboard.press('End');
  await covers.nth(8).waitFor();
  await page.keyboard.press('End');
  await page.getByText('Could not load posts. Try again').waitFor();
  assert.equal(await covers.count(), 9);
  assert.equal(attempts, 2);
});

test('UC-4 switches from another author to My profile without retaining their grid', async (t) => {
  const { page, covers } = await open(t, { viewer: 11, count: 1 });
  await covers.first().waitFor();
  await page.route('**/posts/user/11?limit=8', (route) =>
    route.fulfill({ json: { items: [], hasMore: false, nextCursor: null } })
  );
  await page.getByRole('link', { name: 'My profile' }).click();
  await page.waitForURL(origin + '/profile/11');
  await page.getByText('No posts yet.').waitFor();
  await page.getByRole('heading', { name: 'Bob' }).waitFor();
  assert.equal(await covers.count(), 0);
});
