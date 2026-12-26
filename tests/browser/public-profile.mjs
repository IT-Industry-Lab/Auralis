// Use a separate Next build with NEXT_PUBLIC_API_BASE_URL=http://127.0.0.1:3131/api/v1.
// Browser request interception alone cannot test the server-rendered first page.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { origin } from './post-viewer.mjs';
import { publicProfile } from './profile-fixture.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');

async function setup(t, signedIn = false, profileUnavailable = false) {
  const requests = [];
  const details = [];
  const profiles = [];
  const homeRequests = [];
  const posts = Array.from({ length: 9 }, (_, i) => ({
    id: 100 - i,
    authorId: 9001,
    description: i === 0 ? null : 'Photo ' + i,
    createdAt: '2026-02-01T22:35:12.000Z',
    updatedAt: '2026-02-01T22:35:12.000Z',
    images: [{ id: i + 1, order: 0, url: origin + '/photo/' + i }],
  }));
  const api = createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1:3131');
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Content-Type', 'application/json');
    if (url.pathname === '/api/v1/posts/public') {
      homeRequests.push(url.search);
      return res.end(JSON.stringify({ totalUsers: 5, items: [] }));
    }
    if (url.pathname === '/api/v1/users/9001/profile') {
      profiles.push([req.headers.authorization, req.headers.cookie]);
      if (profileUnavailable && profiles.length <= 2) {
        res.writeHead(503);
        return res.end('{}');
      }
      return res.end(
        JSON.stringify({
          ...publicProfile(9001, 'PublicAuthor', posts.length),
          avatarUrl: origin + '/photo/profile-avatar',
          aboutMe: 'Public biography',
          followingCount: 7,
          followersCount: 21,
        })
      );
    }
    if (url.pathname === '/api/v1/users/9002/profile') {
      res.writeHead(404);
      return res.end('{}');
    }
    if (url.pathname === '/api/v1/users/9003/profile') {
      return res.end(JSON.stringify(publicProfile(9003, null, 0)));
    }
    if (['/api/v1/posts/user/9002', '/api/v1/posts/user/9003'].includes(url.pathname)) {
      return res.end(JSON.stringify({ items: [], hasMore: false, nextCursor: null }));
    }
    const match = url.pathname.match(/^\/api\/v1\/posts\/(\d+)$/);
    if (match) {
      const id = Number(match[1]);
      details.push([id, req.headers.authorization, req.headers.cookie]);
      if (id === 800)
        return res.end(
          JSON.stringify({ ...posts[0], id, authorId: 99, description: 'Wrong author' })
        );
      const post = posts.find((item) => item.id === id);
      if (!post) res.writeHead(404);
      const author = { id: 9001, username: 'PostAuthor', avatarUrl: origin + '/photo/post-avatar' };
      return res.end(JSON.stringify(post ? { ...post, author } : {}));
    }
    if (url.pathname !== '/api/v1/posts/user/9001') {
      // Other browser suites provide their own fixtures on the client.
      res.writeHead(503);
      return res.end('{}');
    }
    requests.push([url.search, req.headers.authorization, req.headers.cookie]);
    const first = !url.searchParams.has('cursor');
    res.end(
      JSON.stringify({
        items: first ? posts.slice(0, 8) : posts.slice(8),
        hasMore: first,
        nextCursor: first ? 93 : null,
      })
    );
  });
  api.listen(3131, '127.0.0.1');
  await once(api, 'listening');
  t.after(() => api.close());
  const browser = await chromium.launch({ channel: 'chrome' });
  t.after(() => browser.close());
  const page = await browser.newPage({
    viewport: { width: 1280, height: 600 },
    timezoneId: 'Asia/Tokyo',
    storageState: {
      cookies: [],
      origins: signedIn
        ? [{ origin, localStorage: [{ name: 'auralis.accessToken', value: 'test-session' }] }]
        : [],
    },
  });
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('**/photo/*', (route) =>
    route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"/>',
    })
  );
  return { page, requests, details, profiles, homeRequests, errors };
}

test('UC-1 serves eight public covers in HTML and hydrates without a duplicate request', async (t) => {
  const { page, requests, profiles, homeRequests, errors } = await setup(t);
  const response = await page.goto(origin + '/profile/9001');
  assert.equal(response.status(), 200);
  const html = (await response.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
  assert.equal(html.match(/aria-label="Open post by /g)?.length, 8);
  assert.equal(html.includes('Profile Settings'), false);
  assert.match(html, /<h1>PublicAuthor<\/h1>/);
  assert.match(html, /Public biography/);
  assert.match(html, /\/photo\/profile-avatar/);
  assert.match(html, /<dd>7<\/dd>.*<dd>21<\/dd>.*<dd>9<\/dd>/s);
  await page.getByRole('link', { name: 'Log in' }).waitFor();
  await page.getByRole('button', { name: /: 2026-02-01$/ }).waitFor();
  assert.deepEqual(requests, [['?limit=8', undefined, undefined]]);
  assert.deepEqual(profiles, [[undefined, undefined]]);
  assert.deepEqual(homeRequests, []);
  assert.deepEqual(await page.locator('main dl dd').allTextContents(), ['7', '21', '9']);
  await page.keyboard.press('End');
  await page.getByRole('button', { name: /: Photo 8$/ }).waitFor();
  assert.deepEqual(requests.slice(1), [['?limit=8&cursor=93', undefined, undefined]]);
  assert.equal(await page.locator('main dl dd').last().textContent(), '9');
  assert.deepEqual(errors, []);
});

test('UC-1 distinguishes a missing profile from an existing empty one', async (t) => {
  const { page } = await setup(t);
  await page.goto(origin + '/profile/9002');
  await page.getByText('Profile not found.').waitFor();
  assert.equal(await page.getByText('No posts yet.').count(), 0);
  await page.goto(origin + '/profile/9003');
  await page.getByRole('heading', { name: 'User 9003' }).waitFor();
  await page.getByText('No posts yet.').waitFor();
  await page.getByText('No description available.').waitFor();
  assert.deepEqual(await page.locator('main dl dd').allTextContents(), ['0', '0', '0']);
});

test('UC-1 retries a failed profile without reloading the grid or hiding a deep link', async (t) => {
  const { page, requests, profiles, details } = await setup(t, false, true);
  await page.goto(origin + '/profile/9001?postId=92');
  await page.getByRole('dialog').locator('header').getByText('PostAuthor').waitFor();
  await page.getByRole('button', { name: 'Close post' }).click();
  await page.getByRole('button', { name: 'Could not load profile. Try again' }).click();
  await page.getByRole('heading', { name: 'PublicAuthor' }).waitFor();
  assert.equal(profiles.length, 3);
  assert.equal(requests.length, 1);
  assert.equal(details.length, 1);
});

test('UC-2 renders a deep link beyond the first page without a second fetch', async (t) => {
  const { page, requests, details, profiles, errors } = await setup(t);
  const profile = origin + '/profile/9001';
  const url = profile + '?postId=92';
  const response = await page.goto(url);
  const html = (await response.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
  assert.match(html, /<dialog[^>]*>[\s\S]*Photo 8[\s\S]*<\/dialog>/);
  assert.ok(html.includes('/photo/8'));
  assert.match(html, /<dialog[^>]*>[\s\S]*PostAuthor[\s\S]*<\/dialog>/);
  assert.match(html, /\/photo\/post-avatar/);
  const dialog = page.getByRole('dialog', { name: 'Post', exact: true });
  await dialog.getByText('Photo 8').waitFor();
  await dialog.locator('header').getByText('PostAuthor').waitFor();
  assert.deepEqual(profiles, [[undefined, undefined]]);
  assert.equal(await dialog.getByRole('button', { name: 'Post actions' }).count(), 0);
  assert.deepEqual(requests, [['?limit=8', undefined, undefined]]);
  assert.deepEqual(details, [[92, undefined, undefined]]);
  await page.reload();
  await dialog.getByText('Photo 8').waitFor();
  await dialog.getByRole('button', { name: 'Close post' }).click();
  await page.waitForURL(profile);
  await dialog.waitFor({ state: 'hidden' });
  assert.deepEqual(errors, []);
});

test('UC-2 rejects malformed IDs, missing posts and mismatched authors', async (t) => {
  const { page, details } = await setup(t);
  for (const id of ['0', 'abc', '92&postId=93', '9007199254740992', '900', '800']) {
    await page.goto(origin + '/profile/9001?postId=' + id);
    await page.locator('dialog[open]').getByText('This post is no longer available.').waitFor();
    assert.equal(await page.getByText('Wrong author').count(), 0);
    await page.keyboard.press('Escape');
    await page.waitForURL(origin + '/profile/9001');
  }
  assert.deepEqual(
    details.map(([id]) => id),
    [900, 800]
  );
});

test('UC-2 shows public content before /me and enables management only for the owner', async (t) => {
  const { page, errors } = await setup(t, true);
  const session = Promise.withResolvers();
  await page.route('**/auth/me', async (route) => {
    await session.promise;
    await route.fulfill({ json: { id: 9001, name: 'PublicAuthor', email: 'owner@example.test' } });
  });
  await page.goto(origin + '/profile/9001?postId=92', { waitUntil: 'domcontentloaded' });
  const dialog = page.getByRole('dialog');
  await dialog.getByText('Photo 8').waitFor();
  await dialog.getByRole('status', { name: 'Checking post permissions' }).waitFor();
  const actions = dialog.getByRole('button', { name: 'Post actions' });
  assert.equal(await actions.count(), 0);
  session.resolve();
  await actions.waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  assert.equal(await dialog.evaluate((el) => el.scrollWidth > el.clientWidth), false);
  await page.mouse.click(2, 2);
  await page.waitForURL(origin + '/profile/9001');
  assert.deepEqual(errors, []);
});
