// Run against the local dev server with Playwright and Chrome, as in profile-posts.mjs.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRequire } from 'node:module';
import { origin } from './post-viewer.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const viewer = { id: 9, name: 'Alice', email: 'alice@example.test' };

async function open(t, me) {
  const browser = await chromium.launch({ channel: 'chrome' });
  t.after(() => browser.close());
  const page = await browser.newPage({
    storageState: {
      cookies: [],
      origins: me
        ? [{ origin, localStorage: [{ name: 'auralis.accessToken', value: 'test-session' }] }]
        : [],
    },
  });
  page.setDefaultTimeout(10000);
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith('/auth/me')) {
      return me ? me(route) : route.fulfill({ json: viewer });
    }
    if (url.pathname.endsWith('/auth/login')) {
      return route.fulfill({ json: { accessToken: 'test-session' } });
    }
    if (url.pathname.endsWith('/auth/logout')) return route.fulfill({ status: 204 });
    if (url.pathname.endsWith('/posts/user/9')) {
      return route.fulfill({ json: { items: [], hasMore: false, nextCursor: null } });
    }
    return url.origin === origin ? route.continue() : route.abort();
  });
  await page.goto(origin);
  return page;
}

async function checkGuest(page) {
  const header = page.getByRole('banner');
  await header.getByRole('link', { name: 'Log in' }).waitFor();
  await header.getByRole('link', { name: 'Sign up' }).waitFor();
  assert.equal(await header.getByRole('button', { name: 'Notifications' }).count(), 0);
  assert.equal(await page.getByRole('complementary').count(), 0);
  assert.equal(await page.getByRole('button', { name: 'Log Out' }).count(), 0);
}

test('Guest navigation switches on sign-in and returns after confirmed logout', async (t) => {
  const page = await open(t);
  await checkGuest(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await checkGuest(page);
  const header = page.getByRole('banner');
  await header.getByRole('link', { name: 'Log in' }).click();
  await page.getByLabel('Email', { exact: true }).fill(viewer.email);
  await page.getByLabel('Password', { exact: true }).fill('test-password');
  await page.getByRole('button', { name: 'Sign In', exact: true }).click();
  await page.waitForURL(origin + '/profile/9');
  await header.getByRole('button', { name: 'Notifications' }).waitFor();
  assert.equal(await header.getByRole('link', { name: /Log in|Sign up/i }).count(), 0);
  const menu = page.getByRole('complementary');
  const logout = menu.getByRole('button', { name: 'Log Out' });
  await logout.click();
  await page.getByRole('button', { name: 'No', exact: true }).click();
  await page.setViewportSize({ width: 1920, height: 1080 });
  await menu.getByRole('link', { name: 'My profile' }).waitFor();
  await logout.click();
  await page.getByRole('button', { name: 'Yes', exact: true }).click();
  await page.waitForURL(origin + '/sign-in');
  await checkGuest(page);
});

test('A returning user sees their own menu on the home page and after reload', async (t) => {
  const page = await open(t, (route) => route.fulfill({ json: viewer }));
  const profile = page.getByRole('link', { name: 'My profile' });
  await profile.waitFor();
  assert.equal(await page.getByRole('link', { name: 'Feed' }).getAttribute('href'), '/feed');
  assert.equal(await page.getByRole('link', { name: 'Inctagram home' }).getAttribute('href'), '/');
  await page.reload();
  await profile.waitFor();
  assert.equal(await profile.getAttribute('href'), '/profile/9');
  assert.equal(await page.getByRole('navigation', { name: 'Authentication' }).count(), 0);
  await page.getByRole('button', { name: 'Log Out' }).waitFor();
});

test('Pending session shows neither menu nor guest links until the server returns 401', async (t) => {
  const pending = Promise.withResolvers();
  const page = await open(t, async (route) => {
    await pending.promise;
    return route.fulfill({ status: 401 });
  });
  const header = page.getByRole('banner');
  await header.getByRole('link', { name: 'Inctagram home' }).waitFor();
  assert.equal(await header.getByRole('link', { name: /Log in|Sign up/i }).count(), 0);
  assert.equal(await page.getByRole('complementary').count(), 0);
  pending.resolve();
  await checkGuest(page);
});
