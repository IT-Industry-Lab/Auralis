import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { origin } from './post-viewer.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const password = 'Example42!';

async function setup(t, respond) {
  const browser = await chromium.launch({ channel: 'chrome' });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.setDefaultTimeout(12000);
  const requests = [];
  await page.route('**/*', (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.pathname === '/recaptcha/api.js') {
      return route.fulfill({
        contentType: 'application/javascript',
        body: "window.grecaptcha = {ready: cb => cb(), execute: async () => 'test-captcha'}",
      });
    }
    if (
      url.pathname.endsWith('/auth/reset-password') ||
      url.pathname.endsWith('/auth/forgot-password')
    ) {
      requests.push({ path: url.pathname, method: request.method(), data: request.postDataJSON() });
      return respond(route, requests.length);
    }
    return url.origin === origin ? route.continue() : route.abort();
  });
  const first = page.getByLabel('New password', { exact: true });
  const second = page.getByLabel('Password confirmation');
  const submit = page.getByRole('button', { name: 'Create new password' });
  const fill = async () => {
    await first.fill(password);
    await second.fill(password);
    await second.blur();
  };
  return { page, first, second, submit, fill, requests };
}

test('validates both fields, toggles visibility and confirms success before sign-in', async (t) => {
  const { page, first, second, submit, requests } = await setup(t, (route) =>
    route.fulfill({ status: 201 })
  );
  const link = origin + '/reset-password?token=fixture%2Bvalue';
  await page.goto(link);
  await first.waitFor();
  assert.equal(page.url(), link);
  assert.equal(await submit.isEnabled(), false);
  for (const value of ['a'.repeat(7), 'a'.repeat(21)]) {
    await first.fill(value);
    await second.fill(value);
    await second.blur();
    assert.equal(await submit.isEnabled(), false);
  }
  await first.fill(password);
  await second.fill('Another42!');
  await second.blur();
  await page.getByText('The passwords must match').waitFor();
  assert.equal(await submit.isEnabled(), false);
  await page.getByRole('button', { name: 'Показать пароль' }).first().click();
  assert.equal(await first.getAttribute('type'), 'text');
  assert.equal(await second.getAttribute('type'), 'password');
  await second.fill(password);
  await first.fill('Different42!');
  await first.blur();
  await page.getByText('The passwords must match').waitFor();
  await first.fill(password);
  await first.blur();
  assert.equal(requests.length, 0);
  await submit.click();
  const dialog = page.getByRole('dialog', { name: 'Password changed' });
  await dialog.waitFor();
  assert.equal(await first.inputValue(), '');
  assert.equal(await second.inputValue(), '');
  assert.deepEqual(requests, [
    {
      path: '/api/v1/auth/reset-password',
      method: 'POST',
      data: { token: 'fixture+value', newPassword: password, confirmPassword: password },
    },
  ]);
  await dialog.getByRole('button', { name: 'OK' }).click();
  await page.waitForURL(origin + '/sign-in');
});

test('missing and ambiguous tokens show recovery without a reset request', async (t) => {
  const { page, requests } = await setup(t, (route) => route.abort());
  for (const suffix of ['', '?token=%20', '?token=one&token=two']) {
    await page.goto(origin + '/reset-password' + suffix);
    await page.getByRole('link', { name: 'Resend link' }).waitFor();
    assert.equal(await page.getByLabel('New password').count(), 0);
  }
  assert.equal(requests.length, 0);
});

test('allows one pending request and closes the success modal with the cross', async (t) => {
  const pending = Promise.withResolvers();
  const { page, first, second, fill, submit, requests } = await setup(t, async (route) => {
    await pending.promise;
    await route.fulfill({ status: 201 });
  });
  await page.goto(origin + '/reset-password?token=fixture');
  await fill();
  await submit.click();
  await page.getByRole('button', { name: 'Saving…' }).waitFor();
  assert.equal(await first.isDisabled(), true);
  assert.equal(await second.isDisabled(), true);
  await page.keyboard.press('Enter');
  pending.resolve();
  await page.getByRole('button', { name: 'Close confirmation' }).click();
  await page.waitForURL(origin + '/sign-in');
  assert.equal(requests.length, 1);
});

test('expired link goes through Forgot Password with a fresh verification', async (t) => {
  const { page, fill, submit, requests } = await setup(t, (route, count) =>
    count === 1
      ? route.fulfill({ status: 400, json: { code: 'reset_token_expired' } })
      : route.fulfill({ status: 201 })
  );
  await page.setViewportSize({ width: 375, height: 720 });
  await page.goto(origin + '/reset-password?token=expired');
  await fill();
  await submit.click();
  await page.getByRole('heading', { name: 'Email verification link expired' }).waitFor();
  await page.getByRole('link', { name: 'Resend link' }).click();
  await page.waitForURL(origin + '/forgot-password');
  await page.getByLabel('Email', { exact: true }).fill('test@example.invalid');
  await page.getByRole('button', { name: 'Send Link' }).click();
  await page.getByRole('dialog', { name: 'Email sent' }).waitFor();
  assert.equal(requests.length, 2);
  assert.deepEqual(requests[1], {
    path: '/api/v1/auth/forgot-password',
    method: 'POST',
    data: { email: 'test@example.invalid', recaptchaToken: 'test-captcha' },
  });
});

test('ambiguous 400 allows retry and never announces success on failure', async (t) => {
  const { page, fill, submit, requests } = await setup(t, (route, count) => {
    if (count === 1)
      return route.fulfill({ status: 400, json: { message: 'Internal server error' } });
    if (count === 2) return route.abort();
    return route.fulfill({ status: 201 });
  });
  await page.goto(origin + '/reset-password?token=example');
  await fill();
  await submit.click();
  await page.getByRole('link', { name: 'Resend link' }).waitFor();
  await page.getByRole('button', { name: 'Try again' }).click();
  await submit.click();
  await page.getByText(/Could not reach/).waitFor();
  assert.equal(await page.getByRole('dialog').count(), 0);
  await submit.click();
  await page.getByRole('dialog', { name: 'Password changed' }).waitFor();
  await page.keyboard.press('Escape');
  await page.waitForURL(origin + '/sign-in');
  assert.equal(requests.length, 3);
});
