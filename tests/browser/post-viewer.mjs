// Same local server and Playwright + Chrome setup as create-post-reopen.mjs.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { publicProfile } from './profile-fixture.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
export const origin = process.env.AURALIS_ORIGIN ?? 'http://127.0.0.1:3000';

export async function setup(t, detailAuthorId = 9, count = 1) {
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
  const posts = [post];
  for (let i = 1; i < count; i++) {
    posts.push({ ...post, id: post.id - i, description: 'Other ' + i });
  }
  const api = { writes: [], deletes: 0, reads: 0, status: 200, pause: null };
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
    if (url.pathname === '/api/v1/users/9/profile') {
      return route.fulfill({ json: publicProfile(9, 'Author', posts.length) });
    }
    if (url.pathname === '/api/v1/posts/user/9') {
      api.reads++;
      const cursor = url.searchParams.get('cursor');
      const remaining = cursor ? posts.filter((item) => item.id < Number(cursor)) : posts;
      const items = remaining.slice(0, 8);
      const hasMore = remaining.length > items.length;
      return route.fulfill({
        json: { items, hasMore, nextCursor: hasMore ? items.at(-1).id : null },
      });
    }
    if (url.pathname === '/api/v1/posts/17') {
      if (request.method() === 'GET') {
        api.reads++;
        const author = { id: detailAuthorId, username: 'PostAuthor', avatarUrl: null };
        return route.fulfill({ json: { ...post, authorId: detailAuthorId, author } });
      }
      if (request.method() === 'DELETE') {
        assert.equal(request.headers().authorization, 'Bearer test-session');
        assert.equal(request.postData(), null);
        api.deletes++;
        if (api.pause) await api.pause;
        if (api.status === 0) return route.abort('failed');
        if (api.status === 204 || api.status === 404) posts.shift();
        return route.fulfill({ status: api.status });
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
