# GradLink — Security Assessment & Remediation Report

**Date:** 2026-05-21
**Scope:** Full-stack code review (Express 5 + Mongoose + React/Vite), dependency audit, configuration review.
**Result:** **21 findings remediated** in source, **18 dependency CVEs** resolved via `npm audit fix` → `0 vulnerabilities` reported by `npm audit` afterwards.

> ⚠️ **Action still required from you (cannot be fixed in code):**
> 1. **Rotate the Brevo SMTP API key** (`EMAIL_PASS`) in the Brevo dashboard — the previous value was committed to `.env` in plaintext and must be considered compromised. Paste the new value into `.env`.
> 2. **Rotate the Google OAuth client secret** (`GOOGLE_CLIENT_SECRET`) in Google Cloud Console for the same reason. Paste the new value into `.env`.
> 3. **Set `ALLOWED_ORIGINS`** in your production `.env` to the exact public origins of your web client(s). The new CORS code rejects everything else.

---

## Summary table

| # | Severity | Area | Title | Status |
|---|----------|------|-------|--------|
| 1 | Critical | Secrets | Weak / committed `JWT_SECRET` | ✅ Fixed |
| 2 | Critical | Secrets | SMTP password committed to `.env` | ✅ Code fixed — **rotate key manually** |
| 3 | Critical | Secrets | Google OAuth client secret committed to `.env` | ✅ Code fixed — **rotate key manually** |
| 4 | High | Authz | User could PUT own subscription tier (free → premium) | ✅ Fixed |
| 5 | High | Authz | JWT placed in OAuth redirect URL (leaks via Referer/history/logs) | ✅ Fixed |
| 6 | High | Authz | Admin (non-super) could mutate user roles | ✅ Fixed |
| 7 | High | Authz | `POST /api/admin/questions` mass-assigned `req.body` into Mongo | ✅ Fixed |
| 8 | High | Authz | Account deletion required only a session token | ✅ Fixed |
| 9 | High | Authn | `PUT /api/settings/profile` allowed email change without re-verification | ✅ Fixed |
| 10 | High | Authn | Email enumeration via `/api/auth/forgot-password/questions` | ✅ Fixed |
| 11 | High | Crypto | OTP generated with `Math.random()` (non-CSPRNG) | ✅ Fixed |
| 12 | High | Headers | Helmet CSP disabled | ✅ Fixed |
| 13 | Medium | CORS | Any origin accepted in non-production environments | ✅ Fixed |
| 14 | Medium | Authn | JWT default expiry 7 days; `JWT_SECRET` had no validation | ✅ Fixed |
| 15 | Medium | Brute force | No rate limit on `/forgot-password/*` and `/resend-otp` | ✅ Fixed |
| 16 | Medium | XSS | `ChatWidget` rendered chat content with `dangerouslySetInnerHTML` + inline `onclick` | ✅ Fixed |
| 17 | Medium | XSS | `CVExportPage` interpolated user/AI text into HTML without escaping | ✅ Fixed |
| 18 | Medium | Auth | Algorithm not pinned on `jwt.verify` (algorithm-confusion risk) | ✅ Fixed |
| 19 | Low | Timing | Early-return in `verifySecurityAnswers` leaked which answer was wrong | ✅ Fixed |
| 20 | Low | DoS | Auth middleware did a full `user.save()` on every request | ✅ Fixed |
| 21 | Low | Hygiene | `.gitignore` did not cover `tmp-*`, `backend-upload-debug*.log`, `.env.*.local` | ✅ Fixed |
| — | Mixed | Deps | 18 npm CVEs (1 critical, 11 high, 6 moderate): xmldom, vite, ajv, dompurify, brace-expansion, underscore, etc. | ✅ `npm audit fix` — 0 remaining |

---

## Detailed findings

### 1. **Critical — Weak / committed `JWT_SECRET`**
- **File:** `.env` line 9 (old value: `gradlink_super_secret_jwt_key_2026_change_in_production`)
- **Risk:** Any attacker who saw the repo/zip could forge tokens for any user — including admins.
- **Fix:** Generated a 96-char random hex secret with `crypto.randomBytes(48)` and wrote it to `.env`. Added a startup check in `server/middleware/auth.js#getJwtSecret` that throws if `JWT_SECRET` is missing or shorter than 32 characters, so a misconfigured deploy fails loudly instead of silently using an unsafe default.

### 2. **Critical — Brevo SMTP credential committed**
- **File:** `.env` line 25 (value redacted)
- **Risk:** Anyone with the repo could send mail through your Brevo account (phishing, spam, reputation damage, billing).
- **Fix in code:** Removed the value from `.env`. The key must still be **rotated in the Brevo dashboard** because it has already been disclosed.

### 3. **Critical — Google OAuth client secret committed**
- **File:** `.env` lines 30–31
- **Risk:** With client ID + secret an attacker can impersonate the OAuth client in confidential-client flows (`/api/auth/google/code`).
- **Fix in code:** Removed the value from `.env`. The secret must still be **rotated in Google Cloud Console**.

### 4. **High — Self-service subscription upgrade (privilege escalation)**
- **File:** `server/routes/settings.js` — `PUT /api/settings/subscription`
- **Vulnerable code (before):**
  ```js
  router.put('/subscription', async (req, res) => {
      const { tier } = req.body;
      if (!['free','pro','premium'].includes(tier)) return ...
      req.user.subscription.tier = tier;
      req.user.subscription.endDate = new Date(Date.now() + 30*24*60*60*1000);
      await req.user.save();
  });
  ```
  Any logged-in user could POST `{tier:'premium'}` and grant themselves the paid plan for 30 days.
- **Fix:** Endpoint now returns `410 Gone` — subscription state can only change through a payment-provider webhook or a super-admin route. The admin-side update (`PUT /api/admin/users/:id`) additionally validates the `subscription` payload to a strict tier whitelist.

### 5. **High — JWT in OAuth redirect URL (query string)**
- **File:** `server/routes/auth.js` → `/google/callback`, `src/pages/AuthPage.jsx`
- **Risk:** The JWT was appended as `?token=...`, which means it ends up in browser history, the next page's `Referer` header, server access logs, and any intermediate proxy logs.
- **Fix:** The token is now passed in the **URL fragment** (`#token=...`) instead of the query string. Fragments are never sent to the server by the browser, so they don't appear in access logs, `Referer` headers, or proxy logs. `AuthPage.jsx` reads it from `window.location.hash`, then immediately wipes the fragment from history with `history.replaceState({}, '', pathname)`. The `httpOnly` cookie is still set as a defense-in-depth fallback for same-origin deployments.

### 6. **High — Non-super admins could change user roles**
- **File:** `server/routes/admin.js` → `PUT /users/:id`
- **Vulnerable code (before):** Only blocked promotion to `admin`/`super_admin`; nothing prevented a regular admin from demoting a `super_admin` to `user`, or moving a `recruiter` to `user` and back.
- **Fix:** Any role change at all is now refused unless `req.user.role === 'super_admin'`. Subscription updates from this admin route are also re-validated against the tier whitelist.

### 7. **High — Mass assignment on `POST /api/admin/questions`**
- **File:** `server/routes/admin.js`
- **Vulnerable code (before):** `QuestionBank.create({ ...req.body, createdBy: req.user._id })`. A malicious admin (or an admin account taken over) could inject arbitrary mongoose fields such as `_id`, audit flags, etc.
- **Fix:** Replaced the spread with the same explicit whitelist already used by `PUT /questions/:id`.

### 8. **High — Account deletion required only a JWT**
- **File:** `server/routes/settings.js` → `DELETE /account`
- **Risk:** A stolen session cookie or XSS-leaked Bearer token was enough to permanently destroy a user's account and all linked data.
- **Fix:** The endpoint now requires `currentPassword` (or, for Google-only / passwordless accounts, the user to type their own email back in `confirmEmail`). The cookie clear was also given `secure` / `sameSite` flags consistent with the rest of the auth flow.

### 9. **High — Email change without re-verification**
- **File:** `server/routes/settings.js` → `PUT /profile`
- **Risk:** A user could quietly move their account onto an attacker-controlled email (or vice versa), bypassing the OTP verification that the signup flow enforces.
- **Fix:** `PUT /profile` now rejects any attempt to change `email`. A dedicated change-email flow (with OTP) is the intended replacement; placeholder response tells callers to use it.

### 10. **High — Email enumeration on `/forgot-password/questions`**
- **File:** `server/routes/auth.js`
- **Vulnerable code (before):** Returned `404 "Unable to start password recovery for this account"` for users who didn't exist, didn't have recovery questions, etc. — distinguishable from the success path, so an attacker could harvest valid emails.
- **Fix:** Always returns `200` with a generic, non-confirming message when recovery is unavailable. The real questions are only returned when the account is present **and** has recovery configured. Combined with the new rate limiter (#15), bulk enumeration is no longer practical.

### 11. **High — OTPs generated with `Math.random()`**
- **File:** `server/services/emailService.js`
- **Risk:** `Math.random()` is not a CSPRNG. With a 6-digit space (~10⁶) and predictable PRNG state, an attacker who has seen a few OTPs (e.g. their own) could plausibly predict the next one.
- **Fix:** Switched to `crypto.randomInt(100000, 1000000)`.

### 12. **High — Helmet CSP disabled**
- **File:** `server/index.js`
- **Vulnerable code (before):** `app.use(helmet({ contentSecurityPolicy: false }))`
- **Fix:** Enabled a baseline CSP allowing only `'self'` for scripts/styles/connect/etc., with explicit allowances for the Google sign-in surfaces (`https://accounts.google.com`, `https://apis.google.com`, `https://www.googleapis.com`). `frame-ancestors 'self'` defends against clickjacking; `object-src 'none'` blocks legacy plugin XSS; `Referrer-Policy: no-referrer` is also set.

### 13. **Medium — CORS allowed any origin in non-production**
- **File:** `server/index.js`
- **Vulnerable code (before):** `if (allowedOrigins.includes(origin) || process.env.NODE_ENV !== 'production') { return callback(null, true); }` — any staging build (NODE_ENV ≠ "production") trusted every origin while accepting credentials.
- **Fix:** Origins are always required to be on the explicit `ALLOWED_ORIGINS` whitelist. Requests without an `Origin` header (curl/Postman/native mobile, which CORS doesn't protect anyway) are still allowed; the real protection sits on the JWT layer.

### 14. **Medium — JWT defaults: 7-day expiry, no secret validation, no algorithm pin**
- **File:** `server/middleware/auth.js`
- **Fix:**
  - Default `JWT_EXPIRE` lowered from `7d` to `2h` (configurable via env).
  - `getJwtSecret()` throws on startup if the secret is missing or `< 32` chars.
  - Both `jwt.sign` and `jwt.verify` now pin `algorithm: 'HS256'`, eliminating the algorithm-confusion class of attacks (e.g. `alg=none`, HS-vs-RS swap if a public key is ever added).

### 15. **Medium — No rate limit on password recovery / OTP resend**
- **File:** `server/routes/auth.js`
- **Risk:** Both `POST /forgot-password/questions` (enumeration), `POST /forgot-password/reset` (brute-force the answers), and `POST /resend-otp` (email bombing / SMTP cost amplification) were limited only by the general 20-req/15-min `authLimiter`.
- **Fix:** Added a dedicated `recoveryLimiter` (5 req/hour) and applied it to all three routes.

### 16. **Medium — Stored-XSS via `ChatWidget` nav links**
- **File:** `src/components/ChatWidget.jsx`
- **Vulnerable code (before):**
  ```js
  const withNavLinks = escaped.replace(/\[(.*?)\]\(nav:(.*?)\)/g,
    '<button ... onclick="window.location.hash=\'#$2\'; ...">$1</button>');
  // then dangerouslySetInnerHTML
  ```
  Although `escaped` HTML-encoded apostrophes to `&#039;`, the browser **decodes HTML entities inside `onclick=""` attributes**, so a chat message of the form `[click](nav:/x';alert(1);//)` would land verbatim as JavaScript when the button rendered.
- **Fix:** The path is now embedded as `data-nav="..."` (HTML-attribute context — escaping holds) and only accepted if it matches a strict `^[A-Za-z0-9/_\-?=&.%]+$` whitelist. Inline `onclick` is gone; a single delegated `click` listener reads `data-nav` and calls the router. The custom `chat-navigate` CustomEvent is also removed.

### 17. **Medium — XSS in CV PDF export**
- **File:** `src/pages/dashboard/CVExportPage.jsx`
- **Risk:** `buildCVHTML` interpolated `cv.summary`, experience details, project descriptions, skill names, education entries, and the user name directly into a template-literal HTML blob that's later rendered and printed to PDF. Any uploaded/AI-generated CV containing HTML would inject into the export.
- **Fix:** Added an `escHtml()` helper and applied it to every interpolation of user/AI content (name, summary, experience title/company/duration/details, projects, education, skills).

### 18. **Medium — JWT verify did not pin algorithm**
- Covered in #14. Mentioned separately because OWASP tracks it as its own CWE-327 issue.

### 19. **Low — Timing leak in `verifySecurityAnswers`**
- **File:** `server/models/User.js`
- **Risk:** The function returned on the first mismatch, which together with bcrypt's slow but bounded cost leaked *which* answer failed (and therefore which earlier answers were already right) over many requests.
- **Fix:** All three answers are now compared in parallel; a placeholder bcrypt compare is run for missing answers so the timing profile doesn't betray which question lacked an answer. Final decision is `results.every(Boolean)`.

### 20. **Low — `user.save()` on every authenticated request**
- **File:** `server/middleware/auth.js`
- **Risk:** Every `protect`-guarded request triggered a full mongoose save (with validators) just to update `lastActiveAt`. This both pessimized latency and ran validation hooks against documents callers couldn't have changed, occasionally surfacing stale-validation errors as 401s.
- **Fix:** Replaced with a fire-and-forget `User.updateOne({_id}, {$set:{lastActiveAt}})` that doesn't block the response and can't throw out of the middleware.

### 21. **Low — `.gitignore` hygiene**
- **File:** `.gitignore`
- **Risk:** `tmp-valid-external-cv.pdf/.docx` and `backend-upload-debug*.log` exist in the working tree and would be committed by `git add .`. They can leak uploaded CV content and request internals.
- **Fix:** Added `tmp-*`, `backend-upload-debug*.log`, `.env.local`, `.env.*.local`, `.env.production` to `.gitignore`.

### Dependency CVEs (`npm audit fix`)
Before: **18 vulnerabilities** (1 critical, 11 high, 6 moderate). Notable:
- `vite 7.0.0–7.3.1` — path traversal in optimized-deps `.map` handling, `server.fs.deny` bypass, arbitrary file read via dev-server WebSocket (3 separate advisories).
- `@xmldom/xmldom < 0.8.13` — five XML-injection / DoS advisories.
- `dompurify <= 3.3.1` — XSS, ADD_ATTR URI bypass, prototype-pollution-style profile abuse.
- `ajv < 6.14.0` — ReDoS.
- `brace-expansion < 1.1.13` — DoS via zero-step sequence.
- `underscore <= 1.13.7` — recursion DoS.

After `npm audit fix`: **0 vulnerabilities**.

---

## Files touched

```
.env
.env.example
.gitignore
server/index.js
server/middleware/auth.js
server/models/User.js
server/routes/admin.js
server/routes/auth.js
server/routes/settings.js
server/services/emailService.js
src/components/ChatWidget.jsx
src/pages/dashboard/CVExportPage.jsx
package-lock.json   (via npm audit fix)
node_modules/**     (via npm audit fix)
SECURITY_REPORT.md  (this file)
```

## Items intentionally left for follow-up

These were considered during the review but are **not yet implemented** — they need product decisions or operational work, not just code edits.

- **Proper change-email flow.** `PUT /profile` now refuses email changes; a dedicated `POST /settings/email/start` + `POST /settings/email/confirm` (OTP to the new address) needs to be wired up before users can rename their account again.
- **CSRF protection for cookie-based auth.** Cookies are set `sameSite: 'lax'`, which blocks most cross-site form submissions, and the JWT can also be sent as a Bearer header. If you ever expose a state-changing endpoint to a third-party origin you'll need a CSRF token or double-submit cookie.
- **File-upload AV scanning.** `multer` already enforces size and MIME; the next step is integrating ClamAV (or a hosted scanner) for the `/api/cv/upload` path.
- **PDF parser timeouts.** `pdf-parse` and `mammoth` are bounded by the 5 MB multer limit, but no per-request CPU/time ceiling — consider running parsers under `Promise.race(parsePromise, timeoutAfter(30_000))`.
- **Refresh-token flow.** With access-token expiry now 2h, you'll want a refresh-token endpoint so logged-in users aren't kicked out every two hours.
- **Audit-log durability.** `auditAction` middleware logs asynchronously and swallows errors — fine for analytics, but sensitive operations (role change, account delete, admin login) should be logged synchronously before the response.
