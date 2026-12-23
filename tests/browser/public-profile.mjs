// Use a separate Next build with NEXT_PUBLIC_API_BASE_URL=http://127.0.0.1:3131/api/v1.
// Browser request interception alone cannot test the server-rendered first page.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { origin } from './post-viewer.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');

test('UC-1 serves eight public covers in HTML and hydrates without a duplicate request', async (t) => {
  const requests = [];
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
      const author = { id: 9001, username: 'PublicAuthor', avatarUrl: null };
      return res.end(JSON.stringify({ totalUsers: 5, items: [{ ...posts[0], author }] }));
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
  const response = await page.goto(origin + '/profile/9001');
  assert.equal(response.status(), 200);
  const html = (await response.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
  assert.equal(html.match(/aria-label="Open post by /g)?.length, 8);
  assert.equal(html.includes('Profile Settings'), false);
  await page.getByRole('link', { name: 'Log in' }).waitFor();
  await page.getByRole('button', { name: /: 2026-02-01$/ }).waitFor();
  assert.deepEqual(requests, [['?limit=8', undefined, undefined]]);
  await page.keyboard.press('End');
  await page.getByRole('button', { name: /: Photo 8$/ }).waitFor();
  assert.deepEqual(requests.slice(1), [['?limit=8&cursor=93', undefined, undefined]]);
  assert.equal(await page.locator('main dl dd').last().textContent(), '9');
  assert.deepEqual(errors, []);
});
