# Forgot Password (SR-50)

`/forgot-password` renders `ForgotPasswordForm` through the auth slice's public API inside a
`next/dynamic` browser-only boundary. Sign In links to this route. The form uses the existing
React Hook Form, TanStack Query, shared controls, and design tokens.

The card and confirmation dialog follow the supplied
[Forgot Password frames](https://www.figma.com/design/Yh2dY46ZmkXm56uolTtkoK/Inctagram--Copy-?node-id=301-5655).
The design's v2 checkbox was explicitly replaced with v3 for SR-50. Confirmation wording is neutral
as required by SR-50 rather than claiming an account exists. The native dialog supports modal focus
containment, Escape, OK, and the original Figma close icon. Existing application-shell layout and
font limitations are outside this change.

## Configuration

Set `NEXT_PUBLIC_RECAPTCHA_SITE_KEY` in the root `.env.local` to override the temporary public
reCAPTCHA **v3** site key. An absent, empty or whitespace-only value uses the fallback in
`config/recaptcha.ts`. Restart the dev server after changing configuration. Next.js embeds the
public key in the browser bundle during `next build`.

The backend must use the matching Secret Key and allow action `password_reset`. Secret Keys belong
only to the backend. Use a separate development key whose allowed domains include `localhost`.
The key shared for Swagger does not establish that localhost is allowed. Google documents this in
its [FAQ](https://developers.google.com/recaptcha/docs/faq).

`NEXT_PUBLIC_API_BASE_URL` is already supported by the auth slice; its default is
`https://auralis-online.ru/api/v1`. The ignored local env file is not part of the commit.

## Request and failure handling

The browser sends `POST /auth/forgot-password` with `{ email, recaptchaToken }` relative to the API
base URL. The deployed OpenAPI document declares both fields required and HTTP 201 on success.
Cookies and authorization tokens are not sent. Successful response bodies are not displayed;
the confirmation does not disclose whether the account exists.

Google loads only when a valid form is submitted. A small browser loader shares a successful script
load across SPA navigation, but creates a fresh token for each attempt. A failed script load is
removed so a later submission can retry without a full-page reload. Script readiness, token
execution, and the API request each have a 15-second timeout. No tokens are stored or logged.
Submitting twice cannot start two token/API requests. Leaving the form cancels the HTTP request
and prevents a pending token from being sent.

`captcha_failed` (in `code` or `message`), the deployed backend's HTTP 400 message
`reCAPTCHA verification failed`, and HTTP 403 produce a verification error. HTTP 429 or
`rate_limited` produce a rate-limit message. A valid exposed `Retry-After` header starts a local
cooldown, retained when the email is edited; the server remains responsible for enforcement.
Other failures use fixed messages, never raw backend details. Google failures block submission
and allow a manual retry.

OpenAPI currently omits error schemas. A negative live request with an invalid token confirmed
HTTP 400 and `reCAPTCHA verification failed`. The named codes come from SR-51/SR-52; rate limiting
and other live responses still need backend confirmation. Server-side score/action validation, rate limiting, anti-enumeration,
and monitoring are backend responsibilities (SR-52/SR-53); a neutral UI cannot hide differences in
raw API responses. Real integration checks require the backend TLS certificate to be trusted by
the browser, CORS for the frontend origin, and compatible development keys on both sides.

During local verification, the supplied Site Key generated a real Google token on localhost.
The deployed backend still rejected a fresh `password_reset` token with HTTP 400 and
`reCAPTCHA verification failed`; the reason is not exposed by this response. The backend's
self-signed certificate also failed strict TLS verification. A certificate exception was used only
in an isolated test context, with an address in `example.invalid`. Successful live recovery and
email delivery remain unverified; mocked success must not be treated as end-to-end acceptance.

This change covers requesting the reset email. Creating a new password and handling expired reset
links belong to SR-19/SR-55. Existing shared-control contrast/font limitations remain in `DESIGN.md`.

## Checks

The tests use the repository's existing `node:test` and TypeScript transpilation approach, with
mocked fetch/Google APIs. No test packages are required:

```sh
node --test src/features/auth/forgot-password/api/requestForgotPassword.test.mjs src/features/auth/forgot-password/config/recaptcha.test.mjs src/features/auth/forgot-password/lib/recaptcha.test.mjs
```

Browser checks should also cover email blur validation, keyboard navigation and focus, duplicate
submits, blocked or stalled Google scripts, rejected/empty tokens, fresh-token retries, API errors,
Retry-After cooldowns (including email edits), navigation during verification, and neutral success
for existing and unknown accounts. Live Google/backend tests are separate from mocked checks;
successful mock results do not establish real scores, email delivery, or server-side protection.
