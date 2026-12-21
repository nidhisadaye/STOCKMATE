# StockMate Authentication and Google Login Setup

## 1. Authentication implemented in this project

The React/Vite frontend in `C:\Users\Asus\Desktop\STOCKMATE` connects to the Django backend in `C:\Users\Asus\Desktop\DJANGO\myproject`. Authentication uses Django session cookies; it does not use JWTs.

1. On startup, the frontend requests `GET /api/auth/me/` with cookies to restore the current Django session.
2. Email/password sign-in posts to `POST /api/auth/login/`.
3. Google Identity Services returns an ID token (credential) in the browser. The frontend posts it to `POST /api/auth/google/`; Django verifies it against `GOOGLE_CLIENT_ID`.
4. The frontend gets a CSRF cookie from `GET /api/auth/csrf/` and sends it as `X-CSRFToken` on authentication POST requests. Session cookies are sent with `credentials: 'include'`.
5. After successful authentication, the frontend opens `/app`. Logout posts to `POST /api/auth/logout/`.
6. `/app/*` remains protected until the initial session check completes. The inventory demo data (`stockmate-demo-v1`) and theme continue to use browser storage; the old `stockmate-auth` flag is not used as authentication.

Google sign-in does not use a redirect/callback URL: Google Identity Services supplies a credential that is verified server-side. If a Google address matches an existing password account, the backend refuses Google sign-in rather than silently linking accounts.

The backend currently uses SQLite. The `DB_*` values in its example environment file are not active until the backend database settings are deliberately changed. The MySQL configuration in the frontend API planning documents is not implemented.

Email/password sign-in requires an existing Django user with an email address and password. Create/manage users through Django admin or the Django user-management process; Google first sign-in can create a Google-only user when no account with that email exists.

## 2. A. Google Cloud Console setup

Follow these steps in Google Cloud Console.

1. Open [Google Cloud Console](https://console.cloud.google.com/).

2. Sign in with a Google account. This account will manage the OAuth application. It does not become the application's only signed-in user.

3. Create or select a project:
   - If there is no project, click the project selector at the top of the page.
   - Click **New Project**.
   - Enter a project name, for example `StockMate`.
   - Click **Create**.
   - Wait until the project is created, then select it.

4. Configure Google Auth Platform:
   - Open [Google Auth Platform](https://console.cloud.google.com/auth).
   - Follow the setup screen for the selected project.

5. Configure the OAuth consent screen and application branding:
   - Enter an application name, such as `StockMate`.
   - Enter the support email.
   - Add authorized domains only for domains you control.
   - Add a privacy policy URL and terms URL if required for the publication status and scopes.
   - Review the branding and consent information before continuing.

   Useful official guide: [Configure the OAuth consent screen](https://developers.google.com/identity/protocols/oauth2/web-server#creatingcred).

6. Configure the audience and test users if required:
   - If the app is in **Testing** mode, add each allowed Google account under **Test users**.
   - Testing mode is suitable for local development. Test users remain limited while the app stays in that state.
   - External and other publication modes may require verification and additional Google review.
   - Do not add test users unless the app is in a status that requires them.

7. Navigate to **Clients**:
   - Open [Google Cloud Clients](https://console.cloud.google.com/auth/clients).
   - This page lists existing OAuth 2.0 clients and allows creation of a new one.

8. Create an OAuth 2.0 Client ID:
   - Click **Create Client** or **Create OAuth client**.
   - Select **Web application** as the application type.

9. Select the application type:
   - Choose **Web application**.
   - Give the client a recognizable name, such as `StockMate Local` or `StockMate Production`.

10. Configure authorized JavaScript origins:
    - Add each exact frontend origin that will use Google Sign-In.
    - Enter origins without a path, query string, or trailing `/`.
    - Development example: `http://localhost:5173`
    - Production example: `https://your-domain.com`

11. Authorized redirect URIs are not required for the implemented flow. Google Identity Services returns an ID token to the frontend, which posts it to the existing Django endpoint. Do not add a callback URL that the project does not implement.

12. Save the configuration:
    - Copy the generated Client ID.
    - The current ID-token flow does not use the Client Secret. Keep it private if Google provides one; do not put it in the frontend.

## 3. B. Credentials required

| Credential | Purpose | Where to obtain | Requirement |
|---|---|---|---|
| `GOOGLE_CLIENT_ID` | Identifies the OAuth client to Google and is used by Django to verify ID tokens | Google Cloud Console, **Google Auth Platform > Clients** | Mandatory in the Django environment for Google sign-in |
| `VITE_GOOGLE_CLIENT_ID` | Lets Google Identity Services render the browser sign-in button | Same Google Cloud Web OAuth client | Mandatory in the Vite frontend environment for Google sign-in |
| `GOOGLE_CLIENT_SECRET` | OAuth authorization-code flow secret | Google Cloud Console OAuth client | Not used by this ID-token/session flow |
| `DJANGO_SECRET_KEY` | Signs Django session and security data | Generate securely for the Django backend | Mandatory in the Django environment |
| `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT` | MySQL connection values | Database provider or administrator | Not currently used; Django is configured for SQLite |

### Mandatory versus optional credentials

- `GOOGLE_CLIENT_ID` is required in the backend `.env`; `VITE_GOOGLE_CLIENT_ID` is required in the frontend `.env`. They must be the same Web Client ID.
- `DJANGO_SECRET_KEY` is required by Django.
- `GOOGLE_CLIENT_SECRET` is not used by the current Google Identity Services ID-token flow.
- `DB_*` values are not currently required for authentication because the Django settings use SQLite, not MySQL.
- JWT credentials are not used; the frontend authenticates with Django sessions.

### Client ID placement

Vite exposes the public Google Web Client ID to the browser using `VITE_GOOGLE_CLIENT_ID`.

```env
VITE_GOOGLE_CLIENT_ID=your-google-web-client-id
```

A Django backend reads `GOOGLE_CLIENT_ID` and verifies Google ID tokens against it.

The two names represent the same credential for the browser and server. Use separate development and production OAuth clients only if you intentionally configure both environments separately.

## 4. C. Google OAuth configuration

### Authorized JavaScript origins

An authorized JavaScript origin is the exact website origin that may initialize Google Sign-In in the browser.

For example:

```text
http://localhost:5173
https://your-domain.com
```

It includes the scheme and port, but not a route such as `/login`.

### Authorized redirect URIs

A redirect URI is used only when Google sends the browser or authorization result back to a callback URL after an OAuth authorization-code flow.

Do not add a redirect URI based only on the frontend route. StockMate currently has no `/auth/google/callback/` route and no Django callback implementation.

### Frontend origin versus backend callback URL

- The **frontend origin** is where the React application runs, for example `http://localhost:5173`.
- The **backend callback URL** is a server route used by an authorization-code OAuth flow, for example `http://localhost:8000/api/v1/auth/google/callback/`.
- A Google Identity Services implementation that verifies a credential/ID token in Django may use no server callback URL.

### Local development

Example values:

```text
Frontend origin:  http://localhost:5173
Backend origin:   http://localhost:8000
```

Use exactly `http://localhost:5173` in the Google client if Vite is serving on that port. If Vite chooses another port, use that exact port.

Add the local frontend origin to the OAuth client's authorized JavaScript origins. A separate OAuth client is recommended for production, but one Web client can contain both development and production origins.

### Production

Example values:

```text
Production frontend: https://your-domain.com
Production backend:  https://api.your-domain.com
```

Replace these examples with the real deployed URLs:

1. Add the production frontend origin to authorized JavaScript origins.
2. Add the production backend callback URL only if the implemented backend flow uses a redirect.
3. Add no `www` or non-`www` variant unless that exact host will actually serve the application.
4. Configure HTTPS and test the exact production domain.

These examples are not real StockMate URLs.

### Development and production credentials

Use separate `.env` values for development and production. Use the development OAuth client while testing locally and the production OAuth client for the deployed application.

Never overwrite a local client ID and secret with production credentials on an untrusted machine. Never expose `GOOGLE_CLIENT_SECRET` in Vite or any browser JavaScript.

### Common redirect_uri_mismatch

For `redirect_uri_mismatch`:

1. Check the callback URL logged or sent by the OAuth library.
2. Compare it character by character with Google Cloud Console.
3. Include the exact scheme, host, port, and path.
4. Add the callback under **Authorized redirect URIs**.
5. Wait briefly for Google configuration changes to propagate.
6. Remove or stop sending invented callbacks that are not implemented.

For the current StockMate implementation, this error should not occur because no OAuth callback is currently implemented.

### Common origin_mismatch

For `origin_mismatch`:

1. Check the browser address bar.
2. Confirm the exact origin in Google Cloud Console.
3. Use `http://localhost:5173`, not `http://localhost:5173/login`.
4. Do not include a slash, route, or query string in an origin.
5. Use HTTPS consistently in production.
6. If Vite changed ports, add the exact new origin or restart Vite on the intended port.

### Official Google documentation

- [OAuth 2.0 for Web Server Applications](https://developers.google.com/identity/protocols/oauth2/web-server)
- [Google Identity Services overview](https://developers.google.com/identity)
- [Creating OAuth 2.0 credentials](https://developers.google.com/workspace/guides/create-credentials)
- [OAuth consent screen](https://support.google.com/cloud/answer/10311615)
- [Troubleshoot OAuth authorization errors](https://developers.google.com/identity/protocols/oauth2/web-server#authorization-errors)

## 5. D. Configure the `.env` files

The frontend and backend are separate projects and must have separate environment files. Do not put Django secrets or database credentials in the frontend.

1. In `C:\Users\Asus\Desktop\STOCKMATE`, copy `.env.example` to `.env`. Set the public Web Client ID:

   ```env
   VITE_GOOGLE_CLIENT_ID=replace-with-the-google-web-client-id.apps.googleusercontent.com
   ```

2. In `C:\Users\Asus\Desktop\DJANGO\myproject`, edit the existing backend `.env`. It must contain the same client ID and the backend's private Django secret:

   ```env
   DJANGO_SECRET_KEY=replace-with-a-secure-random-value
   DEBUG=True
   GOOGLE_CLIENT_ID=replace-with-the-same-google-web-client-id.apps.googleusercontent.com
   DJANGO_ALLOWED_HOSTS=localhost,127.0.0.1
   CSRF_TRUSTED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
   ```

   `DJANGO_SECRET_KEY` must be generated locally; it is not a Google credential. The current backend uses SQLite, so MySQL variables are not needed for this setup. Do not add `GOOGLE_CLIENT_SECRET`: this implementation verifies an ID token and does not use a client secret.

3. For production, configure environment variables in the hosting services rather than copying local `.env` files. Set `DEBUG=False`, a unique private `DJANGO_SECRET_KEY`, the same Google client ID in both services, the real backend hostname in `DJANGO_ALLOWED_HOSTS`, and the exact HTTPS frontend origin in `CSRF_TRUSTED_ORIGINS`. Never use the development secret or localhost values in production.

4. The Vite proxy in `vite.config.ts` sends `/api` requests to `http://127.0.0.1:8000` during development. It avoids local CORS setup. It is not a production proxy; deployment must route `/api` to Django or provide correctly configured same-site cookies, CORS, and CSRF trusted origins.

Use placeholders without real credentials. Never commit a completed `.env` file.

### Placeholder and formatting rules

1. Replace each placeholder with the real value.
2. Do not add quotation marks around ordinary `.env` values unless the environment loader specifically requires them.
3. Do not add spaces around `=`.
4. Do not add commas unless the variable intentionally contains a list.
5. Do not include `#` comments in a value.
6. Do not put credentials in source code or commit them.
7. Keep a template named `.env.example` with empty or placeholder values.
8. Keep real `.env` files ignored by Git.

The root `.gitignore` already ignores `.env` and `.env.*` except `.env.example`.

Generate a Django secret key locally, for example:

```bash
python -c "from django.core.management.utils import get_random_secret_key; print(get_random_secret_key())"
```

This command requires Django to be installed. A Django secret key must be at least random and private; do not use example text in a deployment.

### Vite environment variables

Only values intentionally exposed to browser code should use the `VITE_` prefix. The Google Client ID is public; never prefix secrets with `VITE_`. Restart Vite after changing its `.env`:

```bash
npm run dev
```

If the server is already running, stop it and start it again. Vite reads environment files at startup.

### Django environment variables

Restart Django after changing the backend `.env`:

```bash
python manage.py runserver
```

If Django runs under Gunicorn, Docker, a process manager, or a hosting platform, restart or redeploy the service and verify that the secret is available in that environment.

## 6. E. Google Login activation checklist

- [ ] Google Cloud project created.
- [ ] Google Auth Platform configured.
- [ ] OAuth consent screen and branding configured.
- [ ] Test users added if testing mode requires them.
- [ ] OAuth 2.0 Web application Client ID generated.
- [ ] Authorized JavaScript origins configured.
- [ ] No redirect URI added for this ID-token flow.
- [ ] `GOOGLE_CLIENT_ID` added to the backend `.env`.
- [ ] The same ID added as `VITE_GOOGLE_CLIENT_ID` to the frontend `.env`.
- [ ] Django `DJANGO_SECRET_KEY` generated and configured.
- [ ] Django's current SQLite database is accessible.
- [ ] Google ID tokens are verified on the Django server.
- [ ] An existing password account is not silently linked to Google.
- [ ] Google Login tested on `localhost`.
- [ ] Google Login tested on the production domain.
- [ ] Django session authentication verified.
- [ ] Logout and token/session expiration behavior verified.

## 7. F. Troubleshooting

### Error 400: redirect_uri_mismatch

- Confirm that the request is for an implemented server callback flow.
- Match the scheme, hostname, port, and path exactly.
- Add the callback under authorized redirect URIs in Google Cloud Console.
- Remove a callback that no longer exists.
- If no callback flow is implemented, do not configure or expect redirect URIs.

### Error 403: access_denied

- Add the user under **Test users** if the consent screen is in testing mode.
- Confirm that the Google account is allowed to access the app.
- Review consent-screen audience and publishing status.
- Verify that all requested OAuth scopes are configured.

### Invalid Google Client ID

- Confirm that the browser and backend use the same valid Web OAuth client ID.
- Confirm `VITE_GOOGLE_CLIENT_ID` is set in the frontend project and `GOOGLE_CLIENT_ID` in the backend project.
- Confirm that the value ends with `.apps.googleusercontent.com`.
- Remove quotation marks or accidental whitespace.
- Create a new Web application client if the old client was deleted.
- Never use an Android, iOS, or service account client ID for browser Google Login.

### OAuth consent screen not configured

- Open Google Auth Platform and complete consent-screen setup.
- Configure app name, support email, and branding.
- Save the configuration before testing.

### App in testing mode

Testing mode restricts sign-in to configured test users. This is useful for development but is not a production-ready audience for public users.

### User not added as a test user

- Open the OAuth consent screen audience settings.
- Add the exact Google account as a test user.
- Sign out and test again with that account.
- Publishing or verification may be required for a broader audience.

### Invalid or expired Google ID token

- Request a fresh credential from Google Identity Services.
- Verify the token on the Django server.
- Validate signature, issuer, audience, expiry, and token type.
- Confirm the backend uses the same Google client ID as the frontend.
- Do not trust the email or identity fields received directly from browser JavaScript.
- Do not accept a token that was already intended for another OAuth client.

### CORS or CSRF errors

- In development, open the Vite frontend and use its `/api` proxy; direct cross-origin requests are not the configured path.
- For deployment, ensure the frontend origin is in Django `CSRF_TRUSTED_ORIGINS`, cookies are sent with credentials, and the hosting setup routes requests appropriately.
- If frontend and backend are different origins, deployment also needs deliberate CORS configuration with credentials; the current Django project does not configure CORS middleware.
- Match the origin scheme, hostname, and port exactly. Restart Django after changing its environment or settings.
- CORS is a browser policy, not authentication security.

### Django database connection errors

- Verify `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, and `DB_PORT`.
- Confirm that MySQL is running and reachable from the backend host.
- Verify firewall, network, SSL, and database-user host restrictions.
- Test the database credentials with the database tool used by the provider.
- Run Django migrations only after the database connection works.
- Never change credentials to guessed values; obtain them from the database administrator or provider.

### Django session authentication failures

- Confirm that `/api/auth/me/` returns `{"authenticated": true}` after login.
- Confirm the browser stores the Django session cookie and sends it with `credentials: 'include'`.
- For POST requests, check that `/api/auth/csrf/` sets the CSRF cookie and the request sends its value in `X-CSRFToken`.
- Verify that the frontend is using the Vite proxy locally and that production host/CSRF settings match the deployed domains.
- This project uses Django sessions, not JWT access or refresh tokens.

## 8. Credentials I Need to Configure Manually

| `.env` variable | Credential | Where to obtain it | Mandatory? |
|---|---|---|---|
| `VITE_GOOGLE_CLIENT_ID` | Public Google Web OAuth Client ID | Google Cloud Console, **Google Auth Platform > Clients** | Required in the frontend `.env` for Google Sign-In |
| `GOOGLE_CLIENT_ID` | Same Google Web OAuth Client ID | Same Google OAuth client | Required in the Django backend `.env` for Google token verification |
| `DJANGO_SECRET_KEY` | Private Django signing key | Generate locally with Django's `get_random_secret_key()` command | Required in backend; never put in frontend |
| `DEBUG` | Django development/production mode | Set by the project operator | Required operational setting; `False` in production |
| `DJANGO_ALLOWED_HOSTS` | Allowed backend hostnames | Set to actual backend hostnames | Required for deployment; local defaults are configured |
| `CSRF_TRUSTED_ORIGINS` | Allowed frontend origins for CSRF checks | Set to exact frontend origins | Required for deployment; localhost defaults are configured |
| `GOOGLE_CLIENT_SECRET` | OAuth authorization-code flow secret | Google Cloud Console | Not used by this ID-token flow |
| `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT` | MySQL connection credentials | Database provider or administrator | Not currently used; backend uses SQLite |

No actual credential values are included in this document.
